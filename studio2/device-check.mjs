// Test both installed worker processes without opening a real control surface.
import {spawnDevice} from '../lib/connections.mjs';
export async function checkDevices(){
  for(const key of ['atem','rode']){
    const child=spawnDevice(key);
    try{
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error(key+' probe timeout')),8000);
        const finish=err=>{clearTimeout(timer);if(err)reject(err);else resolve()};
        child.stdout.resume();
        child.stderr.resume();
        child.on('error',finish);
        child.once('exit',code=>finish(Error(key+' worker exited '+code)));
        child.once('message',m=>finish(m.probe===key?null:Error(key+' probe failed '+m.code)));
        child.send({probe:true});
      });
    }finally{child.kill()}
  }
}
