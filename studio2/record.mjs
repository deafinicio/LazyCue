import {broadcast,destination} from './broadcast.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {finished} from 'node:stream/promises';

// Receive compressed chunks only. The renderer never chooses a filesystem path.
export class Recording {
  constructor(folder,send,notify){
    this.folder=folder;
    this.send=send;
    this.notify=notify;
  }
  start(device,url){
    if(url)destination(url);
    if(this.file)throw Error('Recording busy');
    const stamp=new Date().toISOString().replaceAll(':','-');
    this.path=path.join(this.folder,'LazyCue-'+stamp+'.webm');
    this.id=randomUUID();
    this.file=fs.createWriteStream(this.path,{flags:'wx'});
    this.done=finished(this.file).catch(e=>{this.failure=e.code});
    this.failure=null;
    this.file.once('error',e=>{
      if(this.owned)this.stop();
      else void this.finish({id:this.id,error:e.code});
    });
    this.owned=false;
    this.file.once('open',()=>{this.owned=true;
      if(url)this.stream=broadcast(url,error=>{this.stream=null;this.warn(error)});
      this.send('record-start',{device,id:this.id})});
  }
  stop(){
    if(this.file)this.send('record-stop',this.id);
  }
  async chunk({bytes,id}){
    if(id!==this.id || !this.file || this.failure || !(bytes instanceof Uint8Array) || bytes.length>16*1024*1024)
      throw Error('Recording stream closed');
    this.stream?.push(bytes);
    await new Promise((resolve,reject)=>this.file.write(bytes,err=>err?reject(err):resolve()));
  }
  async finish({id,error}){
    if(id!==this.id || !this.file)return;
    this.stream?.stop();
    this.stream=null;
    this.file.end();
    await this.done;
    const failed=this.failure||error;
    if(!this.file.bytesWritten&&this.owned)
      await fs.promises.unlink(this.path).catch(()=>{});
    this.file=null;
    this.id=null;
    this.notify({recording:false,error:failed,path:this.path});
  }
}
