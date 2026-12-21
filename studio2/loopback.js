// Executed only by the isolated Windows build test. Read the camera back
// through Chromium and verify orientation, channels, and actual source cuts.
(async()=>{
  const devices=await navigator.mediaDevices.enumerateDevices();
  const camera=devices.find(d=>d.kind==='videoinput' && d.label.includes('LazyCue Virtual Camera'));
  if(!camera)throw Error('Camera missing: '+devices.map(d=>d.label).join(','));
  const stream=await navigator.mediaDevices.getUserMedia({
    video:{deviceId:{exact:camera.deviceId},width:{ideal:1920},height:{ideal:1080}},audio:false
  });
  try{
    const v=document.createElement('video');
    v.srcObject=stream;
    v.muted=true;
    await v.play();
    if(v.videoWidth!==1920||v.videoHeight!==1080)throw Error("Expected 1080p camera");
    const canvas=document.createElement('canvas');
    canvas.width=160;
    canvas.height=90;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const sample=(x,y)=>[...ctx.getImageData(x,y,1,1).data].slice(0,3);
    async function until(test){
      for(let i=0;i<80;i++){
        await new Promise(r=>setTimeout(r,100));
        ctx.drawImage(v,0,0,160,90);
        if(test(sample(110,9),sample(130,9)))return;
      }
      throw Error('Unexpected pixels '+JSON.stringify([sample(110,9),sample(130,9)]));
    }
    await until(([r,g,b],[r2,g2,b2])=>r>150&&b<120&&b2>140&&r2<120);
    document.querySelector('#lc-input').value='black:';
    document.querySelector('#lc-take').click();
    await until((a,b)=>[...a,...b].every(x=>x<35));
    const title=await fetch('/api/action',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({type:'title.take',data:{name:'LazyCue Studio',role:'Camera test'}})});
    if(!title.ok)throw Error('Title command');
    await until(()=>{
      const pixels=ctx.getImageData(0,0,160,90).data;
      let bright=0;
      for(let i=0;i<pixels.length;i+=4)if(pixels[i]>80)bright++;
      return bright>10;
    });
    return 'DirectShow readback, CUT and title over black OK';
  }finally{stream.getTracks().forEach(t=>t.stop())}
})()
