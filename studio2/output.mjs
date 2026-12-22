import {profile} from './profiles.mjs';
import path from 'node:path';
import {spawn} from 'node:child_process';

export class VideoOutput{
  constructor(bin,notify,frames){
    this.bin=bin;
    this.notify=notify;
    this.frames=frames;
    this.sent=0;
    this.repeated=0;
    this.nextCamera=0;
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
    this.timer=setInterval(()=>this.tick(),1000/p.fps);
    if(this.image)this.paint(this.image);
  }
  paint(image){
    const {width,height}=image.getSize();
    if(!width||!height)return;
    this.image=image;
    this.bitmap=null;
    this.cameraFresh=true;
    if(this.requested)this.flushCamera();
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
  get active(){return !!this.child}
  camera(on){
    if(!on){
      const child=this.child;
      this.child=null;
      clearTimeout(this.cameraTimer);
      this.cameraTimer=null;
      this.requested=false;
      this.reading=false;
      child?.stdin.end();
      if(child)setTimeout(()=>{if(child.exitCode===null)child.kill()},1200).unref();
    }else if(!this.child){
      const child=spawn(path.join(this.bin,'camera','Sender.exe'),[String(this.profile.height)],{
        windowsHide:true,stdio:['pipe','pipe','ignore']});
      this.child=child;
      this.nextCamera=0;
      this.cameraFresh=true;
      this.reading=this.requested=false;
      child.stdout.on('data',data=>{
        if(this.child!==child)return;
        for(const flag of data){
          this.reading=flag===1;
          if(this.reading){
            this.requested=true;
            this.flushCamera();
          }
        }
      });
      child.stdin.on('drain',()=>this.flushCamera());
      const failed=()=>{
        if(this.child!==child)return;
        this.child=null;
        this.requested=this.reading=false;
        clearTimeout(this.cameraTimer);
        this.cameraTimer=null;
        child.kill();
        this.notify({camera:false,error:'Sender.exe'});
      };
      child.stdout.on('error',failed);
      child.on('error',failed);
      child.on('exit',failed);
      child.stdin.on('error',failed);
    }
    return {camera:this.active};
  }
  flushCamera(now=performance.now()){
    if(!this.requested||!this.child||!this.image||this.child.stdin.writableNeedDrain)return;
    // Some DirectShow consumers request as quickly as Send completes.
    // Pace only outstanding requests, using the newest paint at delivery.
    if(this.cameraTimer)return;
    const wait=this.nextCamera-now;
    if(wait>0.5){
      this.cameraTimer=setTimeout(()=>{
        this.cameraTimer=null;
        this.flushCamera();
      },Math.ceil(wait));
      return;
    }
    const period=1000/this.profile.fps;
    // Keep timer rounding from accumulating. Never burst after a stall.
    this.nextCamera=Math.max(this.nextCamera,now-3)+period;
    const pipe=this.child.stdin;
    this.requested=false;
    if(this.cameraFresh){
      this.pixels();
      if(this.bitmap.length!==this.byteLength){
        this.dropped++;
        this.camera(false);
        this.notify({camera:false,error:'Invalid camera frame'});
        return;
      }
      pipe.write(Buffer.of(1));
      pipe.write(this.bitmap);
      this.cameraFresh=false;
    }else{
      pipe.write(Buffer.of(0));
      this.repeated++;
    }
    this.sent++;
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
    if(this.requested&&!this.cameraTimer)this.dropped+=missed+Number(!this.image||this.child?.stdin.writableNeedDrain);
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
