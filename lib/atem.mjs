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
    return {status:this.status,ip:this.ip,model:s?.info?.productIdentifier,inputs,program:me?.programInput,preview:me?.previewInput,
      usk:me?.upstreamKeyers?.[0]?.onAir,dsk:s?.video?.downstreamKeyers?.[0]?.onAir,ftb:me?.fadeToBlack?.isFullyBlack,
      style:me?.transitionProperties?.nextStyle,rates:['mix','dip','wipe','DVE'].map(k=>me?.transitionSettings?.[k]?.rate),
      audio:Object.entries(s?.fairlight?.inputs||{}).flatMap(([index,i])=>Object.entries(i?.sources||{}).map(([source,v])=>({index:+index,source,name:s.inputs?.[index]?.shortName||index,mode:v?.properties?.mixOption})))};
  }
  async run({action,input,value,style,rate,corner,source}){
    const d=this.device, s=this.read();
    if(!d||s.status!=='ready')throw new InputError('ATEM offline');
    if(action==='cut')return d.cut(0);
    if(action==='auto')return d.autoTransition(0);
    const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
    if(action==='transition'&&valid(style,3)&&valid(rate,250)&&rate){
      await d['set'+['Mix','Dip','Wipe','DVE'][style]+'TransitionSettings']({rate},0);
      return d.setTransitionStyle({nextStyle:style},0);
    }
    if(action==='ftb')return d.fadeToBlack(0);
    if(action==='usk'&&typeof value==='boolean')return d.setUpstreamKeyerOnAir(value,0,0);
    if(action==='dsk'&&typeof value==='boolean')return d.setDownstreamKeyOnAir(value,0);
    if(action==='macro'&&valid(value,99))return d.macroRun(value);
    if(action==='still'&&valid(value,63))return d.setMediaPlayerSource({sourceType:1,stillIndex:value},0);
    if(action==='audio'&&[1,2,4].includes(value)&&s.audio.some(a=>a.index===input&&a.source===source))return d.setFairlightAudioMixerSourceProps(input,source,{mixOption:value});
    if(!s.inputs.some(i=>i.id===input))throw new InputError('ATEM input');
    if(action==='pip'&&valid(corner,3)){
      await d.setUpstreamKeyerType({mixEffectKeyType:3},0,0);
      await d.setUpstreamKeyerFillSource(input,0,0);
      await d.setUpstreamKeyerDVESettings({sizeX:250,sizeY:250,positionX:corner%2?11000:-11000,positionY:corner>1?-6000:6000},0,0);
      return d.setUpstreamKeyerOnAir(true,0,0);
    }
    if(action==='preview')return d.changePreviewInput(input,0);
    if(action==='program')return d.changeProgramInput(input,0);
    throw new InputError('ATEM command');
  }
}
