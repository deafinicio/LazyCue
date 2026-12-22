import fs from 'node:fs';
import path from 'node:path';
import {fork} from 'node:child_process';
import {nearby,privateIP} from './lan.mjs';
import {InputError} from './state.mjs';

const defaults={
  obs:{port:4455,auto:false,reconnect:false},
  atem:{ip:'',auto:false,reconnect:false},
  rode:{mode:'hid',mix:4,auto:false,reconnect:false}
};

function validate(key,value){
  if(!Object.hasOwn(defaults,key)||!value||typeof value!=='object'||Array.isArray(value))throw new InputError('Connection settings');
  const fields=Object.keys(defaults[key]);
  const data=Object.fromEntries(fields.map(k=>[k,value[k]]));
  if(typeof data.auto!=='boolean'||typeof data.reconnect!=='boolean')throw new InputError('Auto / reconnect');
  if(key==='atem'&&!(data.ip===''&&!data.auto)&&!privateIP(data.ip))throw new InputError('ATEM · введіть приватну IPv4 / enter a private IPv4 address');
  if(key==='obs'&&(!Number.isInteger(data.port)||data.port<1024||data.port>65535))throw new InputError('OBS · порт / port 1024–65535');
  if(key==='rode'&&(!['hid','midi'].includes(data.mode)||!Number.isInteger(data.mix)||data.mix<0||data.mix>9))throw new InputError('RØDE · USB HID/MIDI, mix 0–9');
  return data;
}

// Never log request bodies, IPC payloads, access links or device identifiers.
export function diagnostics(dir){
  const file=path.join(dir,'diagnostics.log');
  return (scope,event)=>{
    try{
      if(fs.existsSync(file)&&fs.statSync(file).size>128*1024)fs.renameSync(file,file+'.1');
      fs.appendFileSync(file,new Date().toISOString()+' '+scope+' '+event+'\n',{mode:0o600});
    }catch{/* Diagnostics must not prevent startup. */}
  };
}

export function preferences(dir,log){
  const file=path.join(dir,'connections.json');
  const prefs=structuredClone(defaults);
  try{
    if(fs.existsSync(file)){
      if(fs.statSync(file).size>16384)throw Error();
      const saved=JSON.parse(fs.readFileSync(file,'utf8'));
      if(!saved||typeof saved!=='object'||Array.isArray(saved))throw Error();
      for(const key of Object.keys(defaults)){
        let entry=saved[key];
        if(entry==null)continue;
        if(key==='atem'&&typeof entry==='string')entry={ip:entry,auto:true,reconnect:false};
        if(key==='rode'&&entry.mode==='hid'&&entry.auto===undefined&&entry.reconnect===undefined)
          entry={...entry,auto:true,reconnect:false};
        try{prefs[key]=validate(key,entry)}catch{log(key,'invalid settings · auto-connect disabled')}
      }
    }
  }catch{log('connections.json','invalid or unreadable · using defaults')}
  function save(key,patch){
    if(!Object.hasOwn(defaults,key)||!patch||typeof patch!=='object'||Array.isArray(patch))throw new InputError('Connection');
    const next=validate(key,{...prefs[key],...patch});
    try{
      fs.writeFileSync(file+'.tmp',JSON.stringify({...prefs,[key]:next}),{mode:0o600});
      fs.renameSync(file+'.tmp',file);
    }catch{throw new InputError('connections.json · перевірте права запису / check write access')}
    prefs[key]=next;
    return next;
  }
  return {prefs,save};
}

const help={
  atem:'ATEM · перевірте IP і LAN / check IP and LAN',
  rode:'RØDE · перевірте USB 1 і режим / check USB 1 and mode'
};

const issues={
  worker:'Не запустився процес керування / Device process unavailable',
  module:'Не завантажився модуль керування / Driver module unavailable',
  lost:'Зв’язок втрачено / Connection lost',
  atemTimeout:'Немає підтвердження ATEM за 12 с · перевірте UDP 9910 та ATEM Software Control / No ATEM handshake',
  subnet:'IP поза локальними підмережами · перевірте маршрут до ATEM / Check route to ATEM',
  socket:'Помилка з’єднання ATEM · UDP 9910 / ATEM connection failed',
  hidMissing:'Не знайдено USB HID · перевірте порт USB 1 на пульті та кабель даних / No control interface',
  hidMany:'Кілька HID-інтерфейсів · залиште один пульт / Multiple control interfaces',
  hidOpen:'Збій USB HID · закрийте інші програми керування та повторіть / HID communication failed',
  hidSync:'Немає повної синхронізації USB HID / HID sync timeout',
  midiMissing:'Не знайдено MIDI-вихід RØDECaster / MIDI output missing',
  midiMany:'Кілька MIDI-виходів RØDECaster / Multiple MIDI outputs',
  midiOpen:'Не вдалося відкрити MIDI · перевірте зайнятість порту / Cannot open MIDI port',
  timeout:'Процес керування не відповідає / Device process timed out'
};

