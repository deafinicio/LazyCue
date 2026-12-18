import test from 'node:test';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import dgram from 'node:dgram';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import net from 'node:net';

async function freePort(){
 const s=net.createServer().listen(0,'127.0.0.1');
 await once(s,'listening');
 const port=s.address().port;
 await new Promise(resolve=>s.close(resolve));return port;
}
for(const easy of [false,true])test('Windows host ready includes UDP discovery, easy='+easy,{timeout:10000},async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'test-lan-'));
 const port=await freePort();
 const child=spawn(process.execPath,['windows/host.mjs',dir,String(port),easy?'easy':'']);
 const client=dgram.createSocket('udp4');
 try{
   const line=String((await once(child.stdout,'data'))[0]);assert(line.startsWith('ready '));
   const reply=once(client,'message',{signal:AbortSignal.timeout(2500)});
   client.send('LAZYCUE_FIND '+'f'.repeat(32),49315,'127.0.0.1');
   assert.equal(String((await reply)[0]),'LAZYCUE '+'f'.repeat(32)+' '+port+' '+(easy?'open':'code'));
   const r=await fetch('http://127.0.0.1:'+port+'/api/access?client=lazycue');
   assert.equal(await r.text(),JSON.stringify({app:'LazyCue',easy}));
   const legacy=await fetch('http://127.0.0.1:'+port+'/api/access');
   assert.equal(await legacy.text(),JSON.stringify({app:'Overlazy',easy}));
 }finally{
   client.close();
   if(child.exitCode===null){const stopped=once(child,'exit');child.stdin.end('stop\n');await stopped}
   fs.rmSync(dir,{recursive:true,force:true});
 }
});
test('Occupied discovery port keeps manual access available',{timeout:10000},async t=>{
 const socket=dgram.createSocket('udp4');
 socket.bind(49315);await once(socket,'listening');t.after(()=>socket.close());
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'test-lan-'));
 const port=await freePort();
 const child=spawn(process.execPath,['windows/host.mjs',dir,String(port)]);
 try{
   const line=String((await once(child.stdout,'data'))[0]);assert(line.startsWith('ready '));
   const r=await fetch('http://127.0.0.1:'+port+'/api/access?client=lazycue');
   assert.deepEqual(await r.json(),{app:'LazyCue',easy:false});
 }finally{
   if(child.exitCode===null){const stopped=once(child,'exit');child.stdin.end('stop\n');await stopped}
   fs.rmSync(dir,{recursive:true,force:true});
 }
});
