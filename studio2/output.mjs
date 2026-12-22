import {ClientSamples} from './statistics.mjs';
import {profile} from './profiles.mjs';
import path from 'node:path';
import {createRequire} from 'node:module';

const load=createRequire(import.meta.url);
const STOP=0,START=1,PUBLISH=2,STATUS=3;

export class VideoOutput{
  constructor(bin,notify,monitor,loadPublisher=load){
    this.clients=new ClientSamples();
    this.loadPublisher=loadPublisher;
    this.bin=bin;
    this.notify=notify;
    this.monitor=monitor;
    this.delayFrames=[];
    this.sent=0;
    this.repeated=0;
    this.delivered=0;
    this.dropped=0;
    this.skipped=0;
    this.lastTick=performance.now();
    this.sample={time:this.lastTick,sent:0,delivered:0};
    this.configure(profile());
  }
  configure(p){
    if(this.active||this.recording)throw Error('Output busy');
    this.profile=p;
    this.byteLength=p.width*p.height*4;
    clearInterval(this.timer);
    this.lastTick=performance.now();
    const period=1000/p.fps;
    let deadline=this.lastTick+period;
    const run=()=>{
      const now=performance.now();
      if(now>=deadline-0.5){
        this.tick(now);
        deadline+=period;
        if(deadline<=now)deadline=now+period;
      }
      this.timer=setTimeout(run,Math.max(1,Math.ceil(deadline-performance.now())));
    };
    this.timer=setTimeout(run,period);
    if(this.image)this.paint(this.image);
  }
  paint(image,show=true){
    const {width,height}=image.getSize();
    if(!width||!height)return;
    this.image=image;
    this.bitmap=null;
    this.cameraFresh=true;
    if(this.reading)this.publish();
    this.fresh=true;
    if(show)this.monitor?.paint(image);
  }
  pixels(){
    if(!this.bitmap){
      const {width,height}=this.profile;
      const size=this.image.getSize();
      const frame=size.width===width&&size.height===height?this.image:
        this.image.resize({width,height,quality:'best'});
      this.bitmap=frame.toBitmap();
    }
    return this.bitmap;
  }
  get active(){return !!this.publisher}
  camera(on){
    if(!on){
      clearInterval(this.pollTimer);
      this.publisher?.(STOP);
      this.publisher=null;
      this.clients=new ClientSamples();this.epoch=0;
      this.reading=false;
      this.client='';
    }else if(!this.active){
      const publisher=this.loadPublisher(path.join(this.bin,'camera','Publisher.node'));
      if(typeof publisher!=='function'||!publisher(START,this.profile.num||this.profile.fps,this.profile.height))
        throw Error('Camera shared memory unavailable');
      this.publisher=publisher;
      if(this.flags)publisher(4,this.flags);
      this.sent=this.sample.sent=this.repeated=this.dropped=this.failed=0;
      this.reading=false;
      this.cameraFresh=true;
      this.pollTimer=setInterval(()=>this.pollCamera(),50);
    }
    return {camera:this.active};
  }
  pollCamera(){
    const [reading,reads,repeats,missed,w,h,period,epoch,rows=[]]=JSON.parse(this.publisher(STATUS));
    this.epoch=epoch;
    this.clients.update(rows);
    this.sent=reads;
    this.repeated=repeats;
    this.dropped=missed+this.failed;
    const connected=reading&&!this.reading;
    this.reading=!!reading;
    if(connected)this.onDemand?.();
    this.client=reading&&period?w+'×'+h+' @ '+Number((1e7/period).toFixed(2)):'';
    if(reading&&this.cameraFresh)this.publish();
  }
  publish(){
    if(!this.image)return;
    const bitmap=this.pixels();
    if(bitmap.length!==this.byteLength){
      this.camera(false);
      this.notify({camera:false,error:'Invalid camera frame'});
      return;
    }
    // Contended slots are skipped, never queued. A new paint supersedes
    // the pending image, including while the reader is disconnected.
    if(this.publisher(PUBLISH,bitmap))this.cameraFresh=false;
    else this.failed++;
  }
  stats(now=performance.now()){
    const {time,sent,delivered}=this.sample;
    this.sample={time:now,sent:this.sent,delivered:this.delivered};
    const rate=n=>Math.round(n*10000/Math.max(1,now-time))/10;
    const clients=this.clients.stats(now);
    const cameraFps=clients.length?Math.max(...clients.map(c=>c.fps)):rate(this.sent-sent);
    return {...(clients.length?{clients}:{}),cameraFps,recordFps:rate(this.delivered-delivered),
      dropped:this.dropped,skipped:this.skipped};
  }
  tick(now=performance.now()){
    const missed=Math.max(0,Math.round((now-this.lastTick)*this.profile.fps/1000)-1);
    this.lastTick=now;
    if(this.recording)this.skipped+=missed+Number(!this.image||!this.record);
    if(!this.record||!this.image)return;
    this.pixels();
    if(this.bitmap.length!==this.byteLength)return;
    if(this.record){
      const deliver=this.record;
      this.record=null;
      // The renderer keeps its previous texture for unchanged frames.
      // A negative audio offset delays REC/LIVE video only. Cap retained
      // references even if the clock stops advancing or delivery stalls.
      let frame=this.fresh?this.bitmap:null;
      if(this.videoDelay){
        const queue=this.delayFrames;
        if(frame)queue.push({time:now,frame});
        frame=null;
        while(queue.length&&(queue[0].time<=now-this.videoDelay||queue.length>8))frame=queue.shift().frame;
      }else if(this.delayFrames.length){
        this.delayFrames.length=0;frame=this.bitmap;
      }
      deliver(frame);
      this.fresh=false;
      this.delivered++;
    }
  }
  close(){clearInterval(this.timer);this.camera(false)}
}
