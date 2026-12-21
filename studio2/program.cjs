// This isolated, offscreen renderer owns capture. The UI never opens a
// second handle to the ATEM or includes its own controls in Program.
const {ipcRenderer:ipc}=require('electron');
window.addEventListener('DOMContentLoaded',()=>{
  const surface=document.createElement('canvas');
  surface.width=1280;
  surface.height=720;
  surface.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
  document.body.prepend(surface);
  const ctx=surface.getContext('2d',{alpha:false});
  const thumb=document.createElement('canvas');
  thumb.width=640;
  thumb.height=360;
  const small=thumb.getContext('2d',{alpha:false});
  let video,inset,transition,epoch=0,kind='bars',busy=false;
  const bars=['#eee','#dfdb16','#15dce1','#1cd454','#e227e3','#e73538','#3135ce','#121318'];
  const close=v=>v?.srcObject?.getTracks().forEach(t=>t.stop());
  function draw(){
    ctx.fillStyle='black';
    ctx.fillRect(0,0,1280,720);
    if(video && video.readyState>=2){
      const ratio=Math.min(1280/video.videoWidth,720/video.videoHeight);
      const w=video.videoWidth*ratio,h=video.videoHeight*ratio;
      ctx.drawImage(video,(1280-w)/2,(720-h)/2,w,h);
    }else if(kind==='bars'){
      bars.forEach((color,i)=>{
        ctx.fillStyle=color;
        ctx.fillRect(i*160,0,160,560);
      });
      ctx.fillStyle='white';
      ctx.font='bold 40px Segoe UI';
      ctx.fillText('LazyCue   /   TEST     1280 × 720',60,652);
    }
    if(inset?.readyState>=2){
      const w=320,h=Math.min(320,Math.round(w*inset.videoHeight/inset.videoWidth));
      const width=h*inset.videoWidth/inset.videoHeight;
      ctx.drawImage(inset,1240-width,680-h,width,h);
    }
    if(transition){
      const remaining=1-(performance.now()-transition.time)/transition.duration;
      if(remaining>0){
        ctx.globalAlpha=remaining;
        ctx.drawImage(transition.from,0,0);
        ctx.globalAlpha=1;
      }else transition=null;
    }
  }
  function preview(){
    if(busy)return;
    busy=true;
    small.drawImage(surface,0,0,640,360);
    thumb.toBlob(async blob=>{
      try{if(blob)ipc.send('clean',new Uint8Array(await blob.arrayBuffer()))}
      finally{busy=false}
    },'image/jpeg',0.8);
  }
  draw();
  preview();
  setInterval(()=>{if(video||inset||transition)draw()},1000/30);
  setInterval(()=>{if(video||inset||transition)preview()},100);
  async function acquire(source){
    if(!source||['black','bars'].includes(source.kind))return;
    for(const v of [video,inset])if(v&&v.key===source.kind+source.id&&v.srcObject.active)return v;
    const next=document.createElement('video');
    next.key=source.kind+source.id;
    next.muted=true;
    next.playsInline=true;
    const size={width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}};
    try{
      next.srcObject=source.kind==='display'
        ?await navigator.mediaDevices.getDisplayMedia({video:size,audio:false})
        :await navigator.mediaDevices.getUserMedia({video:{...size,...(source.id?{deviceId:{exact:source.id}}:{})},audio:false});
      await next.play();
      next.srcObject.getVideoTracks()[0].onended=()=>{
        if(next===video){video=null;kind='black'}
        else if(next===inset)inset=null;
        else return;
        transition=null;
        draw();
        preview();
        ipc.send('source-info',{error:'Signal lost'});
      };
      return next;
    }catch(e){close(next);throw e}
  }
  ipc.on('input',async(_,source)=>{
    const attempt=++epoch;
    let next,corner;
    try{
      next=await acquire(source);
      corner=await acquire(source.pip);
      if(attempt!==epoch)return;
      if(source.fade){
        const from=surface.cloneNode();
        from.getContext('2d').drawImage(surface,0,0);
        transition={from,time:performance.now(),duration:source.fade};
      }else transition=null;
      for(const v of [video,inset])if(v!==next&&v!==corner)close(v);
      video=next;
      inset=corner;
      kind=source.kind;
      draw();
      preview();
      if(transition)setTimeout(preview,transition.duration+90);
      ipc.send('source-info',{label:next?.srcObject.getVideoTracks()[0].label||kind});
    }catch(error){
      if(attempt===epoch)ipc.send('source-info',{error:error.name});
    }finally{
      for(const v of [next,corner])if(v!==video&&v!==inset)close(v);
    }
  });
});

// Draw the final composite to a detached canvas for WebM recording. Only one
// bitmap can be in transit. Slow encoding cannot queue unbounded video frames.
let session=null;
ipc.on('record-start',async(_,{device,id})=>{
  const s=session={id,stopping:false,chain:Promise.resolve(),pending:0};
  try{
    const canvas=document.createElement('canvas');
    canvas.width=1280;
    canvas.height=720;
    s.ctx=canvas.getContext('2d',{alpha:false});
    s.stream=canvas.captureStream(30);
    if(device){
      const audio={deviceId:{exact:device},echoCancellation:false,noiseSuppression:false,autoGainControl:false};
      const mic=await navigator.mediaDevices.getUserMedia({audio,video:false});
      const track=mic.getAudioTracks()[0];
      track.onended=()=>stopRecording(s,'Audio disconnected');
      s.stream.addTrack(track);
    }
    const mimeType=device?'video/webm;codecs=vp8,opus':'video/webm;codecs=vp8';
    const recorder=s.recorder=new MediaRecorder(s.stream,{mimeType,videoBitsPerSecond:5000000});
    recorder.ondataavailable=e=>{
      if(!e.data.size)return;
      if(++s.pending>5){stopRecording(s,'Disk too slow');return}
      s.chain=s.chain.then(async()=>{
        const bytes=new Uint8Array(await e.data.arrayBuffer());
        await ipc.invoke('record-chunk',{id,bytes});
        --s.pending;
      }).catch(()=>stopRecording(s,'Write failed'));
    };
    recorder.onerror=e=>stopRecording(s,e.error.name);
    recorder.onstop=()=>finishRecording(s);
    if(s.stopping)return finishRecording(s);
    recorder.start(1000);
    ipc.send('record-ready',id);
  }catch(e){s.error=e.name;finishRecording(s)}
});
function stopRecording(s,error){
  if(error)s.error=error;
  s.stopping=true;
  if(s.recorder?.state==='recording')s.recorder.stop();
}
async function finishRecording(s){
  s.stream?.getTracks().forEach(t=>t.stop());
  await s.chain;
  session=null;
  ipc.send('record-done',{id:s.id,error:s.error});
}
ipc.on('record-stop',(_,id)=>{if(session?.id===id)stopRecording(session)});
ipc.on('record-frame',(_,id,bytes)=>{
  if(!session||session.id!==id||session.stopping)return;
  try{
    const rgba=new Uint8ClampedArray(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const pixels=new Uint32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4);
    for(let i=0;i<pixels.length;i++){
      const p=pixels[i];
      pixels[i]=(p&0xff00ff00)|((p&255)<<16)|((p>>>16)&255);
    }
    session.ctx.putImageData(new ImageData(rgba,1280,720),0,0);
    ipc.send('record-ready',id);
  }catch(err){stopRecording(session,err.name)}
});
