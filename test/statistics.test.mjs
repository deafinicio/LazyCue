import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ClientSamples,distribution} from '../studio2/statistics.mjs';
import {profile} from '../studio2/profiles.mjs';
import {VideoOutput} from '../studio2/output.mjs';
import {EventEmitter} from 'node:events';
import {CameraSession} from '../studio2/mf/session.mjs';

test('serial rate is per reader, independent of repeat and black counters',()=>{
  const c=new ClientSamples();
  const row=(id,reads,repeats)=>[id,1280,720,333667,333667,reads,repeats,0,2,30000,2000,7000,12];
  c.update([row(1,10,1),row(2,20,4)],0);
  c.update([row(1,40,6),row(2,50,4)],1000);
  const [a,b]=c.stats(1000);
  assert.equal(a.fps,30);assert.equal(a.unique,25);assert.equal(b.unique,30);
  assert.equal(a.requested,29.97);assert.equal(a.age.p95,3);assert.equal(a.black,2);
  c.update([],1500);assert.deepEqual(c.stats(2000),[]);
  assert.deepEqual(distribution([2,4,1,8,3]),{n:5,p50:3,p95:8,max:8});
});
test('NTSC profiles carry exact rate codes across the native boundary',t=>{
  let started;
  const out=new VideoOutput('',()=>{},null,()=> (op,num,h)=>{if(op===1){started=[num,h];return true}});
  t.after(()=>out.close());
  for(const num of [30000,60000]){
    const p=profile(num===30000?'1080p29.97':'1080p59.94');
    assert.equal(p.rate,num+'/1001');
    out.configure(p);out.camera(true);assert.deepEqual(started,[num,1080]);out.camera(false);
  }
});
test('a slow or unavailable MF helper never stops DirectShow',()=>{
  const events=[];
  const proc=Object.assign(new EventEmitter(),{stdin:new EventEmitter(),stdout:new EventEmitter(),stderr:new EventEmitter(),exitCode:null});
  proc.stdin.end=()=>{};
  const session=new CameraSession('test',v=>events.push(v),()=>proc);
  session.start();proc.stdout.emit('data','ready');
  proc.exitCode=9;proc.emit('exit',9);
  assert.equal(events.length,2);
  assert.equal(events[0].mf,true);
  assert.match(events[1].error,/DirectShow active/);
  assert.ok(events.every(x=>x.camera));
});
test('negative audio offset delays only recorded video, including a static first frame',t=>{
  const out=new VideoOutput('',()=>{});
  t.after(()=>out.close());
  const pixels=Buffer.alloc(out.byteLength);
  out.recording=true;out.videoDelay=100;
  out.paint({getSize:()=>out.profile,toBitmap:()=>pixels});
  const recorded=[];
  const start=performance.now();
  for(const offset of [0,33,67,101]){
    out.record=frame=>recorded.push(frame);
    out.tick(start+offset);
  }
  assert.deepEqual(recorded,[null,null,null,pixels]);
  assert.equal(out.delayFrames.length,0);
});
