import {broadcast,destination} from './broadcast.mjs';
import {matrix} from './profiles.mjs';
import {probe,liveRate} from './encoders.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {finished} from 'node:stream/promises';

// Only the main process chooses paths. Each recording owns one exclusive file.
export class Recording {
  constructor(folder,send,notify,connect=broadcast,select=probe){
    this.select=select;
    this.folder=folder;
    this.send=send;
    this.notify=notify;
    this.connect=connect;
    this.warn=()=>{};
  }
  start(device,url,preference='libx264'){
    if(this.file)throw Error('Recording busy');
    if(url)destination(url);
    const stamp=new Date().toISOString().replaceAll(':','-');
    this.path=path.join(this.folder,'LazyCue-'+stamp+'.webm');
    const id=this.id=randomUUID();
    this.started=this.owned=this.stopping=this.finishing=false;
    this.failure=null;
    this.codec=null;
    this.sentStart=false;
    this.url=url;
    this.profile=url&&device.liveRate?{...device.profile,liveRate:device.liveRate}:device.profile;
    // The WebM feeds the H.264 encoder. Keep it clearly above the stream rate.
    if(url&&device.profile)device={...device,videoRate:Math.max(device.videoRate||0,liveRate(this.profile)*1500)};
    this.inputMatrix=device.matrix;
    const file=this.file=fs.createWriteStream(this.path,{flags:'wx'});
    this.done=finished(file).catch(e=>{this.failure=e.code||'Write failed'});
    file.once('error',e=>{
      this.failure=e.code||'Write failed';
      if(this.owned)this.stop();
      else void this.finish({id});
    });
    file.once('open',async()=>{
      this.owned=true;
      if(this.stopping)return void this.finish({id});
      if(url){
        const codec=await this.select(preference,undefined,this.profile);
        if(id!==this.id||this.stopping||this.finishing)return;
        this.codec=codec;
      }
      this.sentStart=true;
      this.send('record-start',{device:{...device,live:!!url},id});
    });
  }
  get streaming(){return !!(this.url||this.stream)}
  stop(){
    if(!this.file||this.stopping||this.finishing)return;
    this.stopping=true;
    this.url=null;
    if(this.sentStart)this.send('record-stop',this.id);
    else if(this.owned)void this.finish({id:this.id});
  }
  async chunk({bytes,id}){
    if(id!==this.id||!this.file||this.failure||this.finishing||!(bytes instanceof Uint8Array)||bytes.length>16*1024*1024)
      throw Error('Recording stream closed');
    // Await local writes. Network congestion must never block the disk path.
    await new Promise((resolve,reject)=>this.file.write(bytes,err=>err?reject(err):resolve()));
    if(this.id!==id||this.failure||this.finishing)return;
    if(this.url&&!this.stopping){
      const url=this.url;
      this.url=null;
      try{
        this.stream=this.connect(url,reason=>{
          if(this.id!==id||this.finishing)return;
          this.stream=null;
          this.warn(reason);
        },undefined,this.codec,this.profile,matrix(bytes,this.inputMatrix));
      }catch{this.warn('encoder')}
    }
    this.stream?.push(bytes);
  }
  async finish({id,error}){
    if(id!==this.id||!this.file||this.finishing)return;
    this.finishing=true;
    this.url=null;
    this.stream?.stop();
    this.stream=null;
    this.file.end();
    await this.done;
    const saved=!!this.file.bytesWritten;
    if(!saved&&this.owned)await fs.promises.unlink(this.path).catch(()=>{});
    const result={recording:false,error:this.failure||error,path:saved?this.path:null};
    this.file=null;
    this.id=null;
    this.notify(result);
  }
}
