import {chromium} from 'playwright';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const preload=fs.readFileSync('studio2/program.cjs','utf8');
try{
  for(const mode of ['throttled','direct','unsupported','slow']){
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.addScriptTag({content:'const require=()=>({ipcRenderer:{on(){}}});'+preload});
    const stats=await page.evaluate(async mode=>{
      const events={},samples=[],failures=[];
      document.body.innerHTML='<div id="stage" data-cue="clip"><div id="slate-layer"><video></video></div></div>';
      const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
      const source=document.createElement('canvas');
      source.width=320;source.height=180;
      const ctx=source.getContext('2d',{alpha:false});
      let n=0,opens=0;
      function paint(){
        ctx.fillStyle='rgb('+((++n*7)%255)+',110,40)';
        ctx.fillRect(0,0,320,180);
      }
      const stream=source.captureStream(30);
      const clock=setInterval(paint,mode==='slow'?1000:33);
      Object.defineProperty(navigator,'mediaDevices',{value:{async getUserMedia(){opens++;return stream}}});
      if(mode==='throttled'||mode==='direct'){
        // Emulate a hidden playback element whose presentation clock
        // advances just once per second despite a moving camera track.
        HTMLVideoElement.prototype.requestVideoFrameCallback=function(cb){
          return setTimeout(()=>cb(performance.now()),1000);
        };
        HTMLVideoElement.prototype.cancelVideoFrameCallback=id=>clearTimeout(id);
        Object.defineProperty(HTMLVideoElement.prototype,'currentTime',{get:()=>0});
      }
      if(mode==='unsupported')window.MediaStreamTrackProcessor=class{constructor(){throw Error('Unavailable')}};
      compositor({on:(key,fn)=>events[key]=fn,send:(key,p)=>{
        if(key==='pipeline')samples.push(p);
        if(key==='source-info'&&p.error)failures.push(p.error);
      }});
      events['capture-mode']?.(null,mode==='throttled'?'video':'auto');
      events.profile(null,{width:1280,height:720,fps:30});
      events.input(null,{kind:'video',id:'camera'});
      await wait(80);paint();
      const surface=document.body.firstChild.getContext('2d');
      const colours=new Set();
      for(let i=0;i<52;++i){
        await wait(45);
        const [r,g]=surface.getImageData(640,360,1,1).data;
        if(Math.abs(g-110)<6)colours.add(r);
      }
      clearInterval(clock);
      events.input(null,{kind:'bars',id:''});
      await wait(40);
      const last=samples.at(-1);
      return {mode,opens,active:stream.active,changes:colours.size,failures,
        render:last?.renderFps,cue:last?.cue,playback:last?.playback,...last?.inputs?.[0]};
    },mode);
    console.log(stats);
    assert.deepEqual(errors,[]);
    assert.deepEqual(stats.failures,[]);
    assert.equal(stats.active,false);
    assert.equal(stats.opens,1);
    assert.equal(stats.cue,'clip');
    assert.deepEqual(stats.playback,{total:0,dropped:0,paused:true,readyState:0});
    if(mode==='direct'){
      assert.equal(stats.path,'Track');
      assert.ok(stats.changes>=12&&stats.render>10&&stats.observedFps>10);
    }else if(mode==='unsupported'){
      assert.equal(stats.path,'Video (fallback)');assert.ok(stats.changes>8);
    }else{
      assert.ok(stats.changes>0&&stats.changes<=5);
      assert.ok(stats.render<5&&stats.slow);
    }
    await page.close();
  }
}finally{await browser.close()}
