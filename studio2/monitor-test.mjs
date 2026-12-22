// Only invoked by --studio-test. Sample the actual two panel canvases. The
// marker is in the final DOM composition, so Rehearsal must never see it.
export async function testMonitor(program,panel,report){
  const run=js=>panel.webContents.executeJavaScript(js);
  const source=js=>program.webContents.executeJavaScript(js);
  const ready=await run(`(async()=>{
    const read=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    window.readFeed=(selector,x=.5,y=.25)=>{
      const feed=document.querySelector(selector+' .lc-feed');
      read.drawImage(feed,Math.floor(feed.width*x),Math.floor(feed.height*y),1,1,0,0,1,1);
      return [...read.getImageData(0,0,1,1).data].slice(0,3);
    };
    for(let i=0;i<40;i++){
      if(['.program','.rehearsal'].every(s=>{
        const [r,g,b]=readFeed(s,.69,.1);
        return r>150&&b<120&&g<130;
      }))return true;
      await new Promise(resolve=>setTimeout(resolve,50));
    }
    return [readFeed('.program',.69,.1),readFeed('.rehearsal',.69,.1),document.visibilityState];
  })()`);
  if(ready!==true)throw Error('Missing monitor bars '+JSON.stringify(ready));
  report('Program and Rehearsal bars OK');
  await run(`(async()=>{
    const camera=(await navigator.mediaDevices.enumerateDevices()).find(d=>d.kind==='videoinput'&&d.label.includes('LazyCue Virtual Camera 3 Alpha'));
    window.monitorStream=await navigator.mediaDevices.getUserMedia({
      video:{deviceId:{exact:camera.deviceId},width:{exact:1280},height:{exact:720}},audio:false
    });
    return true;
  })()`);
  try{
    await source(`(()=>{
      const marker=document.createElement('canvas');
      marker.width=1280;marker.height=720;
      marker.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:2147483647';
      document.body.append(marker);
      const ctx=marker.getContext('2d',{alpha:false});
      const times=[];
      let token;
      function step(){
        const id=times.length;
        times.push(performance.timeOrigin+performance.now());
        ctx.fillStyle='rgb('+id+',17,221)';
        ctx.fillRect(0,0,1280,720);
        ctx.fillStyle='white';ctx.fillRect((id*25)%1280,360,50,360);
        if(id<249)token=requestAnimationFrame(step);
      }
      window.endProbe=()=>{cancelAnimationFrame(token);marker.remove();return times};
      requestAnimationFrame(step);
    })()`);
    const result=await run(`(async()=>{
      const seen=[],start=performance.now();
      let leaked=false;
      while(performance.now()-start<2600){
        await new Promise(resolve=>requestAnimationFrame(resolve));
        const [id,g,b]=readFeed('.program');
        if(g===17&&b===221&&id!==seen.at(-1)?.id)
          seen.push({id,time:performance.timeOrigin+performance.now()});
        const [,green,blue]=readFeed('.rehearsal');
        if(green===17&&blue===221)leaked=true;
      }
      return {seen,leaked};
    })()`);
    const times=await source('window.endProbe()');
    const {seen,leaked}=result;
    const elapsed=seen.at(-1)?.time-seen[0]?.time;
    const rate=(seen.length-1)*1000/elapsed;
    const ages=seen.map(x=>x.time-times[x.id]).sort((a,b)=>a-b);
    const percentile=p=>Math.round(ages[Math.floor(p*ages.length)]);
    report('Program motion with DirectShow open: '+seen.length+' unique in '+Math.round(elapsed)+
      ' ms, '+rate.toFixed(1)+' fps, marker to panel readback median '+percentile(.5)+' ms, p95 '+percentile(.95)+' ms');
    if(leaked||elapsed<1800||!(rate>11)||!ages.every(Number.isFinite)||
       seen.some((x,i)=>i&&x.id<=seen[i-1].id))throw Error('Program motion or isolation failed');
  }finally{
    await run('monitorStream.getTracks().forEach(t=>t.stop())');
  }
}
