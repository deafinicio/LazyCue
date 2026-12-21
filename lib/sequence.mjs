import {setTimeout as delay} from 'node:timers/promises';
import {InputError} from './state.mjs';
import {cuePlan} from '../public/formats.js';

// The server owns the cue even after a phone locks or the initiating browser closes.
export class Sequence{
  status={running:false};
  constructor(read,run){this.read=read;this.run=run}
  cancel(){if(this.status.running)this.controller?.abort();else this.status={running:false}}
  start(pad){
    if(this.status.running)throw new InputError('Multi Action · вже виконується / already running');
    const state=this.read();
    const plan=structuredClone(pad.data.steps.map(a=>a.type==='preset'?state.presets?.find(p=>p.id===a.data.id):a));
    if(plan.some(a=>!a||a.type==='multi'))throw new InputError('Multi Action · preset');
    const signal=(this.controller=new AbortController()).signal;
    const startedAt=Date.now();
    this.status={running:true,label:pad.label,total:plan.length,step:0,startedAt,...cuePlan(plan,state.live.slate,startedAt)};
    this.finished=this.play(plan,signal).catch(e=>{
      const status=this.status,row=status.timeline[status.step-1];
      status.error=signal.aborted?'■ Stop':e instanceof InputError||e.status===502?e.message:'Помилка пристрою / Device error';
      if(row)Object.assign(row,{status:signal.aborted?'cancelled':'failed',error:status.error,endedAt:Date.now()});
      for(const item of status.timeline)if(item.status==='pending')item.status='skipped';
    }).finally(()=>{this.status.running=false;this.status.endedAt=Date.now();this.controller=null});
  }
  async play(plan,signal){
    let take;
    for(const a of plan){
      signal.throwIfAborted();
      const row=this.status.timeline[this.status.step++];
      Object.assign(row,{status:'running',startedAt:Date.now()});
      if(a.type==='delay')await delay(a.data.ms,null,{signal});
      else if(a.type==='wait.slate'){
        const live=()=>this.read().live.slate,s=take||live();
        if(!s.visible||!(s.countdown||s.clip)||!s.endsAt)throw new InputError('Multi Action · потрібен відлік або ролик / no active countdown or clip');
        const end=s.endsAt+(s.after?.duration||0);
        row.ms=Math.max(0,end-Date.now());
        while(true){
          const now=Date.now(),current=live();
          if(![s.takeId,s.takeId+'-clip'].includes(current.takeId)||(!current.visible&&now<end))throw new InputError('Multi Action · заставку змінено / slate replaced');
          if(now>=end)break;
          await delay(Math.min(100,end-now),null,{signal});
        }
        take=null;
      }else{
        await this.run(a,signal);
        if(['slate.set','clip.take'].includes(a.type))take=structuredClone(this.read().live.slate);
      }
      signal.throwIfAborted();
      Object.assign(row,{status:'done',endedAt:Date.now()});
    }
  }
}
