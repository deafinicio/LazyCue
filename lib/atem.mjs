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
      this.ip=ip;this.issue='module';
      const d=this.device=await this.factory();
      this.status='waiting';this.issue='socket';
      const mark=s=>{if(this.device===d)this.status=s};
      d.on('connected',()=>mark('ready'));
      d.on('disconnected',()=>mark('disconnected'));
      // A single unsupported state command does not close the UDP session.
      d.on('error',message=>{
        if(!String(message).startsWith('MutateState failed:'))mark('error');
      });
      await d.connect(ip);
    }catch{await this.close();throw new InputError('ATEM · connection failed')}
    finally{this.busy=false}
  }
  read(){
    const s=this.device?.state,me=s?.video?.mixEffects?.[0];
    const inputs=Object.values(s?.inputs||{}).filter(i=>i&&i.inputId>0&&i.inputId<1000&&(i.meAvailability&1)).map(i=>({id:i.inputId,name:i.longName||i.shortName||String(i.inputId)}));
    const caps=s?.info?.capabilities;
    const rates=['mix','dip','wipe','DVE'].map(k=>me?.transitionSettings?.[k]?.rate);
    const styles=rates.flatMap((rate,i)=>Number.isInteger(rate)&&(i!==3||caps?.DVEs>0)?[i]:[]);
    const macros=(s?.macro?.macroProperties||[]).flatMap((m,id)=>
      id<s.info?.macroPool?.macroCount&&m?.isUsed&&!m.hasUnsupportedOps?[{id,name:m.name||'Macro '+(id+1)}]:[]);
    const tally={};
    for(const key of ['program','preview']){
      try{tally[key]=this.device?.listVisibleInputs?.(key,0)||[]}catch{tally[key]=[]}
    }
    const recording=s?.recording?.status,streaming=s?.streaming?.status;
    // Never expose streaming.service (it includes a stream key) or file names.
    return {rates,styles,macros,tally,
      tbar:me?.transitionPosition?.handlePosition,transitioning:me?.transitionPosition?.inTransition,
      pip:!!(caps?.DVEs&&me?.upstreamKeyers?.[0]),
      stillCount:caps?.mediaPlayers?s.info.mediaPool?.stillCount||0:0,
      macro:s?.macro?.macroPlayer?.isRunning?s.macro.macroPlayer.macroIndex:null,
      recording:recording?.state,recordError:recording?.error,streaming:streaming?.state,streamError:streaming?.error,
      status:this.status,ip:this.ip,model:s?.info?.productIdentifier,inputs,program:me?.programInput,preview:me?.previewInput,
      usk:me?.upstreamKeyers?.[0]?.onAir,dsk:s?.video?.downstreamKeyers?.[0]?.onAir,ftb:me?.fadeToBlack?.isFullyBlack,
      style:me?.transitionProperties?.nextStyle,
      audio:Object.entries(s?.fairlight?.inputs||{}).flatMap(([index,i])=>Object.entries(i?.sources||{}).flatMap(([source,v])=>{
        const options=v?.properties?.supportedMixOptions?.filter(x=>[1,2,4].includes(x));
        return options?.length?[{index:+index,source,name:s.inputs?.[index]?.shortName||index,mode:v.properties.mixOption,options}]:[];
      }))};
  }
  async run({action,input,value,style,rate,corner,source},signal){
    signal?.throwIfAborted();
    const d=this.device, s=this.read();
    if(!d||s.status!=='ready')throw new InputError('ATEM offline');
    if(action==='cut')return d.cut(0);
    if(action==='auto')return d.autoTransition(0);
    const valid=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
    if(action==='tbar'&&s.tbar!=null&&valid(value,10000))return d.setTransitionPosition(value,0);
    if(action==='recording'&&typeof value==='boolean'&&s.recording===(value?0:1)){
      if(value&&s.recordError!==2)throw new InputError('ATEM · перевірте диск / check recording disk');
      return value?d.startRecording():d.stopRecording();
    }
    if(action==='streaming'&&typeof value==='boolean'&&(value?s.streaming===1:[2,4].includes(s.streaming)))
      return value?d.startStreaming():d.stopStreaming();
    if(action==='transition'&&valid(style,3)&&valid(rate,250)&&rate&&
        s.styles.includes(style)){
      await d['set'+['Mix','Dip','Wipe','DVE'][style]+'TransitionSettings']({rate},0);
      signal?.throwIfAborted();
      return d.setTransitionStyle({nextStyle:style},0);
    }
    if(action==='ftb'&&s.ftb!=null)return d.fadeToBlack(0);
    if(action==='usk'&&s.usk!=null&&typeof value==='boolean')return d.setUpstreamKeyerOnAir(value,0,0);
    if(action==='dsk'&&s.dsk!=null&&typeof value==='boolean')return d.setDownstreamKeyOnAir(value,0);
    if(action==='macro'&&s.macros.some(m=>m.id===value))return d.macroRun(value);
    if(action==='still'&&valid(value,s.stillCount-1))return d.setMediaPlayerSource({sourceType:1,stillIndex:value},0);
    if(action==='audio'&&[1,2,4].includes(value)&&s.audio.some(a=>a.index===input&&a.source===source&&a.options.includes(value)))return d.setFairlightAudioMixerSourceProps(input,source,{mixOption:value});
    if(!['pip','program','preview'].includes(action)||!s.inputs.some(i=>i.id===input))
      throw new InputError('ATEM · перевірте функцію і стан / check capability and current state');
    if(action==='pip'&&s.pip&&valid(corner,3)){
      await d.setUpstreamKeyerType({mixEffectKeyType:3},0,0);
      signal?.throwIfAborted();
      await d.setUpstreamKeyerFillSource(input,0,0);
      signal?.throwIfAborted();
      await d.setUpstreamKeyerDVESettings({sizeX:250,sizeY:250,positionX:corner%2?11000:-11000,positionY:corner>1?-6000:6000},0,0);
      signal?.throwIfAborted();
      return d.setUpstreamKeyerOnAir(true,0,0);
    }
    if(action==='preview')return d.changePreviewInput(input,0);
    if(action==='program')return d.changeProgramInput(input,0);
    throw new InputError('ATEM command');
  }
}
