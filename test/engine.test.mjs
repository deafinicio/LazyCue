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
  const out=new VideoOutput('',()=>{});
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
  out.tick(start+99);
  out.paint(image);
  ready();out.tick(start+132);
  assert.equal(packets[0],bitmap);
  assert.equal(packets[1],null);
  assert.equal(packets[2],bitmap);
  assert.deepEqual(out.stats(start+1000),{cameraFps:0,recordFps:3,dropped:0,skipped:1});
});

test('publisher stays idle without clients and reuses static frames',t=>{
  const writes=[];
  let reader=false,copies=0;
  const publisher=(op,b,h)=>{
    if(op===1){assert.deepEqual([b,h],[30,1080]);return 'ready'}
    if(op===2){writes.push(b[0]);return true}
    if(op===3)return JSON.stringify([+reader,12,10,2,1280,720,333333]);
  };
  const out=new VideoOutput('',()=>{},null,()=>publisher);
  t.after(()=>out.close());
  out.camera(true);
  const image=value=>({getSize:()=>({width:1920,height:1080}),toBitmap:()=>{
    copies++;const b=Buffer.alloc(1920*1080*4);b[0]=value;return b;
  }});
  out.paint(image(1));out.pollCamera();out.paint(image(2));
  assert.equal(copies,0);
  reader=true;
  out.pollCamera();out.pollCamera();
  assert.deepEqual(writes,[2]);
  assert.equal(out.client,'1280×720 @ 30');
  assert.deepEqual([out.sent,out.repeated,out.dropped],[12,10,2]);
  reader=false;out.pollCamera();
  out.paint(image(3));out.paint(image(4));
  assert.equal(copies,1);
  reader=true;out.pollCamera();
  assert.deepEqual(writes,[2,4]);
  assert.throws(()=>out.configure(out.profile),/busy/);
});
test('contended frames are superseded and malformed frames stop the camera',t=>{
  const writes=[],errors=[];
  let full=true;
  const out=new VideoOutput('',e=>errors.push(e),null,()=> (op,b)=>{
    if(op===1)return true;
    if(op===3)return '[1,0,0,0,1280,720,400000]';
    if(op===2&&!full){writes.push(b[0]);return true}
  });
  t.after(()=>out.close());
  out.camera(true);out.pollCamera();
  const image=n=>({getSize:()=>({width:1920,height:1080}),toBitmap:()=>Buffer.alloc(n?1920*1080*4:4,n)});
  out.paint(image(1));out.paint(image(2));
  full=false;out.paint(image(3));out.pollCamera();
  assert.deepEqual(writes,[3]);
  assert.equal(out.dropped,2);
  out.paint(image(0));
  assert.equal(out.active,false);
  assert.equal(errors.length,1);
});
