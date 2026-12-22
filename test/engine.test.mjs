import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mkdtempSync,rmSync,readdirSync} from 'node:fs';
import {probe,videoArgs,hardware} from '../studio2/encoders.mjs';
import {Recording} from '../studio2/record.mjs';
import {VideoOutput} from '../studio2/output.mjs';

test('probe tries real 1080p frames using the same codec arguments as LIVE',async()=>{
  for(const wanted of hardware){
    const attempts=[];
    const codec=await probe('auto',async(_,args)=>{
      const id=args[args.indexOf('-c:v')+1];
      attempts.push(id);
      if(id!==wanted)throw Error('No device');
      assert.ok(args.includes('color=black:size=1920x1080:rate=30'));
      assert.deepEqual(args.slice(args.indexOf('-c:v'),-3),videoArgs(id));
      assert.deepEqual(args.slice(-3),['-f','null','-']);
    });
    assert.equal(codec,wanted);
    assert.deepEqual(attempts,hardware.slice(0,hardware.indexOf(wanted)+1));
  }
});
test('unavailable, invalid and software choices are bounded',async()=>{
  let count=0;
  const fail=async()=>{count++;throw Error('No driver')};
  for(const key of ['h264_amf','libx264','-i','auto'])assert.equal(await probe(key,fail),'libx264');
  assert.equal(count,4);
  assert.throws(()=>videoArgs('-i'));
});
test('cancelling a hardware probe never starts capture',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'lc-probe-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const probe=Promise.withResolvers(),done=Promise.withResolvers();
  const rec=new Recording(dir,()=>assert.fail('late start'),done.resolve,undefined,()=>probe.promise);
  rec.start({},'rtmp://example.invalid/live','auto');
  await once(rec.file,'open');
  rec.stop();
  probe.resolve('h264_qsv');
  assert.equal((await done.promise).path,null);
  assert.deepEqual(readdirSync(dir),[]);
});
test('static frames travel once, backpressure counts misses, a new paint refreshes the texture',()=>{
  const out=new VideoOutput('',()=>{},{});
  clearInterval(out.timer);
  const start=out.lastTick;
  const bitmap=Buffer.alloc(1920*1080*4);
  const image={getSize:()=>({width:1920,height:1080}),toBitmap:()=>bitmap,resize:()=>({toJPEG:()=>null})};
  const packets=[];
  const ready=()=>{out.record=b=>packets.push(b)};
  out.recording=true;
  out.paint(image);
  ready();out.tick(start+33);
  ready();out.tick(start+66);
  out.requested=true;
  out.child={stdin:{writableNeedDrain:true}};
  out.tick(start+99);
  out.paint(image);
  ready();out.tick(start+132);
  assert.equal(packets[0],bitmap);
  assert.equal(packets[1],null);
  assert.equal(packets[2],bitmap);
  assert.deepEqual(out.stats(start+1000),{cameraFps:0,recordFps:3,dropped:2,skipped:1});
});

test('camera sends only requested frames and repeats static frames with one byte',()=>{
  const out=new VideoOutput('',()=>{},{});
  clearInterval(out.timer);
  let copies=0;
  const bitmap=Buffer.alloc(1920*1080*4);
  const image={getSize:()=>({width:1920,height:1080}),toBitmap:()=>{copies++;return bitmap},resize:()=>({toJPEG:()=>null})};
  const writes=[];
  const pipe={writableNeedDrain:false,write:b=>writes.push(b.length===1?b[0]:b.length)};
  out.child={stdin:pipe};
  for(let i=0;i<30;i++){out.paint(image);out.tick()}
  assert.equal(copies,0);
  assert.deepEqual(writes,[]);
  for(let i=0;i<2;i++){out.requested=true;out.flushCamera(100+34*i)}
  assert.equal(copies,1);
  assert.deepEqual(writes,[1,bitmap.length,0]);
  pipe.writableNeedDrain=true;
  out.paint(image);out.requested=true;out.flushCamera();
  assert.equal(copies,1);
  pipe.writableNeedDrain=false;
  out.flushCamera(170);
  assert.equal(copies,2);
});
test('rapid camera requests coalesce and the latest paint wins after a stall',()=>{
  const out=new VideoOutput('',()=>{},{});
  clearInterval(out.timer);
  const writes=[];
  out.child={stdin:{write:data=>writes.push(data[0])}};
  const image=value=>({getSize:()=>({width:1920,height:1080}),toBitmap:()=>Buffer.alloc(1920*1080*4,value)});
  out.paint(image(4));
  out.requested=true;out.flushCamera(100);
  out.requested=true;out.flushCamera(101);
  const timer=out.cameraTimer;
  assert.ok(timer);
  out.paint(image(5));out.paint(image(6));
  assert.equal(out.cameraTimer,timer);
  assert.deepEqual(writes,[1,4]);
  clearTimeout(timer);
  out.cameraTimer=null;
  out.flushCamera(1000);
  assert.deepEqual(writes,[1,4,1,6]);
  assert.ok(out.nextCamera>1030);
});
