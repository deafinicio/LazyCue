import {InputError} from './state.mjs';
import {V,Source,pressValue} from './rodecaster/protocol/index.js';
import {formatMixLevel,parseMixLevel} from './rodecaster/model.js';
import {setTimeout as delay} from 'node:timers/promises';

const index=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
const level=n=>Number.isFinite(n)&&n>=0&&n<=1;
const unavailable=()=>new InputError('RØDE · перевірте USB 1, режим і канал / Check USB 1, mode and channel');
export class Mixer{
  status='off';locked=true;mix=4;mode='hid';
  async close(){
    this.locked=true;this.status='off';
    const d=this.device;this.device=null;
    this.midi?.closePort();this.midi=null;
    await d?.stop();
  }
  async connect({mode,mix}){
    if(this.busy||!index(mix,9)||!['hid','midi'].includes(mode))throw unavailable();
    this.busy=true;
    try{
      await this.close();this.mode=mode;this.mix=mix;
      if(mode==='midi'){
        const {Output}=await import('@julusian/midi');
        const out=this.midi=new Output();
        const ports=Array.from({length:out.getPortCount()},(_,i)=>i).filter(i=>/r[oø]decaster.*pro\s*(ii|2)|^MIDI Function(?: \d+)?$/i.test(out.getPortName(i)));
        if(ports.length!==1)throw unavailable();
        out.openPort(ports[0]);this.status='ready';return;
      }
      const {RodecasterDevice}=await import('./rodecaster/device.js');
      const {listControlDevices}=await import('./rodecaster/hid-transport.js');
      const devices=listControlDevices();
      if(devices.length!==1)throw unavailable();
      const d=this.device=new RodecasterDevice({serial:devices[0].serialNumber});
      d.on('status',status=>{if(this.device===d){this.status=status;if(status!=='ready')this.locked=true}});
      this.status='connecting';d.start();
    }catch{await this.close();throw unavailable()}finally{this.busy=false}
  }
  // Only offer source assignments actually exposed by this USB tree.
  assignments(){
    const d=this.device;
    if(!d?.ready||d.capabilities.model!=='pro2'||d.capabilities.isInSetup||!d.capabilities.sources)return [];
    const strips=d.strips(),assigned=strips.map(x=>x.source).filter(Boolean);
    const overlap=(a,b)=>a===b||(a.startsWith('combo')&&b.startsWith('combo')&&
      [...a.slice(5)].some(ch=>b.slice(5).includes(ch)));
    const available=d.capabilities.sources.filter(id=>Source.has(id)&&!id.startsWith('callme')&&
      !assigned.some(other=>overlap(id,other))).map(id=>({id,name:Source.label(id)}));
    return strips.filter(x=>x.faderId&&d.capabilities.supportsFader(x.faderId)&&
      (x.source||d.stripSourceOrdinal(x.index)===-1)&&d.prop(d.channelPath(x.index),'channelInputSource')!=null)
      .map(x=>({input:x.index,source:x.source,name:x.name,available}));
  }
  route(i){
    const d=this.device,c=d.stripCells(i).find(c=>c.mix===this.mix);
    if(!c||c.disabled||d.capabilities.model!=='pro2'||d.capabilities.isInSetup)return null;
    if(typeof d.propBool?.(c.path,'mixLink')!=='boolean'||typeof d.propBool?.(c.path,'mixMute')!=='boolean')return null;
    const request=c.link?'mixUnlinkRequest':'mixLinkRequest';
    return {...c,canLink:!c.mute&&!!d.prop(c.path,request)};
  }
  cell(i){
    const d=this.device,c=d.stripCells(i).find(c=>c.mix===this.mix);
    if(!c||c.disabled||c.link||d.capabilities.isInSetup||!level(c.level)||!level(c.anchor))return null;
    const parsed=parseMixLevel(d.propString(c.path,'mixLevelWithAnchor'));
    if(!parsed||!level(parsed.level)||!level(parsed.anchor))return null;
    return c;
  }
  read(){
    const d=this.device,s={status:this.status,mode:this.mode,mix:this.mix,locked:this.locked,strips:[]};
    if(this.midi)s.strips=Array.from({length:6},(_,index)=>({index,name:'CH '+(index+1)}));
    if(!d?.ready)return s;
    return {...s,assignments:this.assignments(),model:d.capabilities.model,firmware:d.capabilities.firmware,bank:d.padBank,monitor:d.monitorLevel,
      monitorMute:d.monitorMuted,record:d.recordState,strips:d.strips().filter(x=>x.source).map(x=>{
        const c=this.cell(x.index),route=this.route(x.index);
        return {index:x.index,name:x.name,source:x.source,muted:x.muted,cued:x.cued,fader:x.faderLevel,writable:!!c,level:c?.level??x.faderLevel,
          linked:route?.link,canLink:route?.canLink,sendMuted:route?.mute};
      })};
  }
  async run({action,input:i,value,ms=0,mix,source,channels},signal){
    const d=this.device;
    if(this.locked||this.status!=='ready')throw new InputError('RØDE · locked / offline');
    const flag=typeof value==='boolean';
    if(this.midi){
      const cc=(ch,id,v)=>this.midi.sendMessage([176+ch,id,Number(v)]);
      if(action==='pad'&&index(i,7))return cc(i,35,1);
      if(action==='bank'&&index(value,7))return cc(0,0,value);
      if(index(i,5)&&flag&&['mute','cue'].includes(action))return cc(i,action==='mute'?27:24,value);
      throw unavailable();
    }
    if(!d?.ready)throw unavailable();
    if(action==='assign'){
      return d.queueOperation(async guard=>{
        const slot=this.assignments().find(x=>x.input===i&&x.source===source);
        if(this.locked||!slot?.available.some(x=>x.id===value))throw unavailable();
        this.locked=true;
        await d.write(d.channelPath(i),'channelInputSource',V.int(Source.toProtocol(value)),guard);
      });
    }
    if(action==='restore'){
      if(mix!==this.mix||!Array.isArray(channels)||!channels.length||channels.length>d.stripCount||
        new Set(channels.map(x=>x.input)).size!==channels.length)throw unavailable();
      // Preflight the entire preset before writing any send. A hardware failure
      // mid-restore can still leave a partial mix, so identify the failing strip.
      for(const x of channels){
        if(!index(x.input,d.stripCount-1)||!x.source||d.stripSource(x.input)!==x.source||
          !level(x.value)||typeof x.mute!=='boolean'||!this.cell(x.input)||!this.route(x.input))throw unavailable();
      }
      for(const x of channels){
        signal?.throwIfAborted();
        const target={input:x.input,source:x.source,mix};
        try{
          if(x.mute)await this.run({...target,action:'sendMute',value:true},signal);
          await this.run({...target,action:'level',value:x.value},signal);
          if(!x.mute)await this.run({...target,action:'sendMute',value:false},signal);
        }catch{throw new InputError('RØDE · CH '+(x.input+1)+' · перевірте підмікс / check partial restore')}
      }
      return;
    }
    if(action==='pad'&&index(i,7))return d.pressPad(i);
    if(action==='bank'&&index(value,7))return d.setPadBank(value);
    if(action==='record'&&index(value,2))return d.requestRecord(value);
    if(action==='marker')return d.dropMarker();
    if(action==='monitor'&&level(value))return d.setMonitorLevel(value);
    if(action==='monitorMute'&&flag)return d.setMonitorMute(value);
    if(!index(i,d.stripCount-1)||!d.stripSource(i)||(source&&source!==d.stripSource(i)))throw unavailable();
    if(['sendMute','link'].includes(action)&&flag&&mix===this.mix&&source){
      return d.queueOperation(async guard=>{
        signal?.throwIfAborted();
        const route=this.route(i);
        if(!route||this.device!==d||this.locked||source!==d.stripSource(i))throw unavailable();
        if(action==='sendMute'&&!route.link)return d.write(route.path,'mixMute',V.bool(value),guard);
        if(action==='link'&&route.canLink&&route.link!==value){
          this.locked=true;
          return d.write(route.path,value?'mixLinkRequest':'mixUnlinkRequest',pressValue(),guard);
        }
        throw unavailable();
      });
    }
    if(action==='mute'&&flag)return d.setStripMute(i,value);
    if(action==='cue'&&flag)return d.setStripCue(i,value);
    if(action==='level'&&level(value)&&mix===this.mix&&index(ms,30000)){
      const from=this.cell(i)?.level,steps=Math.max(1,Math.ceil(ms/60)),original=d.stripSource(i);
      if(!level(from))throw unavailable();
      for(let k=1;k<=steps;k++){
        if(ms)await delay(ms/steps,null,{signal});
        await d.queueOperation(async guard=>{
          signal?.throwIfAborted();
          if(this.device!==d||this.locked||mix!==this.mix||d.stripSource(i)!==original)throw unavailable();
          const c=this.cell(i);
          if(!c)throw unavailable();
          await d.write(c.path,'mixLevelWithAnchor',V.string(formatMixLevel(from+(value-from)*k/steps,c.anchor)),guard);
        });
      }
      return;
    }
    throw unavailable();
  }
}
