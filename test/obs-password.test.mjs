import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {obsPassword} from '../lib/obs-password.mjs';

test('OBS password storage is opt-in, isolated to the local Windows account and port',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lazycue-pass-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const store=obsPassword(dir);
  assert.equal(store.saved,false);
  assert.equal(await store.read(4455),'');
  const password='test · Тест ✳';
  if(process.platform!=='win32'){
    await assert.rejects(store.save(4455,password));
    assert.deepEqual(fs.readdirSync(dir),[]);
    return;
  }
  await store.save(4455,password);
  assert.equal(store.saved,true);
  assert.equal(fs.readFileSync(path.join(dir,'obs.dpapi')).includes(password),false);
  assert.equal(await obsPassword(dir).read(4455),password);
  await assert.rejects(store.read(4456));
  store.clear();assert.equal(store.saved,false);
});
