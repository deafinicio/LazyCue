import {Worker} from 'node:worker_threads';

// The NT handle is borrowed from Electron. It stays in this process and
// remains valid until the worker has finished reading the shared resource.
export function readbackWorker(binary){
  const thread=new Worker(new URL('./readback-worker.mjs',import.meta.url),{workerData:binary});
  let current,dead=false;
  const ready=Promise.withResolvers();
  function finish(value){
    if(!current)return;
    clearTimeout(current.timer);
    current.resolve(value);
    current=null;
  }
  thread.on('error',()=>{dead=true});
  thread.on('exit',()=>{dead=true;ready.resolve(false);finish(null)});
  thread.on('message',data=>{
    if(data==='loaded')ready.resolve(true);
    else finish(data);
  });
  function close(){
    if(!dead){dead=true;void thread.terminate()}
  }
  function read(info,epoch){
    if(dead||current||!valid(info))return Promise.resolve(null);
    const task=current=Promise.withResolvers();
    task.timer=setTimeout(close,2500);
    try{
      thread.postMessage({epoch,handle:info.handle.ntHandle,width:info.codedSize.width,height:info.codedSize.height});
    }catch{finish(null)}
    return task.promise;
  }
  return {read,close,loaded:ready.promise};
}

function valid(info){
  const {width,height}=info?.codedSize||{};
  return Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0&&width<=1920&&height<=1080&&
    info.handle?.ntHandle?.length===8&&['rgba','bgra'].includes(info.pixelFormat);
}

// Validate a real GPU surface and the adapter match, row order and colour
// channels before letting this path handle the user's Program.
export async function probeTextures(win,reader){
  let done=false,reading=false;
  const verified=new Set();
  const task=Promise.withResolvers();
  function finish(ok){
    if(done)return;
    done=true;
    clearTimeout(timer);
    task.resolve(ok);
  }
  const timer=setTimeout(()=>finish(false),3200);
  win.webContents.on('paint',async({texture})=>{
    if(!texture)return;
    if(done||reading||!valid(texture.textureInfo)){texture.release();return}
    reading=true;
    try{
      const info=texture.textureInfo;
      const raw=await reader.read(info);
      if(!raw)return finish(false);
      const b=new Uint8Array(raw);
      const {width:w,height:h}=info.codedSize;
      const pixel=(y,r,g,blue)=>{
        const i=4*(Math.floor(y*h)*w+Math.floor(w/2));
        return Math.abs(b[i]-blue)<=3&&Math.abs(b[i+1]-g)<=3&&Math.abs(b[i+2]-r)<=3;
      };
      if(pixel(.25,222,50,12)&&pixel(.75,27,92,210)){
        // Compare multiple positions written by one animation tick. Ignore
        // the blank initial paint, reject partially updated GPU surfaces.
        const markers=[.05,.35,.65,.95].map(y=>4*(Math.floor(y*h)*w+Math.floor(w*.05)));
        if(markers.every(i=>b[i]===167&&b[i+1]===91)){
          const id=b[markers[0]+2];
          if(!markers.every(i=>b[i+2]===id))return finish(false);
          verified.add(id);
          if(verified.size>=6)return finish(true);
        }
      }
      if(!done)win.webContents.invalidate();
    }catch{finish(false)}
    finally{reading=false;texture.release()}
  });
  const html=`<style>body{margin:0;overflow:hidden}</style><canvas width="320" height="180"></canvas>
    <script>const ctx=document.querySelector("canvas").getContext("2d");let id=0;
    function paint(){
      ctx.fillStyle="rgb(222,50,12)";ctx.fillRect(0,0,320,90);
      ctx.fillStyle="rgb(27,92,210)";ctx.fillRect(0,90,320,90);
      ctx.fillStyle="rgb("+(++id%255)+",91,167)";ctx.fillRect(0,0,40,180);
      requestAnimationFrame(paint);
    }paint();</script>`;
  win.loadURL('data:text/html,'+encodeURIComponent(html)).catch(()=>finish(false));
  return task.promise;
}

function lease(texture){
  let refs=1;
  return {info:texture.textureInfo,retain(){refs++},release(){if(--refs===0)texture.release()}};
}

