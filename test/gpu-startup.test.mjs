import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {watchGPU} from '../studio2/gpu-startup.mjs';

function setup(){
  const app=new EventEmitter();
  let status='disabled_software';
  app.getGPUFeatureStatus=()=>({gpu_compositing:status});
  app.getGPUInfo=async()=>({});
  const tracker=watchGPU(app);
  return {app,tracker,update(value){status=value;app.emit('gpu-info-update')}};
}

test('startup waits for the first GPU event and ignores a preliminary software status',async()=>{
  const {app,tracker,update}=setup();
  const pending=tracker.waitForCompositing(1000);
  update('disabled_software');
  await new Promise(resolve=>setImmediate(resolve));
  update('enabled');
  const result=await pending;
  assert.equal(result.initial,'pending');
  assert.equal(result.decision,'enabled');
  assert.equal(result.updates,2);
  assert.equal(app.listenerCount('gpu-info-update'),1);
  update('disabled_software');
  assert.equal(tracker.current(),'disabled_software');
  assert.equal(result.decision,'enabled');
});

test('an early GPU update is retained before any window is created',async()=>{
  const {app,tracker,update}=setup();
  app.getGPUInfo=()=>assert.fail('no adapter query needed');
  update('enabled_on');
  assert.equal((await tracker.waitForCompositing()).decision,'enabled_on');
});

test('a stalled driver cannot block startup or change a live route after timeout',async()=>{
  const {app,tracker,update}=setup();
  app.getGPUInfo=()=>new Promise(()=>{});
  update('disabled_software');
  const result=await tracker.waitForCompositing(25);
  assert.equal(result.decision,'disabled_software');
  assert.equal(app.listenerCount('gpu-info-update'),1);
  update('enabled');
  assert.equal(tracker.current(),'enabled');
  assert.equal(result.decision,'disabled_software');
});

test('failed adapter query without a GPU event stays on the safe path',async()=>{
  const {app,tracker}=setup();
  app.getGPUInfo=async()=>{throw Error('no GPU')};
  app.getGPUFeatureStatus=()=>assert.fail('status not valid before GPU event');
  assert.equal((await tracker.waitForCompositing(20)).decision,'pending');
});
