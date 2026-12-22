import {parentPort,workerData} from 'node:worker_threads';
import {createRequire} from 'node:module';
const read=createRequire(import.meta.url)(workerData);
if(typeof read!=='function')throw Error('Readback.node unavailable');
parentPort.postMessage('loaded');
parentPort.on('message',({handle,width,height,epoch})=>{
  if(epoch&&read(Buffer.from(handle),width,height,epoch)){
    parentPort.postMessage('published');
    return;
  }
  const pixels=new ArrayBuffer(width*height*4);
  if(!read(Buffer.from(handle),width,height,Buffer.from(pixels)))parentPort.postMessage(null);
  else parentPort.postMessage(pixels,[pixels]);
});
