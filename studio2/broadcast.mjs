import {spawn} from 'node:child_process';
import path from 'node:path';

export function destination(raw){
  if(typeof raw!=="string"||raw.includes("\0")||raw.length>4096||/[\s\\]/.test(raw))throw Error('RTMP / SRT URL');
  let url;
  try{url=new URL(raw)}catch{throw Error('RTMP / SRT URL')}
  if(!url.hostname||!['rtmp:','rtmps:','srt:'].includes(url.protocol))throw Error('RTMP / SRT URL');
  if(url.protocol==='srt:'&&(!url.port||url.searchParams.getAll('mode').some(v=>v!=='caller')))
    throw Error('SRT caller URL');
  return url.protocol==='srt:'?'mpegts':'flv';
}

// Never expose FFmpeg output. It may contain an entire URL or a bare key.
export function reasonFor(text){
  if(/unauthorized|forbidden|access denied|authentication failed|badname|invalid stream key|\b40[13]\b/i.test(text))return 'auth';
  if(/resolve hostname|name resolution|name or service not known|no such host|nodename nor servname/i.test(text))return 'dns';
  if(/certificate|tls handshake|ssl error/i.test(text))return 'tls';
  if(/timed out|timeout/i.test(text))return 'timeout';
  if(/connection refused|network is unreachable|connection reset|broken pipe|failed to connect/i.test(text))return 'network';
  if(/unknown encoder|error opening encoder|encoder not found/i.test(text))return 'encoder';
  return 'unknown';
}

export function broadcast(url,notify,launch=spawn){
  const format=destination(url);
  const child=launch(path.join(path.dirname(process.execPath),'encoder','ffmpeg.exe'),[
    '-nostdin','-loglevel','error','-f','matroska','-i','pipe:0',
    '-c:v','libx264','-preset','veryfast','-tune','zerolatency','-pix_fmt','yuv420p',
    '-b:v','5500k','-maxrate','6000k','-bufsize','11000k','-g','60',
    '-c:a','aac','-b:a','160k','-f',format,url
  ],{windowsHide:true,stdio:['pipe','ignore','pipe']});
  let stopped=false,blocked=false,tail='',queued=0,deadline;
  const queue=[];
  const limit=16*1024*1024;
  child.stderr.setEncoding('utf8');
  child.stderr.on('data',part=>{tail=(tail+part).slice(-2048)});
  function fail(reason){
    if(stopped)return;
    stopped=true;
    clearTimeout(deadline);
    queue.length=0;
    child.kill();
    notify(reason||reasonFor(tail));
  }
  child.on('error',()=>fail('encoder'));
  child.on('close',()=>fail());
  child.stdin.on('error',()=>{
    // Allow pending stderr to arrive before classifying a closed pipe.
    if(!stopped)setTimeout(()=>fail(),200).unref();
  });
  function write(bytes){
    blocked=!child.stdin.write(bytes);
    if(blocked)deadline=setTimeout(()=>fail('timeout'),15000).unref();
  }
  child.stdin.on('drain',()=>{
    clearTimeout(deadline);
    blocked=false;
    while(!stopped&&!blocked&&queue.length){
      const bytes=queue.shift();
      queued-=bytes.length;
      write(bytes);
    }
  });
  return {
    push(bytes){
      if(stopped)return;
      if(queued+child.stdin.writableLength+bytes.length>limit)return fail('backlog');
      if(!blocked)return write(bytes);
      queued+=bytes.length;
      queue.push(bytes);
    },
    stop(){
      if(stopped)return;
      stopped=true;
      clearTimeout(deadline);
      for(const bytes of queue)child.stdin.write(bytes);
      queue.length=0;
      child.stdin.end();
      setTimeout(()=>{if(child.exitCode===null)child.kill()},3000).unref();
    }
  };
}
