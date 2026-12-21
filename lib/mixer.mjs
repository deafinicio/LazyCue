import {InputError} from './state.mjs';
import {V} from './rodecaster/protocol/index.js';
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
  cell(i){
    const d=this.device,c=d.stripCells(i).find(c=>c.mix===this.mix);
    if(!c||c.disabled||c.link||!parseMixLevel(d.propString(c.path,'mixLevelWithAnchor')))return null;
    return c;
  }
  read(){
    const d=this.device,s={status:this.status,mode:this.mode,mix:this.mix,locked:this.locked,strips:[]};
    if(this.midi)s.strips=Array.from({length:6},(_,index)=>({index,name:'CH '+(index+1)}));
    if(!d?.ready)return s;
    return {...s,model:d.capabilities.model,firmware:d.capabilities.firmware,bank:d.padBank,monitor:d.monitorLevel,
      monitorMute:d.monitorMuted,record:d.recordState,strips:d.strips().filter(x=>x.source).map(x=>{
        const c=this.cell(x.index);
        return {index:x.index,name:x.name,source:x.source,muted:x.muted,cued:x.cued,writable:!!c,level:c?.level??x.faderLevel,sendMuted:c?.mute};
      })};
  }
  async run({action,input:i,value,ms=0,mix,source},signal){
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
    if(action==='pad'&&index(i,7))return d.pressPad(i);
    if(action==='bank'&&index(value,7))return d.setPadBank(value);
    if(action==='record'&&index(value,2))return d.requestRecord(value);
    if(action==='marker')return d.dropMarker();
    if(action==='monitor'&&level(value))return d.setMonitorLevel(value);
    if(action==='monitorMute'&&flag)return d.setMonitorMute(value);
    if(!index(i,d.stripCount-1)||!d.stripSource(i)||(source&&source!==d.stripSource(i)))throw unavailable();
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
