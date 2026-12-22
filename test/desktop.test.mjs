import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createOverlayServer} from '../server.mjs';
import {origin,localTransport} from '../studio2/local.mjs';

test('desktop runs without a listener and survives LAN restarts',async t=>{
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(),'lazycue-desktop-'));
  const studio = createOverlayServer({dataDir,host:'127.0.0.1',port:0});
  const desktop = localTransport(studio);
  t.after(async()=>{desktop.close();await studio.close();fs.rmSync(dataDir,{recursive:true,force:true})});
  const get = (path,opts)=>desktop.serve(new Request(origin+path,opts));
  assert.equal(studio.server.listening,false);
  assert.equal((await desktop.serve(new Request('http://example.org'))).status,403);
  assert.match(await (await get('/control')).text(),/proof-frame/);
  const state = await (await get('/api/state')).json();
  assert.ok(state.meta.overlayUrl.startsWith(origin+'/overlay?key='));
  const events = await get('/api/events');
  const reader = events.body.getReader();
  assert.match(new TextDecoder().decode((await reader.read()).value),/event: state/);
  for(let i=0;i<2;i++){
    const {port} = await studio.start();
    assert.equal((await fetch(origin+':'+port+'/api/state')).status,401);
    await studio.stopRemote();
    assert.equal(studio.server.listening,false);
    assert.equal((await get('/api/state')).status,200);
  }
  const post = payload=>get('/api/action',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
  const result = await post({type:'ticker.set',data:{text:'Studio 2',speed:80,visible:true}});
  assert.equal(result.status,200);
  assert.match(new TextDecoder().decode((await reader.read()).value),/Studio 2/);
  await reader.cancel();
});

import {copyProjects} from '../studio2/migrate.mjs';
import {initialState} from '../lib/state.mjs';
test('first launch imports project data and assets only once without sharing secrets',t=>{
  const base=fs.mkdtempSync(path.join(os.tmpdir(),'lc-copy-'));
  t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
  const old=path.join(base,'old'),next=path.join(base,'new');
  fs.mkdirSync(path.join(old,'assets'),{recursive:true});
  fs.writeFileSync(path.join(old,'state.json'),JSON.stringify(initialState()));
  fs.writeFileSync(path.join(old,'assets','0123.png'),'a');
  fs.writeFileSync(path.join(old,'secrets.json'),'key');
  assert.ok(copyProjects(old,next));
  fs.writeFileSync(path.join(next,'assets','0123.png'),'b');
  assert.equal(copyProjects(old,next),false);
  assert.equal(fs.readFileSync(path.join(next,'assets','0123.png'),'utf8'),'b');
  assert.equal(fs.readFileSync(path.join(old,'assets','0123.png'),'utf8'),'a');
  assert.equal(fs.existsSync(path.join(next,'secrets.json')),false);
});

import {parseCube} from '../studio2/cube.mjs';
import {destination} from '../studio2/broadcast.mjs';
test('3D LUT requires a complete, bounded, numeric grid',()=>{
  const cube='LUT_3D_SIZE 2\n'+'0 0.5 1\n'.repeat(8);
  assert.deepEqual([...parseCube(cube).bytes.slice(0,3)],[0,128,255]);
  for(const bad of [cube+'1 1 1',cube.slice(0,-4),cube.replace('0.5','NaN'),'LUT_3D_SIZE 99999'])
    assert.throws(()=>parseCube(bad));
});
test('stream target is a caller URL, never a file or private key in diagnostics',()=>{
  assert.equal(destination('rtmps://example.net/live/key'),'flv');
  assert.equal(destination('srt://example.net:9000?mode=caller'),'mpegts');
  for(const bad of ['file:///tmp/key','srt://example.net:9000?mode=listener','-i key'])
    assert.throws(()=>destination(bad),e=>!e.message.includes('key'));
});

import vm from 'node:vm';
test('audio defaults prefer a physical Blackmagic input and preserve manual or silent selection',async()=>{
  const select=vm.runInNewContext(fs.readFileSync(new URL('../studio2/audio-choice.js',import.meta.url),'utf8')+'\nchooseInput');
  const list=[{value:'default',text:'Blackmagic Design'},{value:'usb',text:'USB Mic'},{value:'atem',text:'Microphone (Blackmagic Design)'}];
  assert.equal(select(list,null),'atem');
  assert.equal(select(list,'usb'),'usb');
  assert.equal(select(list,''),'');
  assert.equal(select(list,'gone'),'');
  assert.equal(select(list.slice(0,2),null),'');
});

