import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {profile} from './profiles.mjs';
import path from 'node:path';

const run=promisify(execFile);
export const binary=path.join(path.dirname(process.execPath),'encoder','ffmpeg.exe');
export const hardware=['h264_amf','h264_nvenc','h264_qsv'];
// H.264 bitrate in kbit/s. An explicit choice wins over the profile default.
export const liveRates=[4500,6000,9000,12000];
export function liveRate(p=profile()){
  if(liveRates.includes(p.liveRate))return p.liveRate;
  return p.fps>30?(p.height>=1080?9000:6000):p.height>=1080?6000:5500;
}
export function videoArgs(codec,p=profile()){
  const rate=liveRate(p);
  if(codec!=='libx264'&&!hardware.includes(codec))throw Error('Unknown encoder');
  return ['-c:v',codec,...(codec==='libx264'
    ?['-preset','veryfast','-tune','zerolatency','-pix_fmt','yuv420p']
    :['-pix_fmt','nv12','-bf','0']),
    '-b:v',rate+'k','-maxrate',rate+'k','-bufsize',rate*2+'k','-g',String(Math.round(p.fps*2))];
}

// A listed encoder can still lack a driver, a device or an available session.
// Exercise the actual output configuration locally, without a destination URL.
export async function probe(preference,execute=run,p=profile()){
  const candidates=preference==='auto'?hardware:[preference];
  for(const codec of candidates){
    if(!hardware.includes(codec))continue;
    try{
      await execute(binary,['-nostdin','-loglevel','error','-f','lavfi','-i',
        'color=black:size='+p.width+'x'+p.height+':rate='+(p.rate||p.fps),'-frames:v','3',...videoArgs(codec,p),'-f','null','-'],
        {windowsHide:true,timeout:4000,maxBuffer:65536,killSignal:'SIGKILL'});
      return codec;
    }catch{/* Next device or software. Never forward driver messages. */}
  }
  return 'libx264';
}
