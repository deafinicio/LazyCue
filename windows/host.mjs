import {createOverlayServer} from '../server.mjs';
import {createInterface} from 'node:readline';
const app=createOverlayServer({dataDir:process.argv[2],port:Number(process.argv[3])});
let closing=false;
async function shutdown(){
  if(closing)return;
  closing=true;
  await app.close();
  process.exit(0);
}
try{
  await app.start();
  console.log('ready '+app.secrets.control+' '+app.secrets.overlay);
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
