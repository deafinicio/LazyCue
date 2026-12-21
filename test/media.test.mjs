import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {initialState,applyAction} from '../lib/state.mjs';
import {mediaLibrary} from '../lib/library.mjs';
import {expireLayers} from '../public/formats.js';

const clip={source:'/assets/abc.mp4',duration:7500,audio:true};
const countdown={type:'slate.set',data:{visible:true,title:'A',countdown:true,seconds:1,after:clip}};
test('Clip starts once on the deadline and does not disturb lower thirds',()=>{
 const s=applyAction(initialState(),countdown,1000);
 s.live.title={name:'Speaker'};
 assert.equal(expireLayers(s.live,1999),false);
 assert.equal(expireLayers(s.live,2001),true);
 const slate=s.live.slate;
 assert.equal(slate.audio,true);assert.equal(slate.endsAt,9500);
 assert.equal(slate.source,clip.source);assert.equal(slate.loop,false);
 assert.equal(expireLayers(s.live,9499),false);
 assert.equal(expireLayers(s.live,9500),true);
 assert.equal(slate.visible,false);assert.equal(s.live.title.name,'Speaker');
});
test('Clearing the countdown cancels the clip and invalid media cannot be armed',()=>{
 const s=applyAction(initialState(),countdown,1000);
 for(const type of ['live.clear','slate.hide']){
   const next=applyAction(s,{type},1200);
   assert.equal(expireLayers(next.live,2500),false);
   assert.equal(next.live.slate.visible,false);
 }
 for(const source of ['https://example.org/intro.mp4','/assets/../a.mp4','/assets/a.gif']){
   assert.throws(()=>applyAction(s,{type:'clip.take',data:{...clip,source}}));
 }
});
test('Catalog imports legacy files, remembers names, and protects saved projects',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'catalog-'));
 try{
   fs.mkdirSync(path.join(dir,'assets'));fs.writeFileSync(path.join(dir,'assets','abc.mp4'),'test');
   const cat=()=>mediaLibrary(dir,()=>{});
   const asset=clip.source;
   assert.equal(cat().list()[0].asset,asset);
   cat().edit({asset,action:'rename',name:'Привіт'},initialState());
   assert.equal(cat().list()[0].name,'Привіт');
   const saved=applyAction(initialState(),countdown,1000);
   const state=initialState();state.archive={old:saved};
   assert.throws(()=>cat().edit({asset,action:'delete'},state));
   assert.throws(()=>cat().edit({asset:'/assets/../library.json',action:'delete'},state));
   assert.deepEqual(cat().edit({asset,action:'delete'},initialState()),[]);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
