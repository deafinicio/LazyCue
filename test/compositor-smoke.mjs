import {chromium} from 'playwright';
import fs from 'node:fs';
import assert from 'node:assert/strict';

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try{
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.addScriptTag({content:"const require=()=>({ipcRenderer:{on(){}}});"+fs.readFileSync('studio2/program.cjs','utf8')});
  const result=await page.evaluate(async()=>{
    const constraints=[],sources=[],calls=[],handlers={},responses=new Map();
    const hardware=async({video})=>{
      const id=video.deviceId.exact;
      calls.push(id);
      if(id==='missing')throw Error('unplugged');
      const canvas=document.createElement('canvas');
      canvas.width=160;canvas.height=90;
      const ctx=canvas.getContext('2d');
      const stream=canvas.captureStream(20);
      stream.getVideoTracks()[0].applyConstraints=async c=>{constraints.push(c)};
      sources.push({canvas,stream});
      ctx.fillStyle=id;
      ctx.fillRect(0,0,160,90);
      return stream;
    };
    Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:hardware}});
    let preview;
    compositor({on:(k,handler)=>handlers[k]=handler,send:(k,payload)=>{
      if(k==='scene-result')responses.get(payload.token)(payload.ok);
      if(k==='clean')preview=payload;
    }});
    const {port1,port2}=new MessageChannel();
    handlers['rehearsal-port']({ports:[port1]});
    let draftPixel;
    port2.onmessage=({data})=>{
      const test=document.createElement('canvas').getContext('2d');
      test.drawImage(data,0,0,160,90);
      draftPixel=test.getImageData(120,45,1,1).data[2];
      data.close();
      port2.postMessage({drawn:true});
    };
    port2.postMessage({show:true});
    let surface=document.body.firstChild;
    const pixel=(x=960)=>[...surface.getContext('2d').getImageData(x,540,1,1).data].slice(0,3);
    const layer={x:0,y:0,w:1920,h:1080,kind:'video',id:'red',left:0,right:0,top:0,bottom:0,
      opacity:100,brightness:100,contrast:100,saturation:100,blur:0,angle:0,fit:'stretch'};
    let token=0;
    function send(slot,layers,transition='cut'){
      const scene=layers?{name:'Test',layers,transition,duration:150}:null;
      return new Promise(resolve=>{
        responses.set(++token,resolve);
        handlers.composition(null,{slot,scene,token});
      });
    }
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    const first=await send('live',[layer]);
    const blue={...layer,id:'blue',x:960,w:960};
    await send('draft',[layer,blue]);
    await wait(350);
    const before=pixel(1500);
    const local=draftPixel;
    handlers['preview-snapshot']();
    for(let n=0;n<30&&!preview;++n)await wait(20);
    const bitmap=await createImageBitmap(new Blob([preview],{type:'image/jpeg'}));
    const ctx=document.createElement('canvas').getContext('2d');
    ctx.drawImage(bitmap,500,180,1,1,0,0,1,1);
    const proof=ctx.getImageData(0,0,1,1).data[2];
    await send('live',[layer,blue],'wipe');
    await wait(350);
    const after=[pixel(100),pixel(1500)];
    const failure=await send('live',[{...layer,id:'missing'}]);
    const preserved=pixel(1500);
    await send('draft',null);
    await send('live',[{...layer,brightness:0}],'fade');
    await wait(350);
    const filtered=pixel();
    handlers.profile(null,{width:1280,height:720,fps:25});
    surface=document.body.firstChild;
    const dimensions=[surface.width,surface.height];
    handlers.adjust(null,{kind:'video',id:'red',brightness:100});
    const scenePixel=pixel();
    handlers.input(null,{kind:'video',id:'red'});
    const livePixel=pixel();
    handlers.adjust(null,{kind:'video',id:'red',brightness:0});
    const adjusted=pixel();
    handlers.adjust(null,{kind:'video',id:'red',brightness:100});
    handlers.signal(null,'slate');
    sources[0].stream.getVideoTracks()[0].onended();
    const reserve=pixel(15);
    await send('live',[{...layer,kind:'motion'}]);
    const moving=surface.toDataURL();
    await wait(180);
    const moved=moving!==surface.toDataURL();
    await send('live',[{...layer,kind:'black'}]);
    return {reserve,moved,local,constraints,dimensions,scenePixel,livePixel,adjusted,first,before,proof,after,failure,preserved,calls,filtered,released:sources.every(s=>!s.stream.active)};
  });
  assert.deepEqual(errors,[]);
  assert.ok(result.moved);
  assert.deepEqual(result.reserve,[17,21,30]);
  assert.deepEqual(result.dimensions,[1280,720]);
  assert.deepEqual(result.constraints,[{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:25,max:25}}]);
  assert.deepEqual(result.scenePixel,[0,0,0]);
  assert.deepEqual(result.livePixel,[255,0,0]);
  assert.deepEqual(result.adjusted,[0,0,0]);
  assert.equal(result.first,true);
  assert.deepEqual(result.before,[255,0,0]);
  assert.ok(result.proof>240);
  assert.ok(result.local>240);
  assert.deepEqual(result.after,[[255,0,0],[0,0,255]]);
  assert.equal(result.failure,false);
  assert.deepEqual(result.preserved,[0,0,255]);
  assert.deepEqual(result.filtered,[0,0,0]);
  assert.deepEqual(result.calls,['red','blue','missing']);
  assert.ok(result.released);
  console.log('Independent preview, two cameras, wipe, fade, filters, failed Take and device release passed');
}finally{await browser.close()}
