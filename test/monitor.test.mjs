import test from 'node:test';
import assert from 'node:assert/strict';
import {ProgramMonitor,snapshots} from '../studio2/monitor.mjs';

function probe(){
  const packets=[],copies=[];
  let t=0;
  const monitor=new ProgramMonitor(packet=>packets.push(packet),()=>t);
  const image=(id,w=1920)=>({
    getSize:()=>({width:w,height:w*9/16}),
    resize:({width})=>image(id,width),
    toBitmap(){copies.push(id);return Buffer.alloc(w*w*9/4,id)}
  });
  return {monitor,packets,copies,paint(id){t+=16;monitor.paint(image(id))}};
}
test('Program sends immediately, with one outstanding frame and no backlog',()=>{
  const {monitor,packets,copies,paint}=probe();
  paint(1);
  assert.deepEqual(copies,[]);
  monitor.subscribe(625);
  assert.deepEqual([packets[0].width,packets[0].height],[640,360]);
  for(let i=2;i<=10;i++)paint(i);
  monitor.ack(999,true);
  assert.deepEqual(copies,[1]);
  monitor.ack(1,true);
  assert.deepEqual(copies,[1,10]);
  monitor.ack(2,true);
  const stats=monitor.stats();
  assert.equal(stats.skipped,8);
  assert.equal(stats.max,144);
  assert.equal(stats.ms,72);
  assert.equal(stats.fps,12.5);
});
test('Program does not thin 60 fps paints or continue bitmap work while hidden',()=>{
  const {monitor,packets,copies,paint}=probe();
  monitor.subscribe(320);
  for(let i=1;i<=60;i++){paint(i);monitor.ack(i,true)}
  assert.equal(packets.length,60);
  monitor.subscribe(0);
  paint(61);paint(62);
  assert.equal(copies.length,60);
  monitor.subscribe(5000);
  assert.equal(packets.at(-1).width,1280);
  assert.equal(copies.at(-1),62);
  monitor.ack(61,false);
  paint(63);
  assert.equal(copies.at(-1),63);
});
test('LAN snapshots are created only on demand, reused and refreshed independently',async()=>{
  let requests=0,encodes=0,t=0;
  const jpg=snapshots({image:{resize:()=>({toJPEG:()=>++encodes})}},()=>requests++,()=>t);
  assert.equal(requests+encodes,0);
  const one=jpg.get('preview'),two=jpg.get('preview');
  assert.equal(requests,1);
  jpg.finish('draft');
  assert.deepEqual(await Promise.all([one,two]),['draft','draft']);
  assert.equal(await jpg.get('program'),1);
  assert.equal(await jpg.get('program'),1);
  t=150;
  assert.equal(await jpg.get('program'),2);
  const three=jpg.get('preview');
  jpg.finish('new');
  assert.equal(await three,'new');
});
