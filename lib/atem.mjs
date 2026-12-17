import {privateIP} from './lan.mjs';
import {InputError} from './state.mjs';

export class Switcher {
  constructor(factory=async()=>new (await import('atem-connection')).Atem({disableMultithreaded:true})){
    this.factory=factory;this.status='off';this.ip='';
  }
  async close(){
    const old=this.device;this.device=null;this.status='off';
    await old?.destroy();
  }
  async connect(ip){
    if(!privateIP(ip)||this.busy)throw new InputError('ATEM · private IPv4');
    this.busy=true;
    try{
      await this.close();
      this.ip=ip;
      const d=this.device=await this.factory();
      this.status='waiting';
      const mark=s=>{if(this.device===d)this.status=s};
      d.on('connected',()=>mark('ready'));
      d.on('disconnected',()=>mark('waiting'));
      d.on('error',()=>mark('error'));
      await d.connect(ip);
    }catch{await this.close();throw new InputError('ATEM · connection failed')}
    finally{this.busy=false}
  }
  read(){
    const s=this.device?.state,me=s?.video?.mixEffects?.[0];
    const inputs=Object.values(s?.inputs||{}).filter(i=>i&&i.inputId>0&&i.inputId<1000&&(i.meAvailability&1)).map(i=>({id:i.inputId,name:i.longName||i.shortName||String(i.inputId)}));
    return {status:this.status,ip:this.ip,model:s?.info?.productIdentifier,inputs,program:me?.programInput,preview:me?.previewInput};
  }
  async run({action,input}){
    const d=this.device, s=this.read();
    if(!d||s.status!=='ready')throw new InputError('ATEM offline');
    if(action==='cut')return d.cut(0);
    if(action==='auto')return d.autoTransition(0);
    if(!s.inputs.some(i=>i.id===input))throw new InputError('ATEM input');
    if(action==='preview')return d.changePreviewInput(input,0);
    if(action==='program')return d.changeProgramInput(input,0);
    throw new InputError('ATEM command');
  }
}
