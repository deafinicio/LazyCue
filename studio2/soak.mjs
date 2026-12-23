import {setTimeout as sleep} from 'node:timers/promises';

// Isolated desktop test. Camera clients must be closed before testing.
export async function soak(run,output,report,minutes){
  await run(`(async()=>{
    const device=(await navigator.mediaDevices.enumerateDevices()).find(d=>d.label.includes('LazyCue Virtual Camera 3 Alpha')&&!d.label.includes('MF'));
    if(!device)throw Error('Camera not installed');
    document.querySelector('#lc-input').value='motion:';
    document.querySelector('#lc-take').click();
    const video=window.soakVideo=document.createElement('video');
    video.srcObject=await navigator.mediaDevices.getUserMedia({audio:false,video:{deviceId:{exact:device.deviceId},width:1280,height:720}});
    video.muted=true;
    await video.play();
  })()`);
  try{
    const end=performance.now()+minutes*60000;
    let previous=0,first=true;
    while(performance.now()<end){
      const start=performance.now(),reads=output.sent,repeats=output.repeated;
      await sleep(5000);
      const count=await run('window.soakVideo.getVideoPlaybackQuality().totalVideoFrames');
      const fresh=output.sent-reads-(output.repeated-repeats);
      report(JSON.stringify({time:new Date().toISOString(),client:count-previous,fresh,
        elapsedMs:Math.round(performance.now()-start),rss:process.memoryUsage().rss,missed:output.dropped}));
      if(count<=previous||fresh<1||!output.active)throw Error('Camera stalled');
      // Allow start-up in the first sample, then require the selected rate.
      const rate=fresh*1000/(performance.now()-start);
      if(!first&&rate<output.profile.fps*0.95)throw Error('Camera below profile: '+rate.toFixed(1)+' of '+output.profile.fps.toFixed(2)+' new FPS');
      first=false;
      previous=count;
    }
  }finally{await run('window.soakVideo.srcObject.getTracks().forEach(t=>t.stop())')}
}
