// Runs in an isolated --studio-test launch with Chromium's fake camera.
// Exercise getUserMedia -> actual offscreen compositor -> panel, not a DOM animation.
export async function testInput(panel,history,report,sleep){
  const run=js=>panel.webContents.executeJavaScript(js);
  const selected=await run(`(async()=>{
    for(let i=0;i<80;i++){
      const source=document.querySelector('#lc-input option[value^="video:"]');
      if(source){
        source.parentElement.value=source.value;
        document.querySelector('#lc-take').click();
        return true;
      }
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    return false;
  })()`);
  if(!selected)throw Error('No synthetic camera input');
  for(let i=0;i<60;i++){
    await sleep(200);
    const samples=history.filter(x=>x.inputs?.[0]?.path==='Track').slice(-3);
    if(samples.length===3&&samples.slice(-2).every(x=>x.inputs[0].observedFps>=10&&x.renderFps>=10&&x.monitor?.fps>=10)){
      for(const s of samples)report('Synthetic input '+s.inputs[0].observedFps+' FPS · Render '+s.renderFps+' · Program '+s.monitor.fps+' · '+s.path);
      report('PASS CAMERA INPUT');
      return;
    }
  }
  report(JSON.stringify(history.slice(-3)));
  throw Error('Camera input did not reach Program');
}
