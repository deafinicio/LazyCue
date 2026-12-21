import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { createOverlayServer } from '../server.mjs';

async function fixture(t) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'overlay-test-'));
  const app=createOverlayServer({dataDir:dir,port:0,host:'127.0.0.1'}), address=await app.start();
  const base=`http://127.0.0.1:${address.port}`;
  t.after(async()=>{await app.close();fs.rmSync(dir,{recursive:true,force:true});});
  const login=await fetch(base+'/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:app.secrets.control})});
  const cookie=login.headers.get('set-cookie').split(';')[0];
  const req=(url,data,auth=true,headers={})=>fetch(base+url,{method:data===undefined?'GET':'POST',headers:{...(auth?{cookie}:{}),...(data===undefined?{}:{'Content-Type':'application/json'}),...headers},body:data===undefined?undefined:JSON.stringify(data)});
  const act=async(type,data={})=>{const r=await req('/api/action',{type,data});assert.equal(r.status,200);return (await r.json()).state;};
  return {app,base,req,act,cookie,dir};
}
test('Control requires authentication, rejects other origins and unicode login safely',async t=>{
  const {req}=await fixture(t);
  assert.equal((await req('/api/state',undefined,false)).status,401);
  assert.equal((await req('/api/action',{type:'live.clear'},true,{Origin:'https://unrelated.test'})).status,403);
  assert.equal((await req('/api/auth',{token:'ї'.repeat(32)},false)).status,401);
  assert.equal((await req('/api/action',{type:'poll.vote',data:{}})).status,400);
});
test('SSE overlay gets only live state and updates without polling',async t=>{
  const {app,base,act}=await fixture(t);
  assert.equal((await fetch(base+'/api/overlay/events?key=bad')).status,401);
  const controller=new AbortController(); t.after(()=>controller.abort());
  const response=await fetch(base+`/api/overlay/events?key=${app.secrets.overlay}`,{signal:controller.signal});
  const reader=response.body.getReader(),decoder=new TextDecoder();
  const first=decoder.decode((await reader.read()).value);
  assert.match(first,/event: state/);
  assert.doesNotMatch(first,/operatorCode|queue|secrets/);
  await act('title.take',{name:'Живий тест',role:'Синхронізація'});
  const update=decoder.decode((await reader.read()).value);
  assert.match(update,/Живий тест/);
  await reader.cancel();
});
test('Audience sees no drafts, cannot see results before reveal, duplicate votes rejected',async t=>{
  const {app,req,act}=await fixture(t), key=app.secrets.audience;
  await act('question.save',{text:'Приватна чернетка'});
  const s=await act('poll.create',{question:'Що далі?',options:['Теорія','Практика']});
  const p=s.polls[0],voterId=randomUUID();
  await act('poll.open');
  let r=await req(`/api/vote?key=${key}`,{pollId:p.id,optionId:p.options[0].id,voterId},false);
  assert.equal(r.status,200);
  r=await req(`/api/vote?key=${key}`,{pollId:p.id,optionId:p.options[1].id,voterId},false);
  assert.equal(r.status,409);
  let data=await (await req(`/api/poll?key=${key}`,undefined,false)).json();
  assert.equal(data.poll.total,1);assert.equal(data.poll.options[0].votes,undefined);assert.equal(data.state,undefined);
  await act('poll.reveal',{reveal:true});
  data=await (await req(`/api/poll?key=${key}`,undefined,false)).json();assert.equal(data.poll.options[0].votes,1);
  await act('poll.close');
  assert.equal((await req(`/api/vote?key=${key}`,{pollId:p.id,optionId:p.options[0].id,voterId:randomUUID()},false)).status,400);
});
test('Uploads reject active content; valid PNG is served with safe type',async t=>{
  const {req}=await fixture(t);
  assert.equal((await req('/api/assets',{data:'data:image/svg+xml;base64,PHN2Zz4='})).status,400);
  assert.equal((await req('/api/assets',{data:'data:image/png;base64,PHN2Zz4='})).status,400);
  const r=await req('/api/assets',{data:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXioAAAAASUVORK5CYII='});
  assert.equal(r.status,200);const {asset}=await r.json();
  const image=await req(asset,undefined,false);assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/png');
});
test('Restart keeps queue and secrets but hides live graphics and closes poll',async t=>{
  const {app,dir,act}=await fixture(t);
  await act('question.save',{text:'Зберегти чергу'});await act('title.take',{name:'Титр'});
  await act('poll.create',{question:'Голос?',options:['Так','Ні']});await act('poll.open');
  const next=createOverlayServer({dataDir:dir,port:0,host:'127.0.0.1'});await next.start();
  t.after(()=>next.close());assert.equal(next.getState().live.title,null);assert.equal(next.getState().queue.length,1);assert.equal(next.getState().polls[0].status,'closed');assert.equal(next.secrets.control,app.secrets.control);
});

test('Passwordless access is opt-in and does not disclose the operator code',async t=>{
 const {req}=await fixture(t);
 assert.equal((await req('/api/auth',{local:true},false)).status,401);
 const dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'easy-'));
 const app=createOverlayServer({easy:true,dataDir,port:0,host:'127.0.0.1'});
 const base='http://127.0.0.1:'+(await app.start()).port;
 t.after(async()=>{await app.close();fs.rmSync(dataDir,{recursive:true,force:true})});
 const login=await fetch(base+'/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"local":true}'});
 const cookie=login.headers.get('set-cookie').split(';')[0];
 const data=await (await fetch(base+'/api/state',{headers:{cookie}})).json();
 assert.equal(data.meta.operatorCode,'—');
});