export class TextureOutput {
  constructor({reader,api,target,output,monitor,bitmap,capture}){
    Object.assign(this,{reader,api,target,output,monitor,bitmap,capture});
    this.drops=this.directFrames=0;
    this.readTimes=[];
    this.shared=true;
    this.native=true;
    this.generation=0;
  }
  get path(){
    return this.shared?(this.native?'D3D11 · GPU':'GPU · capturePage'):
      this.native?'D3D11 · BGRA':'capturePage';
  }
  reset(){
    this.generation++;
    this.latest?.release();
    this.latest=this.copied=null;
    this.monitor.image=null;
    this.output.image=this.output.bitmap=null;
  }
  close(){
    this.closed=true;
    clearTimeout(this.timeout);
    this.reset();
    this.reader.close();
  }
  paint(texture){
    const {width,height}=this.output.profile;
    const info=texture.textureInfo;
    if(this.closed||info.widgetType==='popup'||info.codedSize?.width!==width||info.codedSize?.height!==height){
      texture.release();return;
    }
    if(!valid(info))this.shared=this.native=false;
    if(this.latest&&this.reading&&this.latest!==this.reading)this.drops++;
    this.latest?.release();
    const frame=this.latest=lease(texture);
    if(this.shared)this.monitor.paint({present:(id,w)=>this.present(frame,id,w)});
    // Never let a new reader receive a cached bitmap from an older scene.
    if(!this.needsPixels())this.output.image=this.output.bitmap=null;
    this.request();
  }
  needsPixels(){
    return !this.shared||this.output.reading||this.output.recording;
  }
  async present(frame,id,width){
    frame.retain();
    clearTimeout(this.timeout);
    this.timeout=setTimeout(()=>this.fallback(id),1500);
    this.timeout.unref();
    let imported;
    try{
      imported=this.api.importSharedTexture({textureInfo:frame.info,allReferencesReleased:()=>frame.release()});
      await this.api.sendSharedTexture({frame:this.target(),importedSharedTexture:imported},id,width);
    }catch{
      if(!imported)frame.release();
      this.fallback(id);
    }finally{imported?.release()}
  }
  acknowledge(id,ok){
    if(this.monitor.busy!==id)return;
    clearTimeout(this.timeout);
    if(ok||!this.shared)this.monitor.ack(id,ok);
    else this.fallback(id);
  }
  fallback(id){
    if(this.closed||this.monitor.busy!==id||!this.shared)return;
    this.shared=false;
    this.monitor.image=null;
    this.monitor.ack(id,false);
    if(this.copied===this.latest&&this.output.image)this.monitor.paint(this.output.image);
    else this.request();
  }
  request(force=false){
    if(this.closed||!this.latest||(!force&&!this.needsPixels()))return;
    const epoch=!force&&this.shared&&this.output.reading&&!this.output.recording&&this.output.direct!==false
      ?this.output.epoch:0;
    if(this.reading){
      if(!epoch&&this.directPending){
        this.requireBitmap=true;
        return this.pending.then(()=>this.pending);
      }
      return this.pending;
    }
    if(this.copied===this.latest&&this.output.image)return;
    const frame=this.reading=this.latest;
    frame.retain();
    const generation=this.generation;
    const start=performance.now();
    this.directPending=!!epoch;
    if(epoch)this.output.image=this.output.bitmap=null;
    this.pending=this.copy(frame,epoch).then(image=>{
      if(this.closed||generation!==this.generation)return;
      if(this.readTimes.length<240)this.readTimes.push(performance.now()-start);
      if(image==='published'){
        this.directFrames++;
        this.output.cameraFresh=false;
        return;
      }
      if(!image||!image.getSize().width){this.drops++;return}
      this.copied=frame;
      this.output.paint(image,false);
      if(!this.shared)this.monitor.paint(image);
    }).catch(()=>{this.drops++}).finally(()=>{
      frame.release();
      this.reading=null;
      const force=this.requireBitmap;
      this.requireBitmap=false;
      if(force||frame!==this.latest||epoch&&this.output.epoch!==epoch)this.request(force);
    });
    return this.pending;
  }
  async copy(frame,epoch){
    if(this.native){
      const data=await this.reader.read(frame.info,epoch);
      if(data==='published')return data;
      if(data)return this.bitmap(data,frame.info.codedSize);
      this.native=false;
    }
    return this.closed?null:this.capture();
  }
}
