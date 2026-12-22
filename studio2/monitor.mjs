// One complete Program frame may be in transit. The pending frame is a
// reference to the newest paint, never a queue of resized pixel buffers.
export class ProgramMonitor {
  constructor(send,now=()=>performance.now()){
    this.send=send;
    this.now=now;
    this.width=0;
    this.sequence=0;
    this.busy=0;
    this.dirty=false;
    this.resetStats();
  }
  resetStats(){
    this.start=this.now();
    this.draws=this.superseded=this.sum=this.max=0;
  }
  subscribe(width){
    const next=Number.isFinite(width)&&width>0?Math.min(1280,Math.max(320,Math.ceil(width/32)*32)):0;
    if(this.width===next)return;
    this.width=next;
    this.dirty=true;
    this.flush();
  }
  paint(image){
    this.image=image;
    this.painted=this.now();
    if(this.width&&this.dirty&&this.busy)this.superseded++;
    this.dirty=true;
    this.flush();
  }
  flush(){
    if(!this.width||this.busy||!this.image||!this.dirty)return;
    if(this.image.present){
      this.busy=++this.sequence;
      this.sentAt=this.painted;
      this.dirty=false;
      this.image.present(this.busy,this.width);
      return;
    }
    const size=this.image.getSize();
    if(!size.width||!size.height)return;
    const width=Math.min(this.width,size.width);
    const frame=width===size.width?this.image:this.image.resize({width,quality:'good'});
    const {width:w,height:h}=frame.getSize();
    const pixels=frame.toBitmap();
    if(pixels.length!==w*h*4)return;
    this.busy=++this.sequence;
    this.sentAt=this.painted;
    this.dirty=false;
    this.send({id:this.busy,width:w,height:h,pixels});
  }
  ack(id,ok){
    if(!this.busy||id!==this.busy)return;
    this.busy=0;
    if(ok){
      this.draws++;
      const age=this.now()-this.sentAt;
      this.sum+=age;
      this.max=Math.max(age,this.max);
    }
    this.flush();
  }
  stats(){
    const rate=this.draws*1000/Math.max(1,this.now()-this.start);
    const result={enabled:!!this.width,fps:Math.round(rate*10)/10,
      ms:this.draws?Math.round(this.sum/this.draws):null,
      max:Math.round(this.max),skipped:this.superseded};
    this.resetStats();
    return result;
  }
}

// The operator HTTP API still needs JPEGs. Generate only on demand and
// share a single short-lived result across all clients.
export function snapshots(output,request,now=()=>performance.now()){
  const cache=new Map();
  let pending;
  function clean(){
    if(pending)return pending.promise;
    const task=Promise.withResolvers();
    pending=task;
    task.timer=setTimeout(()=>{if(pending===task)finish(null)},1200);
    request();
    return task.promise;
  }
  function finish(bytes){
    if(!pending)return;
    clearTimeout(pending.timer);
    pending.resolve(bytes);
    pending=null;
  }
  return {finish,async get(key){
    const t=now(),entry=cache.get(key);
    if(entry&&t-entry.time<100)return entry.image;
    const image=key==='program'?output.image?.resize({width:640,quality:'good'}).toJPEG(80):clean();
    cache.set(key,{time:t,image});
    return image;
  }};
}