const button = (type, data, index=0) => ({
  type, data, index, label:'Test', key:'', midi:'', color:'#a9ef69'
});

test('Stale remote presses are rejected after reordering, but unrelated events keep the deck valid',async t=>{
  const {req,act,app}=await fixture(t);
  const {deckVersion}=await act('deck.save',button('title.take',{name:'Old title'}));
  await act('question.save',{text:'Unrelated'});
  await act('deck.fire',{index:0,deckVersion});
  await act('deck.save',button('title.take',{name:'New title'}));
  const stale=await req('/api/action',{type:'deck.fire',data:{index:0,deckVersion}});
  assert.equal(stale.status,400);
  assert.equal(app.getState().live.title.name,'Old title');
});

test('Offline hardware or missing media in a later step cannot leave a partial live show',async t=>{
  const {req,act,app}=await fixture(t);
  const first={type:'title.take',data:{name:'Not yet'}};
  for(const last of [
    {type:'atem',data:{action:'cut'}},
    {type:'obs.audio',data:{action:'restart',inputName:'Music'}},
    {type:'rode',data:{action:'cue',input:0,value:true}},
    {type:'clip.take',data:{source:'/assets/abc.mp4',duration:3000}}
  ]){
    await act('deck.save',button('multi',{steps:[first,last]}));
    const res=await req('/api/action',{type:'deck.fire',data:{index:0}});
    assert.equal(res.status,400);
    assert.match((await res.json()).error,/step 2/);
    assert.equal(app.getState().live.title,null);
  }
});

test('Failed project load does not stop a show, a linked clear button does',async t=>{
  const {req,act}=await fixture(t);
  const selected=await act('preset.save',{type:'live.clear',label:'Clear',data:{}});
  await act('deck.save',button('preset',{id:selected.presets[0].id},1));
  await act('deck.save',button('multi',{steps:[{type:'delay',data:{ms:2000}}]}));
  await act('deck.fire',{index:0});
  const status=async()=> (await (await req('/api/desk')).json()).sequence;
  assert.equal((await req('/api/action',{type:'project.load',data:{id:'missing'}})).status,400);
  assert.equal((await status()).running,true);
  await act('deck.fire',{index:1});
  assert.equal((await status()).timeline[0].status,'cancelled');
});

test('Logout ends the existing operator stream and keeps the independent overlay alive',async t=>{
  const {app,req}=await fixture(t);
  const events=await req('/api/events');
  const reader=events.body.getReader();
  await reader.read();
  const overlay=await req('/api/overlay/events?key='+app.secrets.overlay,undefined,false);
  const output=overlay.body.getReader();
  await output.read();
  await req('/api/logout',{});
  assert.ok((await reader.read()).done);
  assert.equal((await req('/api/state')).status,401);
  assert.equal(app.getState().live.title,null);
  const login=await req('/api/auth',{token:app.secrets.control},false);
  const cookie=login.headers.get('set-cookie').split(';')[0];
  await req('/api/action',{type:'title.take',data:{name:'Next'}},false,{cookie});
  assert.match(new TextDecoder().decode((await output.read()).value),/Next/);
  await output.cancel();
});

test('Expiry survives a failed disk write and still broadcasts the hidden state',{timeout:5000},async t=>{
  const {req,act,dir}=await fixture(t);
  const events=await req('/api/events');
  const reader=events.body.getReader();
  await reader.read();
  await act('timer.take',{seconds:1,label:'Time',autoHide:true});
  await reader.read();
  fs.mkdirSync(path.join(dir,'state.json.tmp'));
  const next=new TextDecoder().decode((await reader.read()).value);
  assert.match(next,/"timer":\{"visible":false/);
  assert.match(fs.readFileSync(path.join(dir,'diagnostics.log'),'utf8'),/expiry/);
  assert.ok((await req('/api/health')).ok);
  await reader.cancel();
});

test('Damaged library and voting metadata keep the studio available without resetting ballots',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lazycue-recovery-'));
  fs.mkdirSync(path.join(dir,'assets'));
  fs.writeFileSync(path.join(dir,'assets','abc.png'),'sample');
  for(const name of ['library.json','ballots.json'])fs.writeFileSync(path.join(dir,name),'{');
  const app=createOverlayServer({dataDir:dir,host:'127.0.0.1',port:0});
  t.after(async()=>{await app.close();fs.rmSync(dir,{recursive:true,force:true})});
  const url='http://127.0.0.1:'+(await app.start()).port;
  const headers={'Content-Type':'application/json'};
  const post=(route,data)=>fetch(url+route,{method:'POST',headers,body:JSON.stringify(data)});
  const login=await post('/api/auth',{token:app.secrets.control});
  headers.cookie=login.headers.get('set-cookie').split(';')[0];
  const state=await (await fetch(url+'/api/state',{headers})).json();
  assert.equal(state.meta.library[0].asset,'/assets/abc.png');
  assert.equal((await post('/api/action',{type:'poll.create',data:{question:'?',options:['A','B']}})).status,200);
  assert.equal((await post('/api/action',{type:'poll.open'})).status,400);
  assert.equal((await post('/api/action',{type:'title.take',data:{name:'Live'}})).status,200);
  assert.equal(fs.readFileSync(path.join(dir,'ballots.json'),'utf8'),'{');
});
