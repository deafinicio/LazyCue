import {createOverlayServer} from '../server.mjs';
import {createInterface} from 'node:readline';
import {announce} from '../lib/lan.mjs';
const easy=process.argv[4]==='easy';
let stopDiscovery;
const app=createOverlayServer({easy,dataDir:process.argv[2],port:Number(process.argv[3])});
let closing=false;
async function shutdown(){
  if(closing)return;
  closing=true;
  stopDiscovery?.();await app.close();
  process.exit(0);
}
try{
  await app.start();
  let started=false;
  const available=await new Promise(resolve=>{
    stopDiscovery=announce(app.server.address().port,easy,()=>{
      if(started)console.log('udp-error');
      resolve(false);
    },()=>resolve(true));
  });
  console.log('ready '+app.secrets.control+' '+app.secrets.overlay);
  started=true;
  if(!available)console.log('udp-error');
  function update(){console.log('lan '+app.refreshAddresses().join(','))}
  update();
  setInterval(update,5000).unref();
  const commands=createInterface({input:process.stdin});
  commands.on('line',line=>{if(line==='stop')shutdown();});
  commands.on('close',shutdown);
}catch(error){
  console.log('error '+(error.code||'START_FAILED'));
  process.exitCode=1;
}
