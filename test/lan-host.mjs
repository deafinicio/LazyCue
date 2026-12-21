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

test('Saved offline ATEM and a crashing driver cannot stop the Windows host',{timeout:10000},async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'unity-host-')),data=path.join(dir,'data');
 const port=await freePort();
 // A private application copy resolves only this synthetic ATEM. No network
 // transport or physical switcher is loaded, even with auto-connect enabled.
 for(const file of ['lib','public','package.json','server.mjs','windows/host.mjs'])
   fs.cpSync(file,path.join(dir,file),{recursive:true});
 const stub=path.join(dir,'node_modules','atem-connection');
 fs.mkdirSync(stub,{recursive:true});fs.mkdirSync(data);
 fs.writeFileSync(path.join(stub,'package.json'),JSON.stringify({type:'module',main:'index.js'}));
 fs.writeFileSync(path.join(stub,'index.js'),`
   import {EventEmitter} from 'node:events';
   import fs from 'node:fs';
   export class Atem extends EventEmitter{
     connect(){
       fs.appendFileSync('attempts','connecting');
       setImmediate(()=>{throw new Error('simulated driver crash')});
     }
   }
 `);
 fs.writeFileSync(path.join(data,'connections.json'),JSON.stringify({atem:'192.168.0.23'}));
 const child=spawn(process.execPath,['windows/host.mjs',data,String(port)],{cwd:dir});
 try{
   const line=String((await once(child.stdout,'data'))[0]);assert.ok(line.startsWith('ready '));
   const base='http://127.0.0.1:'+port;
   const login=await fetch(base+'/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({token:line.split(' ')[1]})});
   const cookie=login.headers.get('set-cookie').split(';')[0];
   let device;
   for(let i=0;i<60;i++){
     device=(await (await fetch(base+'/api/desk',{headers:{cookie}})).json()).atem;
     if(device.status==='error')break;
     await new Promise(resolve=>setTimeout(resolve,70));
   }
   assert.equal(device.status,'error');assert.equal(device.retrying,false);
   assert.equal(fs.readFileSync(path.join(dir,'attempts'),'utf8'),'connecting');
   assert.ok((await fetch(base+'/api/health')).ok);
   assert.ok((await fetch(base+'/api/action',{method:'POST',headers:{cookie,'Content-Type':'application/json'},
     body:JSON.stringify({type:'title.take',data:{name:'Off-air'}})})).ok);
   const log=fs.readFileSync(path.join(data,'diagnostics.log'),'utf8');
   assert.match(log,/server listening[\s\S]*atem auto-connect[\s\S]*atem driver/);
   assert.equal(log.includes(line.split(' ')[1]),false);
 }finally{
   if(child.exitCode===null){const stopped=once(child,'exit');child.stdin.end('stop\n');await stopped}
   fs.rmSync(dir,{recursive:true,force:true});
 }
});
