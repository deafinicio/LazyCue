import {Mixer} from './mixer.mjs';
import {Switcher} from './atem.mjs';
import {InputError} from './state.mjs';

const atem=process.argv[2]==='atem';
const device=atem?new Switcher():new Mixer();
const tasks=new Map();
let online=false;
let lastState;
let lastSent=0;
process.on('disconnect',()=>process.exit(0));
function publish(){
  const state=device.read();
  if(state.status==='ready')online=true;
  if (!online && !['error','disconnected'].includes(state.status)) return;
  const serialized = JSON.stringify(state);
  if (serialized !== lastState) {
    process.send({state});
    lastState = serialized;
  } else if (Date.now() - lastSent >= 1500) {
    process.send({alive:true});
  } else return;
  lastSent = Date.now();
}
process.on('message',async({connect,id,command,abort})=>{
  if(connect){
    try{
      await device.connect(atem?connect.ip:connect);
      publish();setInterval(publish,180);
    }catch{process.send({state:{status:'error'}})}
    return;
  }
  if(abort!=null)return tasks.get(abort)?.abort();
  const controller=new AbortController();
  tasks.set(id,controller);
  try{
    if(!atem&&command.action==='lock')device.locked=command.value!==false;
    else await device.run(command,controller.signal);
    publish();process.send({id});
  }catch(e){
    process.send({id,error:e instanceof InputError?e.message:'Команда не підтверджена / Command not confirmed'});
  }finally{tasks.delete(id)}
});
