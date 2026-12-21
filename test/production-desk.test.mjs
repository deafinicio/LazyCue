import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState,applyAction} from '../lib/state.mjs';
import {Sequence} from '../lib/sequence.mjs';
import {Mixer} from '../lib/mixer.mjs';
import {Switcher} from '../lib/atem.mjs';
const slate={type:'slate.set',label:'Intro',data:{title:'Start',seconds:60,visible:true,countdown:true,buildUp:true,buildStyle:'both',after:{source:'/assets/abc.mp4',duration:8000,audio:true}}};
const button={label:'Go',index:0,color:'#99aaaa',key:'KeyQ',midi:'CC 1 / 25'};
test('Linked slate retains opener, sound, build-up, key and MIDI across revisions and moves',()=>{
 let s=initialState();
 const act=(type,data)=>s=applyAction(s,{type,data});
 act('preset.save',slate);
 const id=s.presets[0].id;
 act('deck.save',{...button,type:'preset',data:{id}});
 act('deck.fire',{index:0});
 assert.deepEqual(s.live.slate.after,slate.data.after);assert.equal(s.live.slate.seconds,60);
 act('preset.save',{...slate,id,data:{...slate.data,seconds:15}});
 assert.equal(s.live.slate.seconds,60);
 act('deck.move',{index:0,to:3});act('deck.fire',{index:3});
 assert.equal(s.live.slate.seconds,15);assert.equal(s.live.slate.buildStyle,'both');
 assert.equal(s.pads[3].key,'KeyQ');assert.equal(s.pads[3].midi,'CC 1 / 25');
 assert.throws(()=>act('preset.delete',{id}));assert.throws(()=>act('desk.save',{inputs:[{name:'Cam',id:1,key:'KeyQ'}],channels:[]}));
 assert.throws(()=>act('deck.move',{index:0,to:3,revision:0}));
});
test('No nested macros, project changes or invalid delays in Multi Action',()=>{
 for(const step of [{type:'multi',data:{steps:[slate]}},{type:'project.delete',data:{}},{type:'delay',data:{ms:-1}}])
  assert.throws(()=>applyAction(initialState(),{type:'deck.save',data:{...button,type:'multi',data:{steps:[step]}}}));
});
test('Server waits for countdown + opener, blocks duplicate cues, cancels delays, stops after a failure',async()=>{
 let s=initialState(),calls=[];
 const runner=new Sequence(()=>s,a=>{calls.push(a.type);if(a.type==='bad')throw Error('stop')});
 const run=(...steps)=>runner.start({label:'Start',data:{steps}});
 const wait={type:'wait.slate',data:{}},cut={type:'atem',data:{action:'cut'}};
 s=applyAction(s,slate,Date.now()-60000-7900);
 const now=Date.now();run(wait,cut);
 assert.throws(()=>run(cut));await runner.finished;assert.ok(Date.now()-now>=80);assert.deepEqual(calls,['atem']);
 run({type:'delay',data:{ms:500}},cut);runner.cancel();await runner.finished;assert.equal(calls.length,1);
 run({type:'bad'},cut);await runner.finished;assert.deepEqual(calls,['atem','bad']);assert.ok(runner.status.error);
});
test('USB guard prevents writes to linked or wrong sends and preserves anchor, no device identifier in status',async()=>{
 const m=new Mixer(),writes=[];
 const cell={mix:4,path:[1,2],link:true,anchor:.7,level:.25};
 const d=m.device={ready:true,stripCount:1,stripSource:()=> 'combo1',stripCells:()=>[cell],propString:()=>'.25|.7',
  capabilities:{model:'pro2',firmware:'1.7.7',serialNumber:'private'},strips:()=>[{index:0,source:'combo1',name:'Mic'}],
  queueOperation:op=>op(()=>{}),write:(...args)=>writes.push(args)};
 const f={action:'level',input:0,mix:4,value:.5};
 m.status='ready';await assert.rejects(m.run(f));m.locked=false;
 await assert.rejects(m.run(f));cell.link=false;await assert.rejects(m.run({...f,mix:1}));assert.equal(writes.length,0);
 await m.run(f);assert.equal(writes.length,1);assert.equal(writes[0][1],'mixLevelWithAnchor');assert.match(JSON.stringify(writes[0][2]),/0.500000\|0.700000/);
 assert.equal(m.read().strips[0].writable,true);assert.ok(!JSON.stringify(m.read()).includes('private'));
 d.ready=false;await assert.rejects(m.run(f));
});
test('RODE MIDI CC and ATEM M/E 1 use correct channels and settings',async()=>{
 const m=new Mixer(),calls=[];
 m.midi={sendMessage:v=>calls.push(v)};m.status='ready';m.locked=false;
 await m.run({action:'mute',input:1,value:true});await m.run({action:'pad',input:7});await m.run({action:'cue',input:3,value:false});
 assert.deepEqual(calls,[[177,27,1],[183,35,1],[179,24,0]]);
 const a=new Switcher();a.status='ready';a.device={state:{video:{mixEffects:[{transitionSettings:{mix:{rate:20}}}]}},setMixTransitionSettings:x=>calls.push(x),setTransitionStyle:x=>calls.push(x)};
 await a.run({action:'transition',style:0,rate:12});assert.deepEqual(calls.slice(-2),[{rate:12},{nextStyle:0}]);
});

test('Project copies remap poll buttons, presets and steps without mutating originals',()=>{
  let s=initialState();
  const act=(type,data)=>s=applyAction(s,{type,data});
  act('poll.create',{question:'Ready?',options:['Yes','No']});
  const original=s.activePollId;
  const pick={type:'poll.select',label:'Ready',data:{id:original}};
  act('preset.save',pick);
  act('deck.save',{...button,...pick});
  act('deck.save',{...button,index:1,key:'',midi:'',type:'multi',data:{steps:[pick]}});
  act('project.copy',{name:'Second show'});
  assert.notEqual(s.activePollId,original);
  assert.equal(s.archive.main.pads[0].data.id,original);
  assert.equal(s.pads[0].data.id,s.activePollId);
  assert.equal(s.presets[0].data.id,s.activePollId);
  assert.equal(s.pads[1].data.steps[0].data.id,s.activePollId);
  act('deck.fire',{index:0});
});
