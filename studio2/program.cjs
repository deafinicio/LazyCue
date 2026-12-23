// This isolated, offscreen renderer owns capture. The UI never opens a
// second handle to the ATEM or includes its own controls in Program.
const {ipcRenderer:ipc}=require('electron');
// One capture per device, shared by the independent rehearsal and on-air
// compositions. Only the on-air canvas is attached to the Program DOM.
// Choose which input frames to draw when the camera is faster than the output.
// Works on capture timestamps (ms), so a late delivery cannot change the choice.
// Near-integer ratios (59.94 -> 30) take exactly every Nth frame. Other ratios
// (50 -> 30) keep the average rate and cannot be perfectly even.
function cadence(source,target){
  const period=1000/target;
  let interval=1000/source,last,next;
  return time=>{
    const delta=time-last;
    last=time;
    if(next===undefined||delta<=0||delta>1000){next=time+period;return true}
    if(delta<interval*1.5)interval+=(delta-interval)/32;
    if(time+interval/2<next)return false;
    const ratio=period/interval,whole=Math.round(ratio);
    next=Math.abs(ratio-whole)<whole*0.01?time+period:next+period;
    if(next<=time)next=time+period;
    return true;
  };
}
function compositor(ipc){
  function canvas(w=1920,h=1080){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    return c;
  }
  const proof=canvas(640,360),thumb=canvas(640,360),bars=canvas();
  let surface,ctx;
  function createSurface(width,height){
    // Do not resize a backing store that may still be shared with the GPU
    // compositor or a pending rehearsal frame. Replace it in the same DOM slot.
    const next=canvas(width,height);
    next.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
    const context=next.getContext('2d',{alpha:false,colorSpace:'srgb'});
    context.imageSmoothingQuality='high';
    if(surface)surface.replaceWith(next);
    else document.body.prepend(next);
    surface=next;ctx=context;
  }
  createSurface(1920,1080);
  const small=thumb.getContext('2d',{alpha:false});
  const sample=proof.getContext('2d',{alpha:false,colorSpace:'srgb'});
  small.imageSmoothingQuality=sample.imageSmoothingQuality='high';
  const test=bars.getContext('2d',{alpha:false});
  ['#eee','#dfdb16','#15dce1','#1cd454','#e227e3','#e73538','#3135ce','#121318'].forEach((color,i)=>{
    test.fillStyle=color;test.fillRect(i*240,0,240,840);
  });
  test.fillStyle='white';test.font='bold 60px Segoe UI';
  test.fillText('LazyCue   /   TEST     1920 × 1080',90,978);
  const chart=canvas();
  const patches=chart.getContext('2d',{alpha:false,colorSpace:'srgb'});
  ['#fff','#ff0','#0ff','#0f0','#f0f','#f00','#00f','#000'].forEach((color,i)=>{
    patches.fillStyle=color;patches.fillRect(i*240,0,240,650);
  });
  for(let i=0;i<1920;i++){
    const value=Math.round(i*255/1919);
    patches.fillStyle='rgb('+[value,value,value].join(',')+')';
    patches.fillRect(i,650,1,160);
  }
  [0,4,8,16,32,64,128,192,224,235,247,255].forEach((value,i)=>{
    patches.fillStyle='rgb('+[value,value,value].join(',')+')';
    patches.fillRect(i*160,810,160,270);
    patches.fillStyle=value<128?'white':'black';patches.font='34px Segoe UI';
    patches.fillText(String(value),i*160+40,1030);
  });
  const movement=canvas(),motion=movement.getContext('2d',{alpha:false});
  const reserve=canvas(),slate=reserve.getContext('2d',{alpha:false});
  slate.fillStyle='#11151e';slate.fillRect(0,0,1920,1080);
  slate.fillStyle='#acf067';slate.font='bold 76px Segoe UI';slate.textAlign='center';
  slate.fillText(document.documentElement.lang==='en'?'Signal interrupted':'Сигнал перервано',960,550);
  let signal='black',lost=0,frames=0,frameNumber=0,renderMs=0;
  function motionFrame(){
    const n=frameNumber++;
    motion.fillStyle='#10151d';motion.fillRect(0,0,1920,1080);
    motion.fillStyle='#acf067';motion.fillRect((n*12)%1848,0,72,1080);
    motion.font='bold 84px monospace';
    for(const y of [116,1000]){
      motion.fillStyle='#10151d';motion.fillRect(24,y-88,1330,118);
      motion.fillStyle='#fff';motion.fillText('#'+n+'   '+Math.round(performance.now())+' ms',44,y);
    }
    return movement;
  }
  ipc.on('signal',(_,mode)=>{signal=mode;draw()});
  const pool=new Map();
  const key=l=>l.kind+':'+l.id;
  const visible=s=>s?.layers.filter(l=>!l.hidden)||[];
  let captureMode='auto';
  ipc.on('capture-mode',(_,mode)=>{captureMode=mode});
  function detachReader(v){
    const reader=v.reader;
    v.reader=null;
    if(reader)reader.cancel().catch(()=>{}).finally(()=>reader.releaseLock());
  }
  function stop(v){
    v.closed=true;
    detachReader(v);
    v.frame?.close();
    v.frame=null;
    if(v.callback!=null)v.cancelVideoFrameCallback?.(v.callback);
    for(const track of v.stream?.getTracks()||[]){
      track.onended=track.onmute=track.onunmute=null;
      track.stop();
    }
    v.srcObject=null;
  }
  let grade,transition,draft,working=false,dirty=true;
  function single(source){
    const base={x:0,y:0,w:1920,h:1080,angle:0,left:0,right:0,top:0,bottom:0,
      brightness:100,contrast:100,saturation:100,opacity:100,blur:0};
    const layers=[{...base,...source}];
    if(source.pip)layers.push({...base,...source.pip,corner:true});
    return {simple:true,layers,transition:source.fade?'fade':'cut',duration:source.fade};
  }
  let live=single({kind:'bars',id:''});
  function release(){
    const keep=new Set([...visible(live),...visible(draft)].map(key));
    for(const [id,v] of pool)if(!keep.has(id)){stop(v);pool.delete(id)}
  }
  function render(c,scene,scale){
    c.setTransform(scale,0,0,scale,0,0);
    c.fillStyle='black';c.fillRect(0,0,1920,1080);
    for(const [i,l] of scene.layers.entries()){
      if(l.hidden)continue;
      const v=pool.get(key(l));
      const missing=(!v||v.lost||(!v.frame&&v.readyState<2))&&['video','display'].includes(l.kind);
      if(missing&&signal!=='slate')continue;
      if(v&&scene===live)v.lastRendered=v.currentTime;
      const input=v?.frame||v;
      const image=missing?reserve:l.kind==='motion'?motionFrame():input?(grade&&i===0?grade.apply(input):input):l.kind==='chart'?chart:bars;
      const width=image.displayWidth||image.videoWidth||image.width,height=image.displayHeight||image.videoHeight||image.height;
      const sw=width*(100-l.left-l.right)/100,sh=height*(100-l.top-l.bottom)/100;
      let {x,y,w,h}=l;
      if(l.corner){
        const percent=Math.max(10,Math.min(50,l.percent||25));
        h=Math.min(960,1920*percent/100*sh/sw);w=h*sw/sh;
        x=l.position?.endsWith('l')?60:1860-w;
        y=l.position?.startsWith('t')?60:1020-h;
      }
      const ratio=Math.min(w/sw,h/sh);
      const dw=l.fit==='stretch'?w:sw*ratio,dh=l.fit==='stretch'?h:sh*ratio;
      c.save();
      try{
        c.translate(x+w/2,y+h/2);c.rotate(l.angle*Math.PI/180);
        c.globalAlpha=l.opacity/100;
        if(l.brightness!==100||l.contrast!==100||l.saturation!==100||l.blur)
          c.filter='brightness('+l.brightness+'%) contrast('+l.contrast+'%) saturate('+l.saturation+'%) blur('+l.blur*scale+'px)';
        if(l.kind==='black')c.fillRect(-w/2,-h/2,w,h);
        else c.drawImage(image,width*l.left/100,height*l.top/100,sw,sh,-dw/2,-dh/2,dw,dh);
      }finally{c.restore()}
    }
  }
  // The camera layer alone already covers the canvas. The DOM overlay still
  // composites above this layer. Transitions and corrections use render().
  function plainFrame(){
    if(!live.simple||live.layers.length!==1||transition||grade)return;
    const layer=live.layers[0];
    if(layer.kind!=='video'||layer.hidden||layer.angle||layer.opacity!==100||layer.blur||
      layer.left||layer.right||layer.top||layer.bottom||layer.x||layer.y||
      layer.w!==1920||layer.h!==1080||layer.brightness!==100||
      layer.contrast!==100||layer.saturation!==100)return;
    const v=pool.get(key(layer));
    if(!v?.frame||v.lost)return;
    const f=v.frame;
    if(f.displayWidth===surface.width&&f.displayHeight===surface.height)return f;
  }
  let lastDraw=0,fastFrames=0;
  function draw(){
    lastDraw=performance.now();
    const direct=plainFrame();
    if(direct){
      ctx.setTransform(1,0,0,1,0,0);
      ctx.drawImage(direct,0,0);
      fastFrames++;
    }else render(ctx,live,surface.width/1920);
    frames++;
    renderMs+=performance.now()-lastDraw;
    if(transition){
      const progress=(performance.now()-transition.time)/transition.duration;
      if(progress<1){
        ctx.save();
        if(transition.kind==='wipe'){
          ctx.beginPath();ctx.rect(progress*1920,0,1920,1080);ctx.clip();
        }else ctx.globalAlpha=1-progress;
        ctx.drawImage(transition.from,0,0);ctx.restore();
      }else transition=null;
    }
    if(!draft)rehearse();
  }

  // The clean preview travels straight between renderers. The Program
  // monitor separately receives the final paint including the DOM graphics.
  let link,shown=false,inFlight=false,fallback=false;
  function rehearse(){
    dirty=true;
    flushPreview();
  }
  function flushPreview(){
    if(!shown||!link||inFlight||!dirty)return;
    if(draft)render(sample,draft,1/3);
    dirty=false;
    inFlight=true;
    if(!fallback){
      let frame;
      try{
        const direct=!draft&&plainFrame();
        frame=direct?direct.clone():new VideoFrame(draft?proof:surface,{timestamp:Math.round(performance.now()*1000)});
        link.postMessage(frame,[frame]);
        return;
      }catch{frame?.close();fallback=true}
    }
    if(!draft)small.drawImage(surface,0,0,640,360);
    const image=(draft?sample:small).getImageData(0,0,640,360);
    link.postMessage(image,[image.data.buffer]);
  }
  ipc.on('rehearsal-port',event=>{
    link?.close();
    link=event.ports[0];
    shown=inFlight=fallback=false;
    link.onmessage=({data})=>{
      if(data.drawn||data.fallback)inFlight=false;
      if(data.fallback){fallback=true;dirty=true}
      if(typeof data.show==='boolean'){shown=data.show;dirty=true}
      flushPreview();
    };
  });

  // Only a remote operator requesting a snapshot needs a JPEG.
  ipc.on('preview-snapshot',()=>{
    if(draft)render(sample,draft,1/3);
    else small.drawImage(surface,0,0,640,360);
    (draft?proof:thumb).toBlob(async blob=>{
      ipc.send('clean',blob?new Uint8Array(await blob.arrayBuffer()):null);
    },'image/jpeg',0.84);
  });
  ipc.on('lut',(_,lut)=>{
    try{
      const next=lut?grader(lut):null;
      grade?.close();grade=next;draw();if(draft)rehearse();
    }catch(e){ipc.send('source-info',{error:e.message})}
  });
  draw();
  // A hidden video element may present far fewer frames than the camera
  // delivers. Read camera tracks directly and keep just the newest frame.
  // Display capture and older Chromium builds retain the video element path.
  let lastRefresh=-1,lastDraft=-1,scheduled;
  // Coalesce PiP/camera updates within a refresh without waiting for rAF.
  function scheduleDraw(){
    const remaining=1000/target-(performance.now()-lastDraw);
    if(remaining<=1||live.layers.length===1){
      clearTimeout(scheduled);scheduled=null;
      draw();
    }else if(!scheduled){
      scheduled=setTimeout(()=>{scheduled=null;draw()},Math.ceil(remaining));
    }
  }
  function arrived(v,id,now){
    v.lastFrame=performance.now();
    if(v.lost&&!v.track.muted)v.lost=false;
    v.received++;
    // Keep draining the input even when the selected output is slower.
    if(v.cadence&&!v.cadence(v.frame?v.frame.timestamp/1000:v.lastFrame))return;
    if(now!==lastDraft&&draft?.layers.some(l=>!l.hidden&&key(l)===id)){
      lastDraft=now;
      rehearse();
    }
    if(now!==lastRefresh&&live.layers.some(l=>!l.hidden&&key(l)===id)){
      lastRefresh=now;
      scheduleDraw();
    }
  }
  function observeVideo(v,id){
    if(!v.requestVideoFrameCallback)return;
    function frame(now){
      if(pool.get(id)!==v)return;
      v.callback=v.requestVideoFrameCallback(frame);
      arrived(v,id,now);
    }
    v.callback=v.requestVideoFrameCallback(frame);
  }
  async function openReader(v){
    if(!v.camera||captureMode==='video'||typeof MediaStreamTrackProcessor!=='function')return false;
    let timer;
    try{
      const processor=new MediaStreamTrackProcessor({track:v.track,maxBufferSize:1});
      const reader=v.reader=processor.readable.getReader();
      const first=reader.read().then(({value})=>{
        if(v.reader!==reader){value?.close();return false}
        if(!value)return false;
        v.frame=value;
        return true;
      });
      if(await Promise.race([first,new Promise(resolve=>{timer=setTimeout(()=>resolve(false),1800)})]))return true;
    }catch{ /* unsupported track, use the same stream with HTML video */ }
    finally{clearTimeout(timer)}
    detachReader(v);
    v.fallback=true;
    return false;
  }
  async function readCamera(v,id){
    const reader=v.reader;
    try{
      while(pool.get(id)===v){
        const {value,done}=await reader.read();
        if(v.closed||pool.get(id)!==v){value?.close();return}
        if(done)break;
        const previous=v.frame;
        v.frame=value;
        previous?.close();
        arrived(v,id,performance.now());
      }
    }catch{ /* switch just this input to video playback below */ }
    if(v.closed||pool.get(id)!==v||v.track.readyState==='ended')return;
    detachReader(v);
    v.fallback=true;
    try{
      v.srcObject=v.stream;
      await v.play();
      if(v.closed||pool.get(id)!==v)return;
      v.frame?.close();v.frame=null;
      observeVideo(v,id);
      arrived(v,id,performance.now());
    }catch{
      if(!v.closed&&pool.get(id)===v)v.track.onended?.();
    }
  }
  let target=30,watchdog;
  function checkFrames(){
    const age=performance.now()-lastDraw;
    for(const v of pool.values()){
      const track=v.track;
      const stalled=v.camera&&(v.reader||v.requestVideoFrameCallback)&&performance.now()-v.lastFrame>2500;
      if(!v.lost&&(stalled||track.muted&&performance.now()-v.mutedAt>750)){
        v.lost=true;lost++;draw();if(draft)rehearse();
      }
    }
    if(live.layers.some(l=>!l.hidden&&l.kind==='motion')){draw();return}
    if(draft?.layers.some(l=>{
      const v=!l.hidden&&pool.get(key(l));
      return v&&!v.reader&&!v.requestVideoFrameCallback;
    }))rehearse();
    if(transition&&age>=15||live.layers.some(l=>{
      const v=!l.hidden&&pool.get(key(l));
      return v&&!v.reader&&age>=(v.requestVideoFrameCallback?85:15)&&v.currentTime!==v.lastRendered;
    }))draw();
  }
  function captureSize(camera){
    // Ask cameras for their full rate and drop frames here. With a maximum
    // Chromium drops them first, unevenly when the rates are not exact multiples.
    const full=target%25===0?50:60;
    return {width:{ideal:format.width},height:{ideal:format.height},
      frameRate:camera?{ideal:full}:{ideal:target,max:target}};
  }
  function pace(v){
    const rate=v.track.getSettings().frameRate;
    v.cadence=v.camera&&rate>target*1.01?cadence(rate,target):null;
  }
  function retune(v){
    const track=v.track;
    const {width,height,frameRate}=track.getSettings();
    // A lower output profile does not require renegotiating a working
    // camera. Keep the original track while it covers the new 16:9 profile.
    if(v.reader&&!v.tuning&&width>=format.width&&height>=format.height&&
      width*format.height===height*format.width&&frameRate>=target*0.998){
      pace(v);
      return;
    }
    const token=v.tuning={};
    track.applyConstraints({...track.getConstraints(),...captureSize(v.camera)})
      .catch(()=>{
        if(!v.closed&&v.tuning===token)ipc.send('source-info',{error:'IN · '+track.label+' · '+format.width+'×'+format.height+' @ '+target});
      }).finally(()=>{if(v.tuning===token){v.tuning=null;pace(v)}});
  }
  function setRate(fps){
    target=fps;
    clearTimeout(scheduled);scheduled=null;
    clearInterval(watchdog);
    watchdog=setInterval(checkFrames,1000/fps);
    if(surface.width!==format.width||surface.height!==format.height){
      createSurface(format.width,format.height);
    }
    for(const v of pool.values())retune(v);
    test.fillStyle='black';test.fillRect(0,840,1920,240);
    test.fillStyle='white';test.fillText('LazyCue   /   TEST     '+format.width+' × '+format.height+'   '+Number(fps.toFixed(2))+' FPS',90,978);
    draw();
  }
  let format={width:1920,height:1080,fps:30};
  setRate(format.fps);
  ipc.on('profile',(_,p)=>{format=p;setRate(p.fps)});

  let countedAt=performance.now();
  setInterval(()=>{
    const now=performance.now(),elapsed=now-countedAt;
    countedAt=now;
    const sources=new Set(),seen=new Set(),inputs=[];
    for(const l of visible(live)){
      const v=pool.get(key(l));
      if(!v||seen.has(v))continue;
      seen.add(v);
      const observed=v.reader||v.requestVideoFrameCallback?Math.round(v.received*10000/elapsed)/10:null;
      const fps=v.track.getSettings().frameRate;
      const width=v.frame?.displayWidth||v.videoWidth,height=v.frame?.displayHeight||v.videoHeight;
      const path=v.reader?'Track':v.fallback?'Video (fallback)':'Video';
      const slow=v.camera&&observed!==null&&observed<Math.min(fps||target,target)*.5;
      v.slow=slow?(v.slow||0)+1:0;
      const below=width<format.width||height<format.height||(fps>0&&fps<format.fps*0.99)||v.slow>=2;
      inputs.push({path,width,height,format:v.frame?.format||null,rateLimited:!!v.cadence,configuredFps:fps,observedFps:observed,slow:v.slow>=2,
        muted:v.track.muted,ageMs:Math.round(now-v.lastFrame),kind:l.kind});
      sources.add((below?'⚠ ':'')+path+' '+width+'×'+height+(fps?' @ '+Math.round(fps*100)/100:'')+
        (observed!==null?' / '+observed+' FPS':''));
    }
    for(const v of pool.values())v.received=0;
    // Record only the type and playback counters, never titles or file URLs.
    const cue=document.getElementById('stage')?.dataset.cue||'none';
    const movie=document.querySelector('#slate-layer video');
    const quality=movie?.getVideoPlaybackQuality?.();
    const playback=quality?{total:quality.totalVideoFrames,dropped:quality.droppedVideoFrames,
      paused:movie.paused,readyState:movie.readyState}:null;
    ipc.send('pipeline',{inputs,cue,playback,fastFrames,lut:!!grade,visibility:document.visibilityState,renderFps:Math.round(frames*10000/elapsed)/10,
      renderMs:frames?Number((renderMs/frames).toFixed(2)):null,losses:lost,
      signalLost:visible(live).some(l=>['display','video'].includes(l.kind)&&(!pool.has(key(l))||pool.get(key(l)).lost)),
      audioDelayMs:session?.delay?Math.round(session.delay.delayTime.value*1000):null});
    frames=renderMs=fastFrames=0;
    ipc.send('source-formats',[...sources].join(' · '));
  },1000);
  async function acquire(l){
    if(['black','bars','chart','motion'].includes(l.kind)||pool.has(key(l)))return;
    const v=document.createElement('video');
    v.muted=true;v.playsInline=true;
    const initial=format,size=captureSize(l.kind==='video');
    try{
      if(l.kind==='display')await ipc.invoke('choose-display',l.id);
      const request=l.kind==='display'?navigator.mediaDevices.getDisplayMedia({video:size,audio:false}):
        navigator.mediaDevices.getUserMedia({video:{...size,...(l.id?{deviceId:{exact:l.id}}:{})},audio:false});
      // A stalled driver must not block all later cuts. Release late grants.
      let expired=false,timer;
      const timeout=new Promise((_,reject)=>{
        timer=setTimeout(()=>{expired=true;reject(Error('Capture timeout'))},10000);
      });
      try{
        v.stream=await Promise.race([request,timeout]);
        v.track=v.stream.getVideoTracks()[0];
        v.camera=l.kind==='video';
        if(!await Promise.race([openReader(v),timeout])){
          v.srcObject=v.stream;
          await Promise.race([v.play(),timeout]);
        }
      }finally{
        clearTimeout(timer);
        if(expired&&!v.stream)request.then(stream=>stream.getTracks().forEach(t=>t.stop()),()=>{});
      }
      const track=v.track;
      if(track.readyState==='ended')throw Error('Signal lost');
      v.received=0;v.lastFrame=v.mutedAt=performance.now();
      track.onmute=()=>{v.mutedAt=performance.now()};
      track.onunmute=()=>{v.lastFrame=performance.now();v.lost=false;draw();if(draft)rehearse()};
      track.onended=()=>{
        if(pool.get(key(l))!==v)return;
        if(!v.lost)lost++;pool.delete(key(l));stop(v);draw();if(draft)rehearse();
        ipc.send('source-info',{error:'Signal lost · '+(l.label||track.label)});
      };
      pool.set(key(l),v);
      if(initial!==format)retune(v);else pace(v);
      if(v.reader)void readCamera(v,key(l));else observeVideo(v,key(l));
    }catch(e){stop(v);throw e}
  }
  // Serialize display requests. Coalesce pointer moves and newer cuts separately.
  const pending={};
  let running;
  async function pump(){
    if(working)return;
    working=true;
    while(pending.live||pending.draft){
      const job=running=pending.live||pending.draft;
      const {slot,scene,token}=job;
      delete pending[slot];
      try{
        for(const l of visible(scene)){
          if(job.cancelled)break;
          if(!['bars','black','chart','motion'].includes(l.kind)&&!pool.has(key(l)))await acquire(l);
        }
        if(job.cancelled)continue;
        if(visible(scene).some(l=>!['bars','black','chart','motion'].includes(l.kind)&&!pool.has(key(l))))throw Error('Signal lost');
        if(slot==='draft')draft=scene;
        else{
          if(scene.transition!=='cut'){
            const from=canvas();
            from.getContext('2d').drawImage(surface,0,0,1920,1080);
            transition={from,time:performance.now(),duration:scene.duration,kind:scene.transition};
          }else transition=null;
          const prior=live;
          live=scene;
          try{draw()}catch(error){live=prior;transition=null;draw();throw error}
          const first=scene.layers[0];
          ipc.send('source-info',{label:scene.name||pool.get(key(first))?.track.label||first.kind});
        }
        if(slot==='draft')rehearse();
        if(token)ipc.send('scene-result',{token,ok:true});
      }catch(e){
        if(!job.cancelled){
          if(token)ipc.send('scene-result',{token,ok:false});
          ipc.send('source-info',{error:e.name+' · '+e.message});
        }
      }finally{running=null;release()}
    }
    working=false;
  }
  function cancel(job){
    if(!job||job.cancelled)return;
    job.cancelled=true;
    if(job.token)ipc.send('scene-result',{token:job.token,ok:false});
  }
  function queue(slot,scene,token){
    cancel(pending[slot]);
    if(running?.slot===slot)cancel(running);
    pending[slot]={slot,scene,token};
    void pump();
  }
  ipc.on('adjust',(_,source)=>{
    // Source controls must never change an independent scene or take a
    // pending source to air. Also update an in-flight single-source cut.
    for(const scene of [live,running?.scene,pending.live?.scene]){
      if(!scene?.simple||key(scene.layers[0])!==key(source))continue;
      for(const k of ['brightness','contrast','saturation']){
        if(Number.isFinite(source[k]))scene.layers[0][k]=Math.min(200,Math.max(0,source[k]));
      }
      if(scene===live)draw();
    }
  });
  ipc.on('input',(_,source)=>queue('live',single(source)));
  ipc.on('composition',(_,job)=>queue(job.slot,job.scene,job.token));
  ipc.on('cancel-composition',(_,token)=>{
    if(running?.token===token)cancel(running);
    for(const slot of ['draft','live'])if(pending[slot]?.token===token){
      cancel(pending[slot]);delete pending[slot];
    }
  });
}
window.addEventListener('DOMContentLoaded',()=>compositor(ipc));
// Electron sends top-down BGRA. A full-screen triangle swizzles the channels
// without scanning two million pixels in JS. Reuse storage on static scenes.
function recordingSurface(gpu,{width=1920,height=1080}={}){
  function surface(){
    const c=document.createElement('canvas');
    c.width=width;
    c.height=height;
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
      attach(gl.FRAGMENT_SHADER,'precision highp float; uniform highp sampler2D src; out vec4 color; void main(){ivec2 p=ivec2(gl_FragCoord.xy);color=vec4(texelFetch(src,ivec2(p.x,textureSize(src,0).y-1-p.y),0).bgr,1.);}');
      gl.linkProgram(pipeline);
      if(!gl.getProgramParameter(pipeline,gl.LINK_STATUS))throw Error('Shader');
      gl.useProgram(pipeline);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,width,height);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      if(gl.getError()!==gl.NO_ERROR)throw Error('Texture');
      return {canvas,mode:'WebGL 2',draw(bytes){
        if(gl.isContextLost())throw new Error('GPU');
        if(bytes)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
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
      frame=new VideoFrame(bytes,{format:'BGRX',codedWidth:width,codedHeight:height,timestamp:0});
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
    s.surface=recordingSurface(device.gpu,device.profile);
    s.stream=s.surface.canvas.captureStream(device.profile?.fps||30);
    const channels=device.inputs;
    if(channels.some(Boolean)){
      s.audio=new AudioContext({sampleRate:48000,latencyHint:device.latency||'balanced'});
      await s.audio.audioWorklet.addModule('/studio-audio.js');
      if(s.stopping)return;
      s.mix=new AudioWorkletNode(s.audio,'studio-mix',{
        numberOfInputs:2,numberOfOutputs:1,outputChannelCount:[2],
        channelCount:2,channelCountMode:'explicit',channelInterpretation:'speakers'
      });
      const formats=['',''];
      s.mix.port.onmessage=({data:peaks})=>{
        if(!s.stopping&&s===session)ipc.send('audio-levels',{id,peaks,formats});
      };
      s.mix.onprocessorerror=()=>stopRecording(s,'Mix failed');
      const dest=s.audio.createMediaStreamDestination();
      s.delay=s.audio.createDelay(2);
      s.mix.connect(s.delay).connect(dest);
      s.gains=[];
      s.mics=[];
      for(const [i,key] of channels.entries()){
        if(!key)continue;
        const mic=await navigator.mediaDevices.getUserMedia({audio:{deviceId:{exact:key},sampleRate:{ideal:48000},channelCount:{ideal:device.channels||2},
          echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false});
        if(s.stopping){mic.getTracks().forEach(t=>t.stop());return}
        s.mics.push(mic);
        const track=mic.getAudioTracks()[0];
        const settings=track.getSettings();
        formats[i]=(settings.sampleRate||'?')+' Hz · '+(settings.channelCount||'?')+' ch';
        track.onended=()=>stopRecording(s,'Audio disconnected');
        const gain=s.audio.createGain();
        s.gains[i]=gain;
        s.audio.createMediaStreamSource(mic).connect(gain).connect(s.mix,0,i);
      }
      applyMix(device.mix,true);
      await s.audio.resume();
      if(s.stopping)return;
      s.stream.addTrack(dest.stream.getAudioTracks()[0]);
    }
    const mimeType=s.audio?'video/webm;codecs=vp8,opus':'video/webm;codecs=vp8';
    const recorder=s.recorder=new MediaRecorder(s.stream,{mimeType,videoBitsPerSecond:device.videoRate||8000000,...(s.audio?{audioBitsPerSecond:device.audioRate||192000}:{})});
    recorder.ondataavailable=e=>{
      if(!e.data.size)return;
      if(s.pending>=(device.live?20:5)){stopRecording(s,'Disk too slow');return}
      s.pending++;
      s.chain=s.chain.then(async()=>{
        const bytes=new Uint8Array(await e.data.arrayBuffer());
        await ipc.invoke('record-chunk',{id,bytes});
      }).catch(()=>stopRecording(s,'Write failed')).finally(()=>{s.pending--});
    };
    recorder.onerror=e=>stopRecording(s,e.error.name);
    recorder.onstop=()=>finishRecording(s);
    if(s.stopping)return finishRecording(s);
    recorder.start(device.live?250:1000);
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
  s.mix?.port.close();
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

function applyMix({a,b,delay},initial=false){
  if(!session?.audio)return;
  const time=session.audio.currentTime;
  function set(param,value,smoothing){
    if(initial)param.setValueAtTime(value,time);
    else param.setTargetAtTime(value,time,smoothing);
  }
  session.gains.forEach((g,i)=>set(g.gain,i?b:a,0.015));
  set(session.delay.delayTime,delay,0.02);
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
