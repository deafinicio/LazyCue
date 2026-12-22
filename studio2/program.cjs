// This isolated, offscreen renderer owns capture. The UI never opens a
// second handle to the ATEM or includes its own controls in Program.
const {ipcRenderer:ipc}=require('electron');
window.addEventListener('DOMContentLoaded',()=>{
  const surface=document.createElement('canvas');
  surface.width=1920;
  surface.height=1080;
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
  let grade;
  ipc.on('lut',(_,lut)=>{
    try{
      const next=lut?grader(lut):null;
      grade?.close();
      grade=next;
    }catch(e){ipc.send('source-info',{error:e.message})}
  });
  function draw(){
    ctx.fillStyle='black';
    ctx.fillRect(0,0,1920,1080);
    if(video && video.readyState>=2){
      const ratio=Math.min(1920/video.videoWidth,1080/video.videoHeight);
      const w=video.videoWidth*ratio,h=video.videoHeight*ratio;
      ctx.drawImage(grade?grade.apply(video):video,(1920-w)/2,(1080-h)/2,w,h);
    }else if(kind==='bars'){
      bars.forEach((color,i)=>{
        ctx.fillStyle=color;
        ctx.fillRect(i*240,0,240,840);
      });
      ctx.fillStyle='white';
      ctx.font='bold 60px Segoe UI';
      ctx.fillText('LazyCue   /   TEST     1920 × 1080',90,978);
    }
    if(inset?.readyState>=2){
      const w=480,h=Math.min(480,Math.round(w*inset.videoHeight/inset.videoWidth));
      const width=h*inset.videoWidth/inset.videoHeight;
      ctx.drawImage(inset,1860-width,1020-h,width,h);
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
    const size={width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:30,max:30}};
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

// Electron sends top-down BGRA. A full-screen triangle swizzles the channels
// without scanning two million pixels in JS. Reuse storage on static scenes.
function recordingSurface(gpu){
  function surface(){
    const c=document.createElement('canvas');
    c.width=1920;
    c.height=1080;
    return c;
  }
  if(gpu){
    const canvas=surface();
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,failIfMajorPerformanceCaveat:true});
    if(gl)try{
      const pipeline=gl.createProgram();
      function attach(type,source){
        const shader=gl.createShader(type);
        gl.shaderSource(shader,'#version 300 es\n'+source);
        gl.compileShader(shader);
        gl.attachShader(pipeline,shader);
        gl.deleteShader(shader);
      }
      attach(gl.VERTEX_SHADER,'void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}');
      attach(gl.FRAGMENT_SHADER,'precision highp float; uniform highp sampler2D src; out vec4 color; void main(){ivec2 p=ivec2(gl_FragCoord.xy);color=vec4(texelFetch(src,ivec2(p.x,1079-p.y),0).bgr,1.);}');
      gl.linkProgram(pipeline);
      if(!gl.getProgramParameter(pipeline,gl.LINK_STATUS))throw Error('Shader');
      gl.useProgram(pipeline);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,1920,1080);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      if(gl.getError()!==gl.NO_ERROR)throw Error('Texture');
      return {canvas,mode:'WebGL 2',draw(bytes){
        if(gl.isContextLost())throw new Error('GPU');
        if(bytes)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
        gl.drawArrays(gl.TRIANGLES,0,3);
      },close(){gl.getExtension('WEBGL_lose_context')?.loseContext()}};
    }catch{gl.getExtension('WEBGL_lose_context')?.loseContext()}
  }
  const canvas=surface();
  const ctx=canvas.getContext('2d',{alpha:false});
  let frame;
  return {canvas,mode:'Canvas 2D',draw(bytes){
    if(bytes){
      frame?.close();
      frame=new VideoFrame(bytes,{format:'BGRX',codedWidth:1920,codedHeight:1080,timestamp:0});
    }
    ctx.drawImage(frame,0,0);
  },close(){frame?.close()}};
}

