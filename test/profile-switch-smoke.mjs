import {chromium} from 'playwright';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--use-fake-device-for-media-stream=fps=60','--use-fake-ui-for-media-stream']});
try{
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://127.0.0.1:9999/**',route=>route.fulfill({contentType:'text/html',body:'<body></body>'}));
  await page.goto('http://127.0.0.1:9999/');
  await page.addScriptTag({content:'const require=()=>({ipcRenderer:{on(){}}});'+fs.readFileSync('studio2/program.cjs','utf8')});
  const result=await page.evaluate(async()=>{
    const events={},samples=[],failures=[];
    let opens=0,changes=0,track,preview=0;
    const open=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia=async options=>{
      opens++;
      const stream=await open(options);
      track=stream.getVideoTracks()[0];
      const apply=track.applyConstraints.bind(track);
      track.applyConstraints=opts=>{changes++;return apply(opts)};
      return stream;
    };
    compositor({on:(k,fn)=>events[k]=fn,send:(k,p)=>{
      if(k==='source-info'&&p.error)failures.push(p.error);
      if(k==='pipeline')samples.push(p);
    }});
    const {port1,port2}=new MessageChannel();
    events['rehearsal-port']({ports:[port1]});
    port2.onmessage=({data})=>{preview++;data.close();port2.postMessage({drawn:true})};
    port2.postMessage({show:true});
    async function phase(width,height,fps,start=false){
      events.profile(null,{width,height,fps});
      if(start)events.input(null,{kind:'video',id:''});
      const initial=samples.length;
      for(let n=0;n<80&&samples.length<initial+3;n++)await new Promise(r=>setTimeout(r,100));
      const s=samples.at(-1),canvas=document.body.firstChild;
      return {size:[canvas.width,canvas.height],input:s.inputs[0]?.observedFps,limited:s.inputs[0]?.rateLimited,render:s.renderFps,ms:s.renderMs,fast:s.fastFrames};
    }
    const before=await phase(1920,1080,60000/1001,true);
    const small=await phase(1280,720,25);
    const after=await phase(1920,1080,60000/1001);
    events.input(null,{kind:'bars',id:''});
    await new Promise(r=>setTimeout(r,100));
    return {before,small,after,failures,opens,changes,preview,ended:track.readyState==='ended'};
  });
  console.log(result);
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.failures,[]);
  assert.equal(result.opens,1);
  assert.equal(result.changes,0);
  assert.equal(result.ended,true);
  assert.ok(result.preview>10);
  for(const p of [result.before,result.after]){
    assert.deepEqual(p.size,[1920,1080]);
    assert.ok(p.fast>5&&p.render>5&&!p.limited);
  }
  assert.deepEqual(result.small.size,[1280,720]);
  assert.ok(result.small.limited&&result.small.render>5&&result.small.render<28);
}finally{await browser.close()}
