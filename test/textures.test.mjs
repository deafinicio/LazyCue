import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {TextureOutput,probeTextures} from '../studio2/textures.mjs';
import {ProgramMonitor} from '../studio2/monitor.mjs';

function texture(id,width=1280,height=720){
  const textureInfo={pixelFormat:'bgra',codedSize:{width,height},handle:{ntHandle:Buffer.alloc(8,id)}};
  return {textureInfo,releases:0,release(){this.releases++}};
}
function harness(){
  const transfers=[],reads=[],paints=[],cpu=[];
  const monitor=new ProgramMonitor(packet=>cpu.push(packet.id));
  monitor.subscribe(640);
  const reader={close(){},read(info){
    const task=Promise.withResolvers();
    reads.push({...task,id:info.handle.ntHandle[0]});
    return task.promise;
  }};
  const api={
    importSharedTexture({textureInfo,allReferencesReleased}){
      return {info:textureInfo,release:allReferencesReleased};
    },
    async sendSharedTexture({importedSharedTexture},id,width){
      transfers.push([importedSharedTexture.info.handle.ntHandle[0],id,width]);
    }
  };
  const output={profile:{width:1280,height:720},paint(image){this.image=image;paints.push(image.id)}};
  const bitmap=id=>({id,getSize:()=>({width:640,height:360}),toBitmap:()=>Buffer.alloc(640*360*4)});
  const route=new TextureOutput({reader,api,output,monitor,bitmap,target:()=>1,capture:()=>bitmap(99)});
  return {monitor,route,transfers,reads,paints,output,api,cpu};
}
test('shared Program avoids readback until a consumer needs pixels, coalesces busy paints and releases slots',async()=>{
  const {route,monitor,transfers,reads}=harness();
  const a=texture(1),b=texture(2),c=texture(3);
  route.paint(a);route.paint(b);route.paint(c);
  monitor.ack(1,true);
  assert.deepEqual(transfers,[[1,1,640],[3,2,640]]);
  assert.deepEqual(reads,[]);
  await Promise.resolve();
  assert.deepEqual([a.releases,b.releases,c.releases],[1,1,0]);
  const task=route.request(true);
  route.close();
  assert.equal(c.releases,0);
  reads[0].resolve(3);
  await task;
  assert.equal(c.releases,1);
});
test('camera and recorder share a readback with only the latest pending paint',async()=>{
  const {route,reads,paints,output}=harness();
  output.recording=output.reading=true;
  for(const id of [1,2,3,4])route.paint(texture(id));
  assert.equal(reads.length,1);
  reads[0].resolve(1);
  await route.pending;
  assert.deepEqual(reads.map(r=>r.id),[1,4]);
  reads[1].resolve(4);
  await route.pending;
  assert.deepEqual(paints,[1,4]);
  assert.equal(route.drops,2);
  route.close();
});
test('profile change discards late readbacks and stray popup dimensions',async()=>{
  const {route,output,reads,paints}=harness();
  output.recording=true;
  const a=texture(1),b=texture(2,1920,1080),late=texture(3);
  route.paint(a);route.reset();
  output.profile={width:1920,height:1080};
  route.paint(b);route.paint(late);
  reads[0].resolve(1);await route.pending;
  reads[1].resolve(2);await route.pending;
  route.close();
  assert.deepEqual(paints,[2]);
  assert.deepEqual([a.releases,b.releases,late.releases],[1,1,1]);
});
test('failed sharing switches monitor to bitmap, failed readback uses capturePage',async()=>{
  const {api,route,reads,cpu,paints}=harness();
  api.sendSharedTexture=async()=>{throw Error('GPU lost')};
  route.paint(texture(5));
  await Promise.resolve();
  assert.equal(route.shared,false);
  reads[0].resolve(null);await route.pending;
  assert.deepEqual(paints,[99]);
  assert.deepEqual(cpu,[2]);
  assert.equal(route.native,false);
  route.close();
});
for(const torn of [false,true])test('startup probe requires matching moving row markers, torn='+torn,async()=>{
  const webContents=new EventEmitter(),sent=[];
  function paint(){
    const frame=texture(sent.length,4,4);
    sent.push(frame);
    webContents.emit('paint',{texture:frame});
  }
  webContents.invalidate=()=>queueMicrotask(paint);
  const win={webContents,async loadURL(){paint()}};
  const reader={async read(info){
    const data=new Uint8Array(64);
    data.set([12,50,222],24);data.set([210,92,27],56);
    const id=info.handle.ntHandle[0];
    for(const i of [0,16,32,48])data.set([167,91,id+Number(torn&&i===48)],i);
    if(!id)data.reverse();
    return data.buffer;
  }};
  assert.equal(await probeTextures(win,reader),!torn);
  assert.ok(sent.every(f=>f.releases===1));
  assert.equal(sent.length,torn?2:7);
});
test('direct publish keeps snapshots and recording on the bitmap path',async()=>{
  const {output,route,reads,paints}=harness();
  output.reading=true;output.epoch=17;
  route.paint(texture(1));
  const snapshot=route.request(true);
  reads[0].resolve('published');
  await route.pending;
  assert.equal(reads.length,2);
  reads[1].resolve(1);
  await snapshot;
  assert.deepEqual(paints,[1]);
  assert.equal(route.directFrames,1);
  route.paint(texture(2));
  output.recording=true;
  const recording=route.request();
  reads[2].resolve('published');
  await route.pending;
  reads[3].resolve(2);
  await recording;
  assert.deepEqual(paints,[1,2]);
  route.close();
});
