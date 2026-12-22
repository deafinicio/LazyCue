import {InputError} from './state.mjs';
import {V,Source,pressValue} from './rodecaster/protocol/index.js';
import {formatMixLevel,parseMixLevel} from './rodecaster/model.js';
import {fade} from './fade.mjs';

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
      await this.close();this.mode=mode;this.mix=mix;this.issue='module';
      if(mode==='midi'){
        const {Output}=await import('@julusian/midi');
        this.issue='midiOpen';
        const out=this.midi=new Output();
        const ports=Array.from({length:out.getPortCount()},(_,i)=>i).filter(i=>/r[oø]decaster.*pro\s*(ii|2)|^MIDI Function(?: \d+)?$/i.test(out.getPortName(i)));
        if(ports.length!==1){this.issue=ports.length?'midiMany':'midiMissing';throw unavailable()}
        out.openPort(ports[0]);this.status='ready';return;
      }
      const {RodecasterDevice}=await import('./rodecaster/device.js');
      const {listControlDevices}=await import('./rodecaster/hid-transport.js');
      const devices=listControlDevices();
      if(devices.length!==1){this.issue=devices.length?'hidMany':'hidMissing';throw unavailable()}
      this.issue='hidOpen';
      const d=this.device=new RodecasterDevice({serial:devices[0].serialNumber});
      d.on('status',(status,message)=>{
        if(this.device!==d)return;
        this.status=status;
        if(message?.startsWith('no full sync'))this.issue='hidSync';
        if(status!=='ready')this.locked=true;
      });
      this.status='connecting';d.start();
    }catch{await this.close();throw unavailable()}finally{this.busy=false}
  }
  // Only offer source assignments actually exposed by this USB tree.
  assignments(strips){
    const d=this.device;
    if(!d?.ready||d.capabilities.model!=='pro2'||d.capabilities.isInSetup||!d.capabilities.sources)return [];
    strips ??= d.strips();
    const assigned=strips.map(x=>x.source).filter(Boolean);
    const overlap=(a,b)=>a===b||(a.startsWith('combo')&&b.startsWith('combo')&&
      [...a.slice(5)].some(ch=>b.slice(5).includes(ch)));
    const available=d.capabilities.sources.filter(id=>Source.has(id)&&!id.startsWith('callme')&&
      !assigned.some(other=>overlap(id,other))).map(id=>({id,name:Source.label(id)}));
    return strips.filter(x=>x.faderId&&d.capabilities.supportsFader(x.faderId)&&
      (x.source||d.stripSourceOrdinal(x.index)===-1)&&d.prop(d.channelPath(x.index),'channelInputSource')!=null)
      .map(x=>({input:x.index,source:x.source,name:x.name,available}));
  }
  route(i,c=this.device.stripCells(i).find(c=>c.mix===this.mix)){
    const d=this.device;
    if(!c||c.disabled||d.capabilities.model!=='pro2'||d.capabilities.isInSetup)return null;
    if(typeof d.propBool?.(c.path,'mixLink')!=='boolean'||typeof d.propBool?.(c.path,'mixMute')!=='boolean')return null;
    const request=c.link?'mixUnlinkRequest':'mixLinkRequest';
    return {...c,canLink:!c.mute&&!!d.prop(c.path,request)};
  }
  cell(i,c=this.device.stripCells(i).find(c=>c.mix===this.mix)){
    const d=this.device;
    if(!c||c.disabled||c.link||d.capabilities.model!=='pro2'||d.capabilities.isInSetup||!level(c.level)||!level(c.anchor))return null;
    const parsed=parseMixLevel(d.propString(c.path,'mixLevelWithAnchor'));
    if(!parsed||!level(parsed.level)||!level(parsed.anchor))return null;
    return c;
  }
  read(){
    const d=this.device,s={status:this.status,mode:this.mode,mix:this.mix,locked:this.locked,strips:[]};
    if(this.midi)s.strips=Array.from({length:6},(_,index)=>({index,name:'CH '+(index+1)}));
    if(!d?.ready)return s;
    const strips=d.strips();
    return {...s,assignments:this.assignments(strips),model:d.capabilities.model,firmware:d.capabilities.firmware,bank:d.padBank,monitor:d.monitorLevel,
      monitorMute:d.monitorMuted,record:d.recordState,strips:strips.filter(x=>x.source).map(x=>{
        const send=d.stripCells(x.index).find(c=>c.mix===this.mix) ?? null;
        const c=this.cell(x.index,send),route=this.route(x.index,send);
        return {index:x.index,name:x.name,source:x.source,muted:x.muted,cued:x.cued,fader:x.faderLevel,writable:!!c,level:c?.level??x.faderLevel,
          linked:route?.link,canLink:route?.canLink,sendMuted:route?.mute};
      })};
  }
  async run({action,input:i,value,ms=0,mix,source,channels},signal){
    signal?.throwIfAborted();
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
      if(mix!==this.mix||!Array.isArray(channels)||!channels.length||channels.length>d.stripCount||channels.some(x=>!x)||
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
      const original = d.stripSource(i);
      return fade(d, mix + '/' + i, {
        signal, ms, value, interval:60,
        read: () => this.cell(i)?.level,
        write: (target, stop) => d.queueOperation(async guard => {
          stop.throwIfAborted();
          if (this.device !== d || this.locked || mix !== this.mix || d.stripSource(i) !== original) throw unavailable();
          const current = this.cell(i);
          if (!current) throw unavailable();
          const next = V.string(formatMixLevel(target, current.anchor));
          await d.write(current.path, 'mixLevelWithAnchor', next, guard);
        })
      });
    }
    throw unavailable();
  }
}
