import {spawn} from 'node:child_process';
import {release} from 'node:os';
import path from 'node:path';

export const supported=process.platform==='win32'&&Number(release().split('.')[2])>=22000;
export class CameraSession {
  constructor(bin,notify,launch=spawn){
    this.file=path.join(bin,'mf','Bridge.exe');
    this.notify=notify;
    this.launch=launch;
  }
  start(){
    this.stop();
    const proc=this.process=this.launch(this.file,[],{windowsHide:true,stdio:['pipe','pipe','pipe']});
    let ready=false,detail='',message='';
    const timer=setTimeout(()=>fail('timeout'),10000);
    const fail=reason=>{
      if(proc!==this.process)return;
      this.stop();
      this.notify({camera:true,error:'Media Foundation · '+reason+' · DirectShow active'});
    };
    proc.once('error',e=>fail(e.code));
    proc.stdin.on('error',()=>{});
    proc.stderr.on('data',data=>{detail=(detail+data).slice(-64).trim()});
    proc.stdout.on('data',data=>{
      message=(message+data).slice(-64);
      if(!ready&&message.includes('ready')){
        clearTimeout(timer);
        ready=true;this.notify({camera:true,mf:true});
      }
    });
    proc.once('exit',code=>{clearTimeout(timer);fail(detail||'exit '+code)});
    this.cancel=()=>clearTimeout(timer);
  }
  stop(){
    this.cancel?.();
    const proc=this.process;
    this.process=null;
    if(!proc||proc.exitCode!==null)return;
    proc.stdin.end();
    const timeout=setTimeout(()=>{if(proc.exitCode===null)proc.kill()},1800);
    timeout.unref();
    proc.once('exit',()=>clearTimeout(timeout));
  }
}
