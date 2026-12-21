import {fade} from './fade.mjs';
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
  const connection = obs.socket;
  return fade(obs, inputName, {
    signal, ms, value, interval:80,
    read: async () => (await request('GetInputVolume')).inputVolumeMul,
    write: inputVolumeMul => {
      if (connection !== obs.socket) throw new InputError('OBS · сеанс змінено / session changed');
      return request('SetInputVolume', {inputVolumeMul});
    }
  });
}
