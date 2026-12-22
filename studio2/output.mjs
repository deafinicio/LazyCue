import path from 'node:path';
import {spawn} from 'node:child_process';

export class VideoOutput{
  constructor(bin,notify,frames){
    this.bin=bin;
    this.notify=notify;
    this.frames=frames;
    this.sent=0;
    this.delivered=0;
    this.dropped=0;
    this.skipped=0;
    this.lastTick=performance.now();
    this.sample={time:this.lastTick,sent:0,delivered:0};
    this.last=0;
    this.frames.programId=0;
    this.timer=setInterval(()=>this.tick(),1000/30);
  }
  paint(image){
    const {width,height}=image.getSize();
    if(!width||!height)return;
    this.image=width===1920&&height===1080?image:image.resize({width:1920,height:1080});
    this.bitmap=null;
    this.fresh=true;
    this.dirty=true;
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
      child?.stdin.end();
      if(child)setTimeout(()=>{if(child.exitCode===null)child.kill()},1200).unref();
    }else if(!this.child){
      const child=spawn(path.join(this.bin,'camera','Sender.exe'),[],{
        windowsHide:true,stdio:['pipe','ignore','ignore']});
      this.child=child;
      const failed=()=>{
        if(this.child!==child)return;
        this.child=null;
        child.kill();
        this.notify({camera:false,error:'Sender.exe'});
      };
      child.on('error',failed);
      child.on('exit',failed);
      child.stdin.on('error',failed);
    }
    return {camera:this.active};
  }
  stats(now=performance.now()){
    const {time,sent,delivered}=this.sample;
    this.sample={time:now,sent:this.sent,delivered:this.delivered};
    const rate=n=>Math.round(n*10000/Math.max(1,now-time))/10;
    return {cameraFps:rate(this.sent-sent),recordFps:rate(this.delivered-delivered),
      dropped:this.dropped,skipped:this.skipped};
  }
  tick(now=performance.now()){
    const missed=Math.max(0,Math.round((now-this.lastTick)*30/1000)-1);
    this.lastTick=now;
    if(this.child)this.dropped+=missed+Number(!this.image||this.child.stdin.writableNeedDrain);
    if(this.recording)this.skipped+=missed+Number(!this.image||!this.record);
    this.refreshMonitor();
    const ready=this.child&&!this.child.stdin.writableNeedDrain;
    if((!ready&&!this.record)||!this.image)return;
    this.bitmap??=this.image.toBitmap();
    if(this.bitmap.length!==1920*1080*4)return;
    if(this.record){
      const deliver=this.record;
      this.record=null;
      // The renderer keeps its previous texture for unchanged frames.
      deliver(this.fresh?this.bitmap:null);
      this.fresh=false;
      this.delivered++;
    }
    if(!ready)return;
    this.child.stdin.write(this.bitmap);
    this.sent++;
  }
  close(){clearInterval(this.timer);this.camera(false)}
}