export function spawnDevice(key){
  // Explicit Node mode also works when the installed executable is renamed.
  return fork(new URL('./device-host.mjs',import.meta.url),[key],{
    silent:true,windowsHide:true,execArgv:[],cwd:process.versions.electron?import.meta.dirname:process.cwd(),
    env:process.versions.electron?{...process.env,ELECTRON_RUN_AS_NODE:'1'}:process.env
  });
}

// Native USB drivers and the ATEM transport may throw outside the connect promise.
// A separate process per device also keeps a blocked native call off the HTTP loop.
export class DeviceLink{
  constructor(key,log,spawn=spawnDevice){
    this.key=key;this.log=log;this.spawn=spawn;this.pending=new Map();this.serial=0;
    this.reset('off');
  }
  reset(status){
    this.state=this.key==='atem'?{inputs:[],ip:this.options?.ip||''}:
      {strips:[],locked:true,mode:this.options?.mode||'hid',mix:this.options?.mix??4};
    this.state.status=status;
    if(status==='error')this.state.error=help[this.key];
  }
  read(){return {...this.state,retrying:!!this.retry}}
  setReconnect(enabled){
    this.reconnect=enabled;
    clearTimeout(this.retry);this.retry=null;
    if(enabled&&this.state.status==='error'&&(this.key!=='atem'||this.options.ip)){
      this.retry=setTimeout(()=>this.connect(this.options),5000);
      this.retry.unref();
    }
  }
  stop(status){
    const child=this.child;
    this.child=null;clearTimeout(this.watch);clearTimeout(this.retry);this.retry=null;
    this.reset(status);
    for(const finish of this.pending.values())finish(new InputError(help[this.key]));
    if(child){
      try{child.kill()}catch{}
    }
  }
  close(){this.stop('off')}
  connect(options){
    this.options=options;this.stop('connecting');this.reconnect=options.reconnect;
    let child;
    const fail=reason=>{
      if(this.child!==child)return;
      if(!Object.hasOwn(issues,reason))reason='worker';
      this.log(this.key,'driver '+reason);
      this.stop('error');this.state.error=issues[reason];this.setReconnect(this.reconnect);
    };
    const heartbeat=ms=>{
      clearTimeout(this.watch);
      this.watch=setTimeout(()=>{
        if(this.state.status==='ready')return fail('timeout');
        if(this.key==='atem')return fail(nearby(options.ip)?'atemTimeout':'subnet');
        fail(options.mode==='hid'?'hidSync':'timeout');
      },ms);
    };
    try{
      child=this.child=this.spawn(this.key);
      child.stdout?.resume();child.stderr?.resume();
      child.on('error',()=>fail('driver error'));
      child.on('exit',code=>fail('driver exited '+code));
      child.on('disconnect',()=>fail('driver disconnected'));
      child.on('message',({state,id,error,alive})=>{
        if(this.child!==child)return;
        if (alive && this.state.status === 'ready') return heartbeat(5000);
        if(id!=null){
          this.pending.get(id)?.(error?new InputError(error):null);
          return;
        }
        if(state?.status!=='ready')return fail(state?.reason||'lost');
        if(this.state.status!=='ready')this.log(this.key,'ready');
        this.state=state;heartbeat(5000);
      });
      heartbeat(12000);
      child.send({connect:options},e=>{if(e)fail('driver unavailable')});
    }catch{child=this.child;fail('could not start driver')}
  }
  async run(command,signal){
    signal?.throwIfAborted();
    const child=this.child;
    if(!child||this.state.status!=='ready')throw new InputError(help[this.key]);
    const id=++this.serial;
    return new Promise((resolve,reject)=>{
      const abort=()=>{
        try { if(child.connected)child.send({abort:id},()=>{}); }
        catch { /* The driver exited while cancelling. */ }
        finish(signal?.reason ?? new InputError(help[this.key]+' · timeout'));
      };
      const finish=error=>{
        clearTimeout(timeout);this.pending.delete(id);signal?.removeEventListener('abort',abort);
        if(error)reject(error);else resolve();
      };
      const timeout=setTimeout(abort,40000);
      this.pending.set(id,finish);
      signal?.addEventListener('abort',abort,{once:true});
      try{child.send({id,command},e=>{if(e)finish(new InputError(help[this.key]))})}
      catch{finish(new InputError(help[this.key]))}
    });
  }
}
