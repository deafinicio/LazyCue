import {profile} from './profiles.mjs';
import path from 'node:path';
import {createRequire} from 'node:module';

const load=createRequire(import.meta.url);
const STOP=0,START=1,PUBLISH=2,STATUS=3;

export class VideoOutput{
  constructor(bin,notify,frames,loadPublisher=load){
    this.loadPublisher=loadPublisher;
    this.bin=bin;
    this.notify=notify;
    this.frames=frames;
    this.sent=0;
    this.repeated=0;
    this.delivered=0;
    this.dropped=0;
    this.skipped=0;
    this.lastTick=performance.now();
    this.sample={time:this.lastTick,sent:0,delivered:0};
    this.last=0;
    this.frames.programId=0;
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
  paint(image){
    const {width,height}=image.getSize();
    if(!width||!height)return;
    this.image=image;
    this.bitmap=null;
    this.cameraFresh=true;
    if(this.reading)this.publish();
    this.fresh=true;
    this.dirty=true;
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
  refreshMonitor(){
    if(this.dirty&&Date.now()-this.last>=100){
      this.dirty=false;
      this.frames.programId++;
      this.last=Date.now();
      this.frames.program=this.image.resize({width:640,quality:'good'}).toJPEG(80);
    }
  }
  get active(){return !!this.publisher}
  camera(on){
    if(!on){
      clearInterval(this.pollTimer);
      this.publisher?.(STOP);
      this.publisher=null;
      this.reading=false;
      this.client='';
    }else if(!this.active){
      const publisher=this.loadPublisher(path.join(this.bin,'camera','Publisher.node'));
      if(typeof publisher!=='function'||!publisher(START,this.profile.fps,this.profile.height))
        throw Error('Camera shared memory unavailable');
      this.publisher=publisher;
      this.sent=this.sample.sent=this.repeated=this.dropped=this.failed=0;
      this.reading=false;
      this.cameraFresh=true;
      this.pollTimer=setInterval(()=>this.pollCamera(),50);
    }
    return {camera:this.active};
  }
  pollCamera(){
    const [reading,reads,repeats,missed,w,h,period]=JSON.parse(this.publisher(STATUS));
    this.sent=reads;
    this.repeated=repeats;
    this.dropped=missed+this.failed;
    this.reading=!!reading;
    this.client=reading&&period?w+'×'+h+' @ '+Math.round(1e7/period):'';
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
    return {cameraFps:rate(this.sent-sent),recordFps:rate(this.delivered-delivered),
      dropped:this.dropped,skipped:this.skipped};
  }
  tick(now=performance.now()){
    const missed=Math.max(0,Math.round((now-this.lastTick)*this.profile.fps/1000)-1);
    this.lastTick=now;
    if(this.recording)this.skipped+=missed+Number(!this.image||!this.record);
    if(!this.record||!this.image){this.refreshMonitor();return}
    this.pixels();
    if(this.bitmap.length!==this.byteLength)return;
    if(this.record){
      const deliver=this.record;
      this.record=null;
      // The renderer keeps its previous texture for unchanged frames.
      deliver(this.fresh?this.bitmap:null);
      this.fresh=false;
      this.delivered++;
    }
    this.refreshMonitor();
  }
  close(){clearInterval(this.timer);this.camera(false)}
}
