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
