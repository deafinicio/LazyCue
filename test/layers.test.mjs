import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAction,initialState,liveState } from '../lib/state.mjs';
import { expireLayers,presetBox } from '../public/formats.js';

test('Timers and slates expire independently, with a persistent ticker',()=>{
  let s=initialState();
  const act=(type,data,now=0)=>s=applyAction(s,{type,data},now);
  act('ticker.save',{text:'Live',speed:70,name:'Intro'});
  const id=s.tickers[0].id;
  act('ticker.take',{id});
  act('ticker.delete',{id});
  act('timer.take',{seconds:5,autoHide:true});
  act('timer.pause',{},1000);
  act('slate.set',{title:'Test',visible:true,countdown:true,autoHide:true,seconds:2,buildUp:true,buildStyle:'both'});
  assert.equal(expireLayers(s.live,1999),false);
  assert.equal(expireLayers(s.live,2000),true);
  assert.equal(s.live.timer.visible,true);
  assert.equal(s.live.slate.visible,false);
  act('timer.start',{},2200);
  assert.equal(expireLayers(s.live,6199),false);
  assert.equal(expireLayers(s.live,6200),true);
  assert.equal(s.live.timer.visible,false);
  act('timer.take',{seconds:5});
  act('timer.visible',{visible:false});
  assert.equal(s.live.ticker.text,'Live');
  assert.equal(s.live.ticker.visible,true);
  assert.equal(liveState(s).tickers,undefined);
});
test('Image layers have separate IDs, validated transforms, and survive scene save',()=>{
  let s=initialState();
  const img={...presetBox('left'),asset:'/assets/aa.png'};
  const act=(type,data)=>s=applyAction(s,{type,data});
  act('image.take',img);
  act('image.take',{...img,x:72});
  const id=s.live.images[0].id;
  act('image.take',{...img,id,angle:92});
  assert.equal(s.live.images.length,2);
  for(const invalid of [{width:0},{angle:500},{x:NaN},{asset:'https://example.org'}])
    assert.throws(()=>act('image.take',{...img,...invalid}));
  act('scene.save',{name:'Layout'});
  act('image.hide',{id});
  assert.equal(s.live.images[0].x,72);
  act('scene.take',{id:s.scenes[0].id});
  assert.equal(s.live.images[0].angle,92);
  act('live.clear',{});
  assert.deepEqual(s.live.images,[]);
});
