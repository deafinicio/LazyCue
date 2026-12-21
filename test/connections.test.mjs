import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {DeviceLink,preferences} from '../lib/connections.mjs';
import {createOverlayServer} from '../server.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

function fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'unity-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return {dir,file:path.join(dir,'connections.json')};
}
test('Migrate 1.7 hardware settings independently, filter passwords and reject malformed input',t=>{
  const {dir,file}=fixture(t);
  fs.writeFileSync(file,JSON.stringify({atem:'192.168.1.11',rode:{mode:'hid',mix:7}}));
  const {prefs,save}=preferences(dir,()=>{});
  assert.equal(prefs.atem.auto,true);assert.equal(prefs.rode.auto,true);
  assert.equal(prefs.atem.reconnect,false);
  assert.throws(()=>save('atem',{ip:'127.0.0.1'}));
  assert.throws(()=>save('obs',{port:'4455'}));
  assert.throws(()=>save('rode',{auto:'false'}));
  save('obs',{auto:true,password:'secret'});
  save('rode',{auto:false,reconnect:true});
  assert.doesNotMatch(fs.readFileSync(file,'utf8'),/secret/);
  assert.deepEqual(preferences(dir,()=>{}).prefs,prefs);
});
test('Driver failure is isolated, pending calls reject and retries are opt-in',async()=>{
  const child=Object.assign(new EventEmitter(),{send(){},kill(){this.killed=true}});
  const device=new DeviceLink('atem',()=>{},()=>child);
  device.connect({ip:'192.168.1.2',reconnect:false});
  child.emit('message',{state:{status:'ready',inputs:[]}});
  const pending=device.run({action:'cut'});
  child.emit('error',Error('offline'));
  await assert.rejects(pending,/LAN/);
  assert.equal(device.read().retrying,false);
  device.setReconnect(true);
  assert.equal(device.read().retrying,true);
  device.close();assert.equal(device.read().retrying,false);
  child.emit('message',{state:{status:'ready'}});
  assert.equal(device.read().status,'off');
});
test('Malformed connections leave the control server and saved files intact',async t=>{
  const {dir,file}=fixture(t);
  fs.writeFileSync(file,'{');
  const app=createOverlayServer({host:'127.0.0.1',port:0,dataDir:dir});
  t.after(()=>app.close());
  const url='http://127.0.0.1:'+(await app.start()).port;
  assert.ok((await fetch(url+'/api/health')).ok);
  assert.equal(fs.readFileSync(file,'utf8'),'{');
  assert.match(fs.readFileSync(path.join(dir,'diagnostics.log'),'utf8'),/invalid/);
  assert.equal((await fetch(url+'/api/connections',{method:'POST'})).status,401);
});