test('installer leaves launching Studio to the user even outside silent mode',()=>{
  const script=fs.readFileSync(new URL('../studio2/setup.iss',import.meta.url),'utf8');
  assert.doesNotMatch(script,/^\s*\[Run\]|runasoriginaluser|ExecAsOriginalUser/im);
  assert.match(script,/^AppId=LazyCue\.Studio3Alpha$/mi);
  assert.doesNotMatch(script,/LazyCue Studio 2|LazyCue\.Studio2/);
  assert.match(script,/^RestartApplications=no$/mi);
  assert.match(script,/^Name: "\{autoprograms\}\\LazyCue Studio 3 Alpha"; Filename: "\{app\}\\LazyCue\.exe"/mi);
});

test('LAN QR and PIN are alternatives, single use and invalidated on stop',async t=>{
  const dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'lc-pair-'));
  const studio=createOverlayServer({dataDir,desktopFrames:{},host:'127.0.0.1',port:0});
  const local=localTransport(studio);
  t.after(async()=>{local.close();await studio.close();fs.rmSync(dataDir,{recursive:true,force:true})});
  assert.throws(()=>studio.invite());
  let base=origin+':'+(await studio.start()).port;
  const login=token=>fetch(base+'/api/auth',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token})});
  const a=studio.invite();
  assert.match(a.pin,/^\d{8}$/);
  const result=await login(a.key);
  assert.equal(result.status,200);
  assert.equal((await login(a.pin)).status,401);
  const headers={cookie:result.headers.get('set-cookie').split(';')[0]};
  const state=await (await fetch(base+'/api/state',{headers})).json();
  assert.equal(state.meta.operatorCode,undefined);
  const b=studio.invite();
  assert.equal((await login(b.pin)).status,200);
  assert.equal((await login(b.key)).status,401);
  const stale=studio.invite();
  const fresh=studio.invite();
  assert.equal((await login(stale.key)).status,401);
  await studio.stopRemote();
  base=origin+':'+(await studio.start()).port;
  assert.equal((await login(fresh.pin)).status,401);
  assert.equal((await fetch(base+'/api/state',{headers})).status,401);
});

import {adapters,validPort} from '../studio2/network.mjs';
test('LAN offers physical IPv4 before virtual adapters and validates TCP ports',()=>{
  const ip=address=>({family:'IPv4',address});
  const options=adapters({'vEthernet (WSL)':[ip('172.28.247.146')],'Wi-Fi':[ip('192.168.0.101'),ip('127.0.0.1'),ip('169.254.1.10')]});
  assert.deepEqual(options.map(a=>a.ip),['192.168.0.101','172.28.247.146']);
  for(const port of [0,1023,'3000',65536,3000.5])assert.equal(validPort(port),false);
  assert.equal(validPort(3001),true);
});
test('LAN handles occupied ports, restart with a selected port, PIN redemption and logout on stop',async t=>{
  const dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'lc-ports-'));
  const studio=createOverlayServer({dataDir,desktopFrames:{},host:'127.0.0.1',port:0});
  const desktop=localTransport(studio);
  const blocker=(await import('node:net')).createServer();
  t.after(async()=>{blocker.close();desktop.close();await studio.close();fs.rmSync(dataDir,{recursive:true,force:true})});
  await new Promise(resolve=>blocker.listen(0,'127.0.0.1',resolve));
  const {port}=blocker.address();
  await assert.rejects(studio.start(port),{code:'EADDRINUSE'});
  await new Promise(resolve=>blocker.close(resolve));
  const base=origin+':'+port;
  await studio.start(port);
  assert.equal((await fetch(base+'/api/health',{headers:{connection:'close'}})).status,200);
  const pin=studio.invite().pin;
  const login=()=>fetch(base+'/api/auth',{method:'POST',headers:{connection:'close','content-type':'application/json'},body:JSON.stringify({token:pin})});
  const session=await login();
  assert.equal(session.status,200);
  assert.equal((await login()).status,401);
  const cookie=session.headers.get('set-cookie').split(';')[0];
  const get=()=>fetch(base+'/api/state',{headers:{connection:'close',cookie}});
  assert.equal((await get()).status,200);
  await studio.stopRemote();await studio.start(port);
  assert.equal((await get()).status,401);
});
