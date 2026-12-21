import test from 'node:test';
import assert from 'node:assert/strict';
import {Sequence} from '../lib/sequence.mjs';
import {playAudio} from '../lib/obs-audio.mjs';
import {cuePlan} from '../public/formats.js';
import {initialState,applyAction,InputError} from '../lib/state.mjs';

const wait={type:'wait.slate',data:{}},cut={type:'atem',data:{action:'cut'}};
test('Timeline counts overlapping fades and a linked opener only once',()=>{
  const steps=[
    {type:'slate.set',data:{visible:true,countdown:true,seconds:30,after:{duration:8000}}},
    {type:'rode',data:{action:'level',ms:2000}},wait,cut,
    {type:'delay',data:{ms:500}}
  ];
  const plan=cuePlan(steps);
  assert.equal(plan.estimateMs,38500);
  assert.deepEqual(plan.timeline.map(row=>row.offset),[0,0,2000,38000,38000]);
  assert.equal(cuePlan([wait,cut]).estimateMs,null);
});
test('Sequence reports a failed device step and skips later cues',async()=>{
  const state=initialState();
  const seq=new Sequence(()=>state,async()=>{throw new InputError('offline')});
  seq.start({label:'Show',data:{steps:[cut,cut]}});
  await seq.finished;
  assert.equal(seq.status.timeline[0].error,'offline');
  assert.deepEqual(seq.status.timeline.map(x=>x.status),['failed','skipped']);
});
test('OBS music commands only target the named input, fade respects cancellation',async()=>{
  const calls=[],obs={request:async(method,d)=>{calls.push([method,d]);return {inputVolumeMul:1}}};
  const data={inputName:'Music',action:'restart'};
  await playAudio(obs,data);
  await playAudio(obs,{...data,action:'level',value:.4,ms:0});
  assert.equal(calls[0][1].mediaAction,'OBS_WEBSOCKET_MEDIA_INPUT_ACTION_RESTART');
  assert.deepEqual(calls[2],['SetInputVolume',{inputName:'Music',inputVolumeMul:.4}]);
  const c=new AbortController();
  const fade=playAudio(obs,{...data,action:'level',value:0,ms:500},c.signal);
  c.abort();await assert.rejects(fade,{name:'AbortError'});
  assert.equal(calls.length,4);
  assert.throws(()=>applyAction(initialState(),{type:'deck.save',data:{type:'obs.audio',index:0,data:{...data,action:'SetCurrentProgramScene'}}}));
});

test('A new level on the same OBS input supersedes a pending fade without touching other inputs',async()=>{
  const changes=[];
  const obs={request:async(type,data)=>{
    if(type==='GetInputVolume')return {inputVolumeMul:1};
    changes.push([data.inputName,data.inputVolumeMul]);
  }};
  const level=(inputName,value,ms)=>playAudio(obs,{action:'level',inputName,value,ms});
  const old=level('Music',0,1000);
  const interrupted=assert.rejects(old,/overridden/);
  await Promise.all([level('Speech',.8,0),level('Music',.55,0),interrupted]);
  assert.deepEqual(changes,[['Speech',.8],['Music',.55]]);
});
