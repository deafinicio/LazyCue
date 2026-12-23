import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {assess,even} from '../studio2/statistics.mjs';
import {videoArgs,liveRate} from '../studio2/encoders.mjs';
import {profile} from '../studio2/profiles.mjs';

const box={require:()=>({ipcRenderer:{on(){}}})};
vm.runInNewContext(fs.readFileSync(new URL('../studio2/program.cjs',import.meta.url),'utf8')
  .split('function compositor(ipc){')[0].replace(/^.*require\(.*$/gm,''),box);
function run(source,target,{seconds=120,claimed=source,noise=0}={}){
  const pick=box.cadence(claimed,target),kept=[];
  for(let i=0;i<source*seconds;i++){
    const time=i*1000/source+noise*Math.sin(i*2.4);
    if(pick(time))kept.push(i);
  }
  return {fps:kept.length/seconds,steps:new Set(kept.slice(1).map((n,i)=>n-kept[i]))};
}
test('whole-number ratios keep exactly every Nth camera frame',()=>{
  for(const [source,target] of [[60,30],[60000/1001,30000/1001],[60000/1001,30],[60,30000/1001],[50,25]])
    for(const noise of [0,3])
      assert.deepEqual([...run(source,target,{noise}).steps],[2],source+' to '+target);
  // Drivers often report 60 for a 59.94 signal.
  assert.deepEqual([...run(60000/1001,30000/1001,{claimed:60}).steps],[2]);
});
test('uneven ratios keep the requested average and recover after a stall',()=>{
  const r=run(50,30);
  assert.ok(Math.abs(r.fps-30)<0.1);
  assert.ok(Math.max(...r.steps)<=2);
  const pick=box.cadence(60,30);
  for(let i=0;i<60;i++)pick(i*1000/60);
  assert.equal(pick(5000),true);
  assert.equal(pick(5000+1000/60),false);
  assert.equal(pick(100),true); // restarted clock
});
test('verdict names the first stage that loses frames',()=>{
  const row=(input,render,limit,unique)=>({profile:'p',renderFps:render,inputs:[{kind:'video',observedFps:input}],
    clients:limit?[{id:1,limit,unique}]:[]});
  const judge=(fps,...args)=>assess(Array.from({length:10},()=>row(...args)),fps);
  assert.deepEqual(judge(60000/1001,59.9,59.9,30,30),{state:'ok',fps:30,goal:30});
  assert.equal(judge(30000/1001,59.9,30,29.97,28.4).reason,'camera');
  assert.equal(judge(30000/1001,59.9,24,29.97,24).reason,'render');
  assert.equal(judge(30,50,30,30,30).reason,'rate');
  assert.equal(judge(50,50,50,30,30).reason,'client-rate');
  assert.equal(judge(60,60,60).reason,'client');
  assert.equal(assess([row(60,60,30,30)],60).reason,'measure');
  assert.equal(assess([{profile:'p',inputs:[]}],60).state,'idle');
  assert.ok(even(59.8,29.97)&&!even(50,30)&&!even(0,30));
});
test('LIVE bitrate follows the profile and accepts only listed overrides',()=>{
  assert.equal(liveRate(profile('1080p60')),9000);
  assert.equal(liveRate({...profile('1080p60'),liveRate:6000}),6000);
  assert.equal(liveRate({...profile('1080p60'),liveRate:'9;rm'}),9000);
  const args=videoArgs('libx264',profile('1080p30'));
  assert.equal(args[args.indexOf('-b:v')+1],'6000k');
});