// Draw the final composite to a detached canvas for WebM recording. Only one
// bitmap can be in transit. Slow encoding cannot queue unbounded video frames.
let session=null;
ipc.on('record-start',async(_,{device,id})=>{
  const s=session={id,stopping:false,chain:Promise.resolve(),pending:0};
  try{
    s.surface=recordingSurface(device.gpu);
    s.stream=s.surface.canvas.captureStream(30);
    const channels=device.inputs;
    if(channels.some(Boolean)){
      s.audio=new AudioContext({sampleRate:48000});
      const dest=s.audio.createMediaStreamDestination();
      s.delay=s.audio.createDelay(2);
      s.delay.connect(dest);
      s.gains=[];
      s.mics=[];
      for(const [i,key] of channels.entries()){
        if(!key)continue;
        const mic=await navigator.mediaDevices.getUserMedia({audio:{deviceId:{exact:key},
          echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false});
        if(s.stopping){mic.getTracks().forEach(t=>t.stop());return}
        s.mics.push(mic);
        mic.getAudioTracks()[0].onended=()=>stopRecording(s,'Audio disconnected');
        const gain=s.audio.createGain();
        s.gains[i]=gain;
        s.audio.createMediaStreamSource(mic).connect(gain).connect(s.delay);
      }
      applyMix(device.mix);
      await s.audio.resume();
      if(s.stopping)return;
      s.stream.addTrack(dest.stream.getAudioTracks()[0]);
    }
    const mimeType=s.audio?'video/webm;codecs=vp8,opus':'video/webm;codecs=vp8';
    const recorder=s.recorder=new MediaRecorder(s.stream,{mimeType,videoBitsPerSecond:8000000});
    recorder.ondataavailable=e=>{
      if(!e.data.size)return;
      if(s.pending>=5){stopRecording(s,'Disk too slow');return}
      s.pending++;
      s.chain=s.chain.then(async()=>{
        const bytes=new Uint8Array(await e.data.arrayBuffer());
        await ipc.invoke('record-chunk',{id,bytes});
      }).catch(()=>stopRecording(s,'Write failed')).finally(()=>{s.pending--});
    };
    recorder.onerror=e=>stopRecording(s,e.error.name);
    recorder.onstop=()=>finishRecording(s);
    if(s.stopping)return finishRecording(s);
    recorder.start(1000);
    ipc.send('record-ready',id,s.surface.mode);
  }catch(e){s.error=e.name;finishRecording(s)}
});
function stopRecording(s,error){
  if(error&&!s.error)s.error=error;
  if(s.stopping)return;
  s.stopping=true;
  if(!s.recorder)return void finishRecording(s);
  if(s.recorder.state==='recording')s.recorder.stop();
}
async function finishRecording(s){
  if(s.finishing)return;
  s.finishing=true;
  s.mics?.forEach(m=>m.getTracks().forEach(t=>t.stop()));
  if(s.audio)await s.audio.close().catch(()=>{});
  s.stream?.getTracks().forEach(t=>t.stop());
  s.surface?.close();
  await s.chain;
  session=null;
  ipc.send('record-done',{id:s.id,error:s.error});
}
ipc.on('record-stop',(_,id)=>{if(session?.id===id)stopRecording(session)});
ipc.on('record-frame',(_,id,bytes)=>{
  if(!session||session.id!==id||session.stopping)return;
  try{
    session.surface.draw(bytes);
    ipc.send('record-ready',id);
  }catch(err){stopRecording(session,err.message==='GPU'?'GPU':err.name)}
});

function applyMix({a,b,delay}){
  if(!session?.audio)return;
  const time=session.audio.currentTime;
  session.gains.forEach((g,i)=>g.gain.setTargetAtTime(i?b:a,time,0.015));
  session.delay.delayTime.setTargetAtTime(delay,time,0.02);
}
ipc.on('mix',(_,settings)=>applyMix(settings));

// Color grading occurs before picture-in-picture and text composition.
function grader({size,bytes}){
  const canvas=document.createElement('canvas');
  canvas.width=1920;
  canvas.height=1080;
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false});
  if(!gl)throw Error('WebGL 2 unavailable');
  const program=gl.createProgram();
  function shader(type,source){
    const sh=gl.createShader(type);
    gl.shaderSource(sh,'#version 300 es\n'+source);
    gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);
    gl.deleteShader(sh);
  }
  shader(gl.VERTEX_SHADER,'out vec2 uv; void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}');
  shader(gl.FRAGMENT_SHADER,'precision highp float;in vec2 uv;uniform sampler2D src;uniform highp sampler3D lut;uniform float n;out vec4 color;void main(){vec3 x=texture(src,uv).rgb;color=vec4(texture(lut,(x*(n-1.)+0.5)/n).rgb,1.);}');
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('LUT shader');
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program,'lut'),1);
  gl.uniform1f(gl.getUniformLocation(program,'n'),size);
  function texture(target){
    gl.bindTexture(target,gl.createTexture());
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  }
  gl.activeTexture(gl.TEXTURE1);
  texture(gl.TEXTURE_3D);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage3D(gl.TEXTURE_3D,0,gl.RGB8,size,size,size,0,gl.RGB,gl.UNSIGNED_BYTE,bytes);
  gl.activeTexture(gl.TEXTURE0);
  texture(gl.TEXTURE_2D);
  return {
    apply(video){
      if(gl.isContextLost())return video;
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,video);
      gl.drawArrays(gl.TRIANGLES,0,3);
      return canvas;
    },
    close(){gl.getExtension('WEBGL_lose_context')?.loseContext()}
  };
}
