import { expireLayers } from './formats.js?v=762ad31e7458';
import { tr } from './locale.js?v=762ad31e7458';
// Browser-only transport for the GitHub Pages preview. Never connects to OBS or /api.
import { upgradeBranding, initialState, applyAction, liveState } from './demo-state.js?v=762ad31e7458';

const base = new URL('./', import.meta.url);
const storageKey = `obs-overlay-demo-v1:${base.pathname}`;
const streams = new Set();
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(storageKey) : null;
let memory;
function seed() {
  let state=initialState();
  state=applyAction(state,{type:'question.save',data:{name:tr("Глядач"),tag:tr("Запитання аудиторії"),text:tr("Як показати запитання поверх відео під час трансляції?")}});
  
  state=applyAction(state,{type:'speaker.save',data:{name:tr("Ведучий"),role:tr("Прямий ефір")}});
  state=applyAction(state,{type:'poll.create',data:{question:tr("Що спробуємо наступним?"),options:[tr("Таймер"),tr("Титри"),tr("Анімації")]}});
  return {state,assets:{},ballots:{}};
}
function read() {
  try {
    let raw=localStorage.getItem(storageKey);
    // A renamed Pages project has a new URL but shares the same browser origin.
    if (!raw && /^\/lazycue\/(docs\/)?$/i.test(base.pathname)) {
      for (const previous of ['Overlazy','overlazy','Obs-weboverlay']) {
        raw=localStorage.getItem(storageKey.replace(/:\/lazycue\//i,':/'+previous+'/'));
        if (raw) break;
      }
    }
    if(raw){
      const saved=JSON.parse(raw);
      if(saved.state?.version===1){ upgradeBranding(saved.state);expireLayers(saved.state.live,Date.now());return saved; }
    }
  }
  catch { /* Private/restricted storage falls back to this tab's memory. */ }
  memory ||= seed();expireLayers(memory.state.live,Date.now());return memory;
}
function write(data) {
  const json=JSON.stringify(data);
  try { localStorage.setItem(storageKey,json); }
  catch(error){if(error.name==='QuotaExceededError')throw new Error(tr("Сховище демоверсії заповнене. Скиньте демо або використайте менше зображення."));}
  memory=data;notify();channel?.postMessage({revision:data.state.revision});
}
function view(data,kind) {
  const state=kind==='overlay'?structuredClone(liveState(data.state)):structuredClone(data.state);
  if(kind==='overlay'&&state.live.slate.after)state.live.slate.after.source=data.assets[state.live.slate.after.source]||'';
  if(kind==='overlay'&&(state.live.slate.background==='image'||state.live.slate.clip))state.live.slate.source=data.assets[state.live.slate.source]||'';
  if(kind==='overlay'&&state.live.logo.asset)state.live.logo.asset=data.assets[state.live.logo.asset]||'';
  if(kind==='overlay')for(const image of state.live.images||[])image.asset=data.assets[image.asset]||'';
  if(kind==='overlay')for(const l of state.live.design||[])if(l.asset)l.asset=data.assets[l.asset]||'';
  return {now:Date.now(),state};
}
function notify(){for(const stream of streams)stream.emit();}
channel?.addEventListener('message',notify);
addEventListener('storage',e=>{if(e.key===storageKey)notify();});
export class DemoEvents extends EventTarget {
  constructor(url){
    super();this.kind=url.includes('/overlay/')?'overlay':'control';streams.add(this);
    this.timer=setInterval(()=>this.dispatchEvent(new MessageEvent('clock',{data:String(Date.now())})),5000);
    queueMicrotask(()=>{this.onopen?.();this.emit();});
  }
  emit(){if(streams.has(this))this.dispatchEvent(new MessageEvent('state',{data:JSON.stringify(view(read(),this.kind))}));}
  close(){streams.delete(this);clearInterval(this.timer);}
}
function library(data){
  return Object.keys(data.assets).reverse().map(asset=>data.names?.[asset]||{asset,name:asset.split('/').pop().split('.')[0],ext:asset.split('.').pop()});
}
function meta(data){return {demo:true,library:library(data),base:base.href,lan:[],overlayUrl:new URL('overlay.html?key=demo&v=762ad31e7458',base).href,audienceUrl:new URL('vote.html?key=demo&v=762ad31e7458',base).href,audiencePublic:false,operatorCode:'',obs:{connected:false,error:''},assetList:Object.keys(data.assets)};}
function pollForAudience(state){
  const p=state.polls.find(p=>p.id===state.activePollId);if(!p)return null;
  return {...p,options:p.options.map(o=>({id:o.id,label:o.label,...(p.reveal?{votes:o.votes}:{})})),total:p.options.reduce((n,o)=>n+o.votes,0)};
}
function uuid(){return crypto.randomUUID();}
async function handle(url,input){
  const route=new URL(url,location.href).pathname,data=read();
  if(route==='/api/proof-image')return data.assets[input.asset]||'';
  if(route==='/api/state')return {...view(data,'control'),meta:meta(data)};
  if(route==='/api/auth'||route==='/api/logout')return {ok:true};
  if(route==='/api/demo/reset') {const next=seed();next.state.revision=data.state.revision+1;write(next);return {ok:true};}
  if(route==='/api/action'){
    if(input?.type==='poll.vote')throw new Error(tr("Скористайтеся сторінкою відповіді"));
    data.state=applyAction(data.state,input);write(data);return view(data,'control');
  }
  if(route==='/api/library'){
    if(!input)return library(data);
    const item=library(data).find(x=>x.asset===input.asset);
    if(!item)throw Error('Missing file');
    data.names??={};
    if(input.action==='rename')data.names[item.asset]={...item,name:input.name.slice(0,160)};
    if(input.action==='delete'){
      const snapshot=structuredClone(data.state);if(!snapshot.live.slate.visible)delete snapshot.live.slate;
      if(JSON.stringify(snapshot).includes(item.asset))throw Error('Файл використовується / File in use');
      delete data.names[item.asset];delete data.assets[item.asset];
    }
    write(data);return library(data);
  }
  if(route==='/api/assets'){
    const match=input?.data?.match(/^data:video\/(mp4|webm);base64,([a-zA-Z0-9+/=]+)$/)||input?.data?.match(/^data:image\/(png|jpeg|webp|gif);base64,([a-zA-Z0-9+/=]+)$/);
    if(!match)throw new Error(tr("Оберіть PNG, JPG, WebP або GIF"));
    if(match[2].length>1400000)throw new Error(tr("У демоверсії зображення має бути до 1 МБ"));
    const asset=`/assets/${uuid()}.${match[1]==='jpeg'?'jpg':match[1]}`;
    data.names??={};data.names[asset]={asset,name:input.name?.replace(/\.[^.]+$/,'')||'Media',ext:asset.split('.').pop(),duration:input.duration||0};
    data.assets[asset]=input.data;write(data);return {asset};
  }
  if(route==='/api/poll')return {poll:pollForAudience(data.state),name:data.state.brand.name};
  if(route==='/api/vote'){
    if(!input||typeof input.voterId!=='string')throw new Error(tr("Неправильна відповідь"));
    const p=data.state.polls.find(p=>p.id===input.pollId);
    if(!p||p.status!=='open'||p.id!==data.state.activePollId)throw new Error(tr("Голосування закрите"));
    const voters=data.ballots[p.id]||[];
    if(voters.includes(input.voterId))throw Object.assign(new Error(tr("Цей браузер уже проголосував")),{status:409});
    data.state=applyAction(data.state,{type:'poll.vote',data:input});data.ballots[p.id]=[...voters,input.voterId];write(data);return {ok:true};
  }
  if(route.startsWith('/api/obs/'))throw new Error(tr("OBS WebSocket доступний у локальній версії застосунку"));
  throw new Error(tr("Ця дія недоступна в демоверсії"));
}
export async function demoRequest(url,data){
  if(data!==undefined&&navigator.locks)return navigator.locks.request(storageKey,()=>handle(url,data));
  return handle(url,data);
}
export async function demoFetch(url,options){
  try{return new Response(JSON.stringify(await demoRequest(url,options?.body?JSON.parse(options.body):undefined)),{status:200,headers:{'Content-Type':'application/json'}});}
  catch(error){return new Response(JSON.stringify({error:error.message}),{status:error.status||400,headers:{'Content-Type':'application/json'}});}
}
if(!localStorage.getItem(storageKey))write(read());
