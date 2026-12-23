// Runs in an isolated --studio-test launch with Chromium's fake camera.
// Exercise getUserMedia -> actual offscreen compositor -> panel, not a DOM animation.
export async function testInput(panel,history,report,sleep){
  const run=js=>panel.webContents.executeJavaScript(js);
  async function profile(id){
    const changed=await run(`(async()=>{
      const mode=document.querySelector('#lc-profile'),apply=document.querySelector('#lc-apply');
      for(let i=0;i<60;i++){
        if(mode&&apply&&!apply.disabled){
          mode.value=${JSON.stringify(id)};
          if(!mode.value)return false;
          apply.click();
          return true;
        }
        await new Promise(resolve=>setTimeout(resolve,100));
      }
      return false;
    })()`);
    if(!changed)throw Error('Profile control unavailable '+id);
    for(let i=0;i<30;i++){
      await sleep(100);
      if(history.at(-1)?.profile===id)return;
    }
    throw Error('Profile not applied '+id);
  }
  await profile('1080p59.94');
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
  for(const [index,id] of ['1080p59.94','720p25','1080p59.94'].entries()){
    if(index)await profile(id);
    const start=history.length;
    let ok=false;
    for(let i=0;i<50;i++){
      await sleep(200);
      const samples=history.slice(start).filter(x=>x.profile===id&&x.inputs?.[0]?.path==='Track').slice(-3);
      if(samples.length<3)continue;
      const steady=samples.slice(-2);
      if(steady.every(x=>x.inputs[0].observedFps>=10&&x.renderFps>=10&&x.monitor?.fps>=10&&
          (index===1?x.inputs[0].rateLimited&&x.renderFps<29:!x.inputs[0].rateLimited&&x.fastFrames>0))){
        for(const s of steady)report('Synthetic input '+id+' · '+s.inputs[0].observedFps+' FPS · Render '+s.renderFps+' · Program '+s.monitor.fps+' · '+s.path);
        // Software-only build runners cannot reach the profile. Never hide it.
        const goal=index===1?25:60000/1001;
        const low=steady.filter(s=>s.renderFps<goal*0.97);
        if(low.length)report('WARN '+id+' below profile: Render '+low.map(s=>s.renderFps).join(', '));
        if(low.length&&process.argv.includes('--strict-fps'))throw Error('Render below profile at '+id);
        ok=true;
        break;
      }
    }
    if(!ok){
      report(JSON.stringify(history.slice(-3)));
      throw Error('Camera input did not reach Program at '+id);
    }
  }
  report('PASS CAMERA INPUT');
}
