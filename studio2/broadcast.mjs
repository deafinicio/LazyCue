import {spawn} from 'node:child_process';
import path from 'node:path';

export function destination(raw){
  if(typeof raw!=='string'||raw.length>4096||/[\s\\]/.test(raw))throw Error('RTMP / SRT URL');
  let url;
  try{url=new URL(raw)}catch{throw Error('RTMP / SRT URL')}
  if(!url.hostname||!['rtmp:','rtmps:','srt:'].includes(url.protocol))throw Error('RTMP / SRT URL');
  if(url.protocol==='srt:'&&(!url.port||url.searchParams.getAll('mode').some(v=>v!=='caller')))
    throw Error('SRT caller URL');
  return url.protocol==='srt:'?'mpegts':'flv';
}

export function broadcast(url,notify){
  const format=destination(url);
  const child=spawn(path.join(path.dirname(process.execPath),'encoder','ffmpeg.exe'),[
    '-nostdin','-loglevel','error','-f','matroska','-i','pipe:0',
    '-c:v','libx264','-preset','veryfast','-tune','zerolatency','-pix_fmt','yuv420p',
    '-b:v','5500k','-maxrate','6000k','-bufsize','11000k','-g','60',
    '-c:a','aac','-b:a','160k','-f',format,url
  ],{windowsHide:true,stdio:['pipe','ignore','ignore']});
  let stopped=false;
  function fail(){
    if(stopped)return;
    stopped=true;
    child.kill();
    notify('Stream stopped · REC continues');
  }
  child.on('error',fail);
  child.on('exit',fail);
  child.stdin.on('error',fail);
  return {
    push(bytes){
      if(stopped)return;
      if(child.stdin.writableLength+bytes.length>16000000)return fail();
      child.stdin.write(bytes);
    },
    stop(){
      stopped=true;
      child.stdin.end();
      setTimeout(()=>{if(child.exitCode===null)child.kill()},3000).unref();
    }
  };
}
