import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {profile} from './profiles.mjs';
import path from 'node:path';

const run=promisify(execFile);
export const binary=path.join(path.dirname(process.execPath),'encoder','ffmpeg.exe');
export const hardware=['h264_amf','h264_nvenc','h264_qsv'];
export function videoArgs(codec,p=profile()){
  if(codec!=='libx264'&&!hardware.includes(codec))throw Error('Unknown encoder');
  return ['-c:v',codec,...(codec==='libx264'
    ?['-preset','veryfast','-tune','zerolatency','-pix_fmt','yuv420p']
    :['-pix_fmt','nv12','-bf','0']),
    '-b:v','5500k','-maxrate','6000k','-bufsize','11000k','-g',String(Math.round(p.fps*2))];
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
