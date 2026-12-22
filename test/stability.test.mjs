import {ObsBridge} from '../lib/obs.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once,EventEmitter} from 'node:events';
import {PassThrough} from 'node:stream';
import {mkdtempSync,rmSync,readdirSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request} from 'node:http';
import {Recording} from '../studio2/record.mjs';
import {broadcast,reasonFor} from '../studio2/broadcast.mjs';
import {createOverlayServer} from '../server.mjs';

const url='rtmp://example.invalid/live/private-test-key';
function folder(t){
  const dir=mkdtempSync(join(tmpdir(),'lazycue-rec-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return dir;
}
function setup(t){
  const dir=folder(t),events=[];
  const {promise,resolve}=Promise.withResolvers();
  let disconnect;
  const rec=new Recording(dir,name=>events.push(name),resolve,(_,fail)=>{
    events.push('connect');
    disconnect=fail;
    return {push:()=>events.push('push'),stop:()=>events.push('stop')};
  });
  rec.warn=code=>events.push(code);
  rec.start({},url);
  return {dir,events,rec,id:rec.id,result:promise,drop:()=>disconnect('network')};
}

test('stop before open cancels both outputs and removes the empty file',async t=>{
  const {dir,events,rec,result}=setup(t);
  rec.stop();
  rec.stop();
  assert.equal((await result).path,null);
  assert.deepEqual(events,[]);
  assert.deepEqual(readdirSync(dir),[]);
});
test('disconnect keeps the local recording, including the final chunk',async t=>{
  const {events,rec,id,result,drop}=setup(t);
  await once(rec.file,'open');
  assert.deepEqual(events,['record-start']);
  await rec.chunk({id,bytes:Buffer.from('head')});
  drop();
  assert.equal(rec.streaming,false);
  rec.stop();
  rec.stop();
  await rec.chunk({id,bytes:Buffer.from('tail')});
  await rec.finish({id});
  assert.equal(readFileSync((await result).path,'utf8'),'headtail');
  assert.deepEqual(events,['record-start','connect','push','network','record-stop']);
});
test('failed first write never launches encoder',async t=>{
  const {events,rec,id,result}=setup(t);
  await once(rec.file,'open');
  rec.file.write=(_,cb)=>cb(Error('disk'));
  await assert.rejects(rec.chunk({id,bytes:Buffer.from('head')}),/disk/);
  await rec.finish({id,error:'Write failed'});
  assert.equal((await result).error,'Write failed');
  assert.deepEqual(events,['record-start']);
});
test('encoder respects backpressure, drains in order and limits backlog',()=>{
  const child=new EventEmitter(),sent=[],errors=[];
  child.stdin=new PassThrough();
  child.stderr=new PassThrough();
  child.kill=()=>{};
  child.stdin.write=b=>{sent.push(b[0]);return false};
  const stream=broadcast(url,e=>errors.push(e),()=>child);
  stream.push(Buffer.of(1));
  stream.push(Buffer.of(2));
  assert.deepEqual(sent,[1]);
  child.stdin.emit('drain');
  assert.deepEqual(sent,[1,2]);
  stream.push(Buffer.alloc(16*1024*1024));
  stream.push(Buffer.of(3));
  child.emit('close',1);
  assert.deepEqual(errors,['backlog']);
});
test('only diagnostic categories leave the encoder',()=>{
  const child=new EventEmitter(),errors=[];
  child.stdin=new PassThrough();
  child.stderr=new PassThrough();
  child.kill=()=>{};
  broadcast(url,e=>errors.push(e),()=>child);
  child.stderr.write(url+' 403 Forbidden');
  child.emit('close',1);
  assert.deepEqual(errors,['auth']);
  assert.equal(reasonFor('Failed to resolve hostname '+url),'dns');
  assert.equal(reasonFor('private-test-key'),'unknown');
});
test('public HTTPS sessions use Secure, LAN still accepts HTTP and rejects malformed Host',async t=>{
  const old=process.env.PUBLIC_URL;
  t.after(()=>{if(old===undefined)delete process.env.PUBLIC_URL;else process.env.PUBLIC_URL=old});
  process.env.PUBLIC_URL='https://studio.example';
  const app=createOverlayServer({dataDir:folder(t),port:0,host:'127.0.0.1'});
  const {port}=await app.start();
  try{
    function login(host){
      return new Promise((resolve,reject)=>{
        const req=request({hostname:'127.0.0.1',port,path:'/api/auth',method:'POST',
          headers:{host,'content-type':'application/json'}},res=>{res.resume();resolve(res)});
        req.on('error',reject);
        req.end(JSON.stringify({token:app.secrets.control}));
      });
    }
    assert.equal((await login('[bad')).statusCode,400);
    assert.match((await login('studio.example')).headers['set-cookie'][0],/; Secure/);
    assert.doesNotMatch((await login('127.0.0.1')).headers['set-cookie'][0],/; Secure/);
  }finally{await app.close()}
});
test('audio meter ignores a closed OBS socket during disconnect',()=>{
  const bridge=new ObsBridge();
  bridge.connected=true;
  bridge.socket={readyState:3,send:()=>assert.fail('closed socket')};
  assert.deepEqual(bridge.levels(),[]);
});
