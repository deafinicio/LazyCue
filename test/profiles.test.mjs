import {test} from 'node:test';
import assert from 'node:assert/strict';
import {profiles,profile,matrix,colorArgs} from '../studio2/profiles.mjs';
import {VideoOutput} from '../studio2/output.mjs';
import {videoArgs,probe} from '../studio2/encoders.mjs';

test('all studio profiles agree on canvas, camera, probe and two-second keyframes',async()=>{
  assert.equal(profiles.length,12);
  assert.equal(profile().id,'1080p30');
  assert.throws(()=>profile('4k120'));
  const out=new VideoOutput('',()=>{});
  try{
    for(const p of profiles){
      out.configure(p);
      assert.equal(out.byteLength,p.width*p.height*4);
      assert.equal(out.profile.fps,p.fps);
      const args=videoArgs('libx264',p);
      assert.equal(+args[args.indexOf('-g')+1],Math.round(p.fps*2));
      let source;
      await probe('h264_amf',async(_,args)=>{source=args[args.indexOf('-i')+1]},p);
      assert.equal(source,'color=black:size='+p.width+'x'+p.height+':rate='+p.rate);
    }
    out.recording=true;
    assert.throws(()=>out.configure(profile()));
  }finally{out.close()}
});
test('WebM matrix follows track metadata, ignoring SeekHead and payload bytes',()=>{
  const segment='1853806701ffffffffffffff';
  const tracks='1654ae6b8bae89e08755b08455b18101';
  const header=Buffer.from(segment+'114d9b74841f43b675'+tracks,'hex');
  assert.equal(matrix(header),'bt709');
  assert.equal(matrix(Buffer.from(segment+'1f43b68f'+tracks,'hex')),'bt601');
  assert.equal(matrix(header.subarray(0,-1)),'bt601');
  assert.match(colorArgs('bt709')[1],/^setparams/);
  assert.match(colorArgs('bt601')[1],/^colorspace=/);
});

test('Only known WebM matrix overrides bypass detection',()=>{
  const unknown=Buffer.alloc(0);
  assert.equal(matrix(unknown,'bt709'),'bt709');
  assert.equal(matrix(unknown,'bt601'),'bt601');
  assert.equal(matrix(unknown,'auto'),matrix(unknown));
  assert.equal(matrix(unknown,'invalid'),matrix(unknown));
});
