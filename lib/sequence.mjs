import {setTimeout as delay} from 'node:timers/promises';
import {InputError} from './state.mjs';

// The server owns the cue even after a phone locks or the initiating browser closes.
export class Sequence{
  status={running:false};
  constructor(read,run){this.read=read;this.run=run}
  cancel(){if(this.status.running)this.controller?.abort();else this.status={running:false}}
  start(pad){
    if(this.status.running)throw new InputError('Multi Action · вже виконується / already running');
    const steps=structuredClone(pad.data.steps),presets=this.read().presets||[];
    const plan=steps.map(a=>a.type==='preset'?presets.find(p=>p.id===a.data.id):a);
    if(plan.some(a=>!a||a.type==='multi'))throw new InputError('Multi Action · preset');
    const signal=(this.controller=new AbortController()).signal;
    this.status={running:true,label:pad.label,total:plan.length,step:0};
    this.finished=this.play(plan,signal).catch(e=>{
      this.status.error=signal.aborted?'■ Stop':e instanceof InputError?e.message:'Device error';
    }).finally(()=>{this.status.running=false;this.controller=null});
  }
  async play(plan,signal){
    let take;
    for(const a of plan){
      signal.throwIfAborted();this.status.step++;
      if(a.type==='delay')await delay(a.data.ms,null,{signal});
      else if(a.type==='wait.slate'){
        const live=()=>this.read().live.slate,s=take||live();
        if(!(s.countdown||s.clip)||!s.endsAt)throw new InputError('Multi Action · потрібен відлік / no timer');
        const end=s.endsAt+(s.after?.duration||0);
        while(true){
          const now=Date.now(),current=live();
          if(![s.takeId,s.takeId+'-clip'].includes(current.takeId)||(!current.visible&&now<end))throw new InputError('Multi Action · заставку змінено / slate replaced');
          if(now>=end)break;
          await delay(Math.min(150,end-now),null,{signal});
        }
        take=null;
      }else{
        await this.run(a,signal);
        if(['slate.set','clip.take'].includes(a.type))take=this.read().live.slate;
      }
    }
  }
}
