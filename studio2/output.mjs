import path from 'node:path';
import {spawn} from 'node:child_process';

export class VideoOutput{
  constructor(bin,notify,frames){
    this.bin=bin;
    this.notify=notify;
    this.frames=frames;
    this.sent=0;
    this.last=0;
    this.frames.programId=0;
    this.timer=setInterval(()=>this.tick(),1000/30);
  }
  paint(image){
    const {width,height}=image.getSize();
    if(!width||!height)return;
    this.image=width===1920&&height===1080?image:image.resize({width:1920,height:1080});
    this.bitmap=null;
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
  tick(){
    this.refreshMonitor();
    const ready=this.child&&!this.child.stdin.writableNeedDrain;
    if((!ready&&!this.record)||!this.image)return;
    this.bitmap??=this.image.toBitmap();
    if(this.bitmap.length!==1920*1080*4)return;
    if(this.record){
      const deliver=this.record;
      this.record=null;
      deliver(this.bitmap);
    }
    if(!ready)return;
    this.child.stdin.write(this.bitmap);
    this.sent++;
  }
  close(){clearInterval(this.timer);this.camera(false)}
}
