import test from 'node:test';
import assert from 'node:assert/strict';
import {Mixer} from '../lib/mixer.mjs';
function setup(){
  const m=new Mixer(),writes=[];
  const cell={path:[0],mix:7,level:.2,anchor:.75,mute:false,link:false};
  const strips=[{index:0,faderId:'f1',source:'combo1',faderLevel:.75},{index:1,faderId:'f2',source:'usb1'}];
  m.mix=7;m.status='ready';m.locked=false;
  m.device={ready:true,stripCount:2,capabilities:{model:'pro2',firmware:'1.7.7',
    sources:['combo1','combo12','usb1','music'],supportsFader:()=>true},
    channelPath:i=>[i],propBool:(_,k)=>k==='mixLink'?cell.link:cell.mute,
    prop:()=>({}),propString:()=>'.2|.75',stripSource:i=>strips[i]?.source,strips:()=>strips,
    stripCells:()=>[cell],queueOperation:op=>op(()=>{}),write:(path,k,v)=>writes.push([k,v])};
  return {m,writes,cell};
}
const channel={input:0,source:'combo1',value:.35,mute:true};
test('USB preset preflights all sources, only writes Custom mute and anchored level',async()=>{
  const {m,writes,cell}=setup(),data={action:'restore',mix:7,channels:[channel]};
  assert.equal(m.read().strips[0].fader,.75);
  assert.equal(m.read().strips[0].level,.2);
  await assert.rejects(m.run({...data,channels:[channel,{...channel,input:1}]}));
  assert.equal(writes.length,0);
  await m.run(data);
  assert.deepEqual(writes.map(x=>x[0]),['mixMute','mixLevelWithAnchor']);
  assert.equal(writes[1][1].value,'0.350000|0.750000');
  cell.link=true;
  await assert.rejects(m.run(data));
  await assert.rejects(m.run({...channel,action:'sendMute',value:true,mix:7}));
});
test('Routing changes require explicit matching source, exposed unused target, then relock',async()=>{
  const {m,writes}=setup();
  const action={action:'assign',input:0,source:'combo1',value:'music'};
  assert.deepEqual(m.read().assignments[0].available.map(x=>x.id),['music']);
  await assert.rejects(m.run({...action,value:'combo12'}));
  await assert.rejects(m.run({...action,source:'usb1'}));
  await m.run(action);
  assert.equal(writes[0][0],'channelInputSource');assert.equal(m.locked,true);
  m.locked=false;
  await m.run({action:'link',input:0,source:'combo1',mix:7,value:true});
  assert.equal(writes[1][0],'mixLinkRequest');assert.equal(m.locked,true);
});
