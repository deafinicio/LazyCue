import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
function mixer(){
  let Processor;
  const reports=[];
  runInNewContext(readFileSync('public/studio-audio.js','utf8'),{
    AudioWorkletProcessor:class{port={postMessage:m=>reports.push([...m])}},
    sampleRate:48000, registerProcessor:(_,cls)=>Processor=cls
  });
  const node=new Processor();
  const block=v=>new Float32Array(128).fill(v);
  return {reports,process:(a,b,r=a)=>{
    const out=[block(0),block(0)];
    node.process([[block(a),block(r)],[block(b)]],[out]);
    return out;
  }};
}
test('low-level stereo is unchanged after one quantum and has no crossfeed',()=>{
  const {process}=mixer();
  process(.125,0,-.25);
  const [l,r]=process(0,0);
  assert.ok(l.every(x=>x===.125)&&r.every(x=>x===-.25));
});
test('linked limiter protects both channels, reports post-gain peaks and recovers',()=>{
  const {process,reports}=mixer();
  process(.2,0);
  for(let i=0;i<50;i++){
    const [l,r]=process(1.5,1.5,0);
    assert.ok(l.every(x=>x<=.79433));
    if(i>0)assert.ok(r.every((x,j)=>Math.abs(x*2-l[j])<1e-6));
  }
  assert.deepEqual(reports[0].slice(0,2),[1.5,1.5]);
  assert.ok(reports[0][2]>.79&&reports[0][3]>.73);
  for(let i=0;i<500;i++)process(.2,0);
  assert.ok(process(.2,0)[0][0]>.199);
});
