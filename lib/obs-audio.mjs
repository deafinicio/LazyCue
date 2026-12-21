import {setTimeout as delay} from 'node:timers/promises';
import {InputError} from './state.mjs';

// Only dispatch the audio operations exposed by the pad editor.
export async function playAudio(obs,{action,inputName,value,ms=0},signal){
  const request=(method,fields={})=>{
    signal?.throwIfAborted();
    return obs.request(method,{inputName,...fields});
  };
  if(action==='mute')return request('SetInputMute',{inputMuted:value});
  if(['restart','stop'].includes(action))
    return request('TriggerMediaInputAction',{mediaAction:'OBS_WEBSOCKET_MEDIA_INPUT_ACTION_'+action.toUpperCase()});
  if(action!=='level')throw new InputError('OBS audio');
  const {inputVolumeMul:from}=await request('GetInputVolume');
  if(!Number.isFinite(from))throw new InputError('OBS · перевірте джерело / check audio input');
  const start=performance.now();
  let fraction=0;
  while(fraction<1){
    if(ms)await delay(Math.min(80,Math.max(0,ms-(performance.now()-start))),null,{signal});
    fraction=ms?Math.min(1,(performance.now()-start)/ms):1;
    await request('SetInputVolume',{inputVolumeMul:from+(value-from)*fraction});
  }
}
