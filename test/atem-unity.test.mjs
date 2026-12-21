import test from 'node:test';
import assert from 'node:assert/strict';
import {Switcher} from '../lib/atem.mjs';

function fixture(){
  const a=new Switcher(),calls=[];
  const me={programInput:2,previewInput:1,transitionPosition:{handlePosition:2500},
    transitionSettings:{mix:{rate:10},DVE:{rate:25},dip:{rate:12},wipe:{rate:15}},
    upstreamKeyers:[{onAir:false}],fadeToBlack:{isFullyBlack:false}};
  const state={video:{mixEffects:[me],downstreamKeyers:[{onAir:true}]},
    info:{productIdentifier:'ATEM Mini Pro ISO',capabilities:{DVEs:1,mediaPlayers:1},mediaPool:{stillCount:20},macroPool:{macroCount:10}},
    recording:{status:{state:0,error:2}},streaming:{status:{state:4,error:0},service:{key:'private'}},
    macro:{macroProperties:[{name:'Intro',isUsed:true},{name:'Bad',isUsed:true,hasUnsupportedOps:true}]},
    inputs:{1:{inputId:1,meAvailability:1},2:{inputId:2,meAvailability:1}},
    fairlight:{inputs:{1:{sources:{'-1':{properties:{mixOption:2,supportedMixOptions:[1,2,4]}}}}}}};
  a.status='ready';
  a.device={state,listVisibleInputs:mode=>mode==='program'?[2,1]:[1]};
  for(const name of ['setTransitionPosition','startRecording','stopStreaming','setDVETransitionSettings',
    'setTransitionStyle','macroRun','setFairlightAudioMixerSourceProps','setUpstreamKeyerType',
    'setUpstreamKeyerFillSource','setUpstreamKeyerDVESettings','setUpstreamKeyerOnAir','changePreviewInput'])
    a.device[name]=(...args)=>calls.push([name,...args]);
  return {a,state,me,calls};
}
test('ATEM reports tally, follows the switcher and sends M/E 1 commands without exposing stream secrets',async()=>{
  const {a,me,calls}=fixture();
  assert.deepEqual(a.read().tally.program,[2,1]);assert.equal(a.read().program,2);
  me.programInput=1;assert.equal(a.read().program,1);
  assert.doesNotMatch(JSON.stringify(a.read()),/private/);
  assert.deepEqual(a.read().styles,[0,1,2,3]);
  await a.run({action:'preview',input:2});await a.run({action:'tbar',value:7400});
  await a.run({action:'transition',style:3,rate:40});await a.run({action:'macro',value:0});
  await a.run({action:'audio',input:1,source:'-1',value:4});
  await a.run({action:'recording',value:true});await a.run({action:'streaming',value:false});
  assert.deepEqual(calls,[['changePreviewInput',2,0],['setTransitionPosition',7400,0],
    ['setDVETransitionSettings',{rate:40},0],['setTransitionStyle',{nextStyle:3},0],
    ['macroRun',0],['setFairlightAudioMixerSourceProps',1,'-1',{mixOption:4}],['startRecording'],['stopStreaming']]);
  await a.run({action:'pip',input:2,corner:3});
  assert.equal(calls.at(-1)[0],'setUpstreamKeyerOnAir');
});
test('ATEM refuses unsupported styles, sources, slots, record without disk and invalid T-Bar',async()=>{
  const {a,state,calls}=fixture();
  state.info.capabilities.DVEs=0;state.recording.status.error=0;
  delete state.streaming;
  assert.deepEqual(a.read().styles,[0,1,2]);
  for(const data of [{action:'pip',input:1,corner:2},{action:'transition',style:3,rate:2},
    {action:'recording',value:true},{action:'streaming',value:true},{action:'macro',value:1},
    {action:'still',value:20},{action:'tbar',value:10001},{action:'audio',input:1,source:'0',value:4}])
    await assert.rejects(a.run(data));
  assert.equal(calls.length,0);
});

test('Stop between PiP subcommands prevents key activation',async()=>{
  const {a,calls}=fixture();
  const stop=new AbortController();
  a.device.setUpstreamKeyerFillSource=()=>stop.abort();
  await assert.rejects(a.run({action:'pip',input:1,corner:1},stop.signal),{name:'AbortError'});
  assert.deepEqual(calls.map(call=>call[0]),['setUpstreamKeyerType']);
});
