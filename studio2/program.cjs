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
  let video,epoch=0,kind='bars',busy=false;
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
  setInterval(()=>{if(video)draw()},1000/30);
  setInterval(()=>{if(video)preview()},100);
  ipc.on('input',async(_,source)=>{
    const attempt=++epoch;
    let next;
    try{
      if(!['black','bars'].includes(source.kind)){
        next=document.createElement('video');
        next.muted=true;
        next.playsInline=true;
        const size={width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30,max:30}};
        next.srcObject=source.kind==='display'
          ?await navigator.mediaDevices.getDisplayMedia({video:size,audio:false})
          :await navigator.mediaDevices.getUserMedia({video:{...size,...(source.id?{deviceId:{exact:source.id}}:{})},audio:false});
        await next.play();
        next.srcObject.getVideoTracks()[0].onended=()=>{
          if(video!==next)return;
          video=null;
          kind='black';
          draw();
          preview();
          ipc.send('source-info',{error:'Signal lost'});
        };
      }
      if(attempt!==epoch){close(next);return}
      close(video);
      video=next;
      kind=source.kind;
      draw();
      preview();
      ipc.send('source-info',{label:next?.srcObject.getVideoTracks()[0].label||kind});
    }catch(error){
      close(next);
      if(attempt===epoch)ipc.send('source-info',{error:error.name});
    }
  });
});
