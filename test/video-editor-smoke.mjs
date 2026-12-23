import {chromium} from 'playwright';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {createOverlayServer} from '../server.mjs';
import {validateScene} from '../studio2/scenes.mjs';

const dataDir=fs.mkdtempSync(join(tmpdir(),'lc-editor-'));
let taken;
const server=createOverlayServer({desktopFrames:{takeScene:s=>{taken=s}},dataDir,port:0,host:'127.0.0.1'});
const {port}=await server.start();
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
try{
  const root='http://127.0.0.1:'+port;
  const context=await browser.newContext({viewport:{width:1366,height:768}});
  await context.addCookies([{name:'studio_session',value:server.desktopSession().split('=')[1],url:root}]);
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  page.setDefaultTimeout(5000);
  await page.exposeFunction('invoke',async(_,cmd,arg)=>{
    switch(cmd){
      case 'screens':return [];
      case 'folder':return 'New folder';
      case 'network':return arg?{port:arg,interfaces:[{name:'Wi-Fi',ip:'192.168.0.101'},{name:'Virtual',ip:'172.28.247.146'}],urls:['http://192.168.0.101:3000/control','http://172.28.247.146:3000/control']}:null;
      case 'invite':return {pin:'12345678',expires:Date.now()+120000,png:'data:,'};
      case 'state':return {profiles:[{width:1280,height:720,id:'720p25',fps:25}],selected:{width:1920,height:1080,id:'1080p30',fps:30}};
      case 'profile':return {width:1280,height:720,id:'720p25',fps:25};
      case 'frames':return {};
      case 'scenes':return server.sceneList();
      case 'save-scene':return server.editScene(arg.project,arg.id,validateScene(arg.scene));
      case 'rehearse-video':if(arg)validateScene(arg);break;
      case 'take-video':taken=validateScene(arg);break;
    }
  });
  const code=['audio-choice.js','scene-editor.cjs','panel.cjs'].map(f=>fs.readFileSync('studio2/'+f,'utf8')).join('\n');
  await page.addInitScript("if(window.top===window){let require=()=>({sharedTexture:{setSharedTextureReceiver:f=>window.receive=f},ipcRenderer:{on:(k,f)=>{((window.ipcOn??={})[k]??=[]).push(f)},send:(...args)=>window.ack=args,invoke:(...args)=>window.invoke(...args)}});"+code+'}');
  await page.goto(root+'/control');
  const visit=tab=>page.click('#nav [data-tab="'+tab+'"]');
  await page.waitForSelector('#nav [data-tab=audio]');
  for(const tab of await page.locator('#nav [data-tab]').evaluateAll(nodes=>nodes.map(n=>n.dataset.tab))){
    await visit(tab);
    await page.waitForFunction(tab=>document.body.dataset.workspace===tab,tab);
    await page.waitForTimeout(70);
    if(process.env.PANEL_TEST)await page.screenshot({path:'/tmp/test-'+tab+'.png'});
    assert.equal(await page.locator('#lc-lan').isVisible(),tab==='connect');
    assert.equal(await page.locator('#lc-profile').isVisible(),tab==='output');
    assert.equal(await page.locator('#lc-engine').isVisible(),tab==='output');
    assert.equal(await page.locator('#lc-perf').isVisible(),tab==='stats');
    assert.equal(await page.locator('#lc-phase').isVisible(),tab==='output');
    assert.equal(await page.locator('#lc-audio').isVisible(),tab==='audio');
    assert.equal(await page.locator('#lc-folder').isVisible(),tab==='record');
    assert.equal(await page.locator('#lc-pip').isVisible(),tab==='pip');
    const dup=await page.evaluate(()=>[...document.querySelectorAll('[id]')].filter(el=>document.getElementById(el.getAttribute('id'))!==el).map(el=>el.getAttribute('id')));
    assert.deepEqual(dup,[],tab);
  }
  await visit('stats');
  for(const [verdict,text] of [[{state:'ok',fps:30,goal:30},/^✓ .*30 FPS: .*30$/],
    [{state:'bad',reason:'rate',from:50,to:30},/^⚠ .*50.*30/],[{state:'bad',reason:'camera',fps:28.4,goal:30},/28\.4 \/ 30\.$/]]){
    await page.evaluate(verdict=>{for(const f of window.ipcOn.performance)f(null,{verdict,cpu:12,renderFps:59.9,renderMs:3,memoryMB:640,gpuProcessCPU:7,
      losses:0,directFrames:900,monitor:{enabled:true,fps:59.9,ms:4,max:9,skipped:0},inputs:[],
      clients:[{id:1,width:1920,height:1080,format:'RGB24',limit:30,requested:30,fps:30,unique:30,repeats:0,missed:0,black:0}]})},verdict);
    assert.match(await page.textContent('#lc-verdict'),text);
    if(process.env.PANEL_TEST&&verdict.state==='ok')await page.screenshot({path:process.env.PANEL_TEST+'-verdict.png'});
  }
  await visit('connect');
  await page.click('#lc-lan');
  await page.click('#lc-pair');
  await page.waitForSelector('#lc-net strong');
  await page.selectOption('#lc-interface','172.28.247.146');
  assert.equal(await page.locator('#lc-net strong').count(),0);
  await page.click('#lc-lan');
  await visit('audio');
  await page.waitForSelector('#lc-audio option:nth-child(2)',{state:'attached'});
  await page.selectOption('#lc-audio',{index:1});
  await page.click('#lc-test-audio');
  await page.waitForFunction(()=>document.querySelector('#lc-options meter').title.includes('Hz'));
  await visit('record');
  assert.equal(await page.getAttribute('#lc-test-audio','aria-pressed'),'false');
  await page.click('#lc-folder');
  await page.getByText('New folder',{exact:true}).waitFor();
  await visit('quick');
  assert.equal(await page.locator('#live-summary').isVisible(),false);
  assert.equal(await page.locator('#lc-input').isVisible(),false);
  assert.equal(await page.locator('.monitors .preview-card:visible').count(),2);

  await page.click('#nav [data-tab=output]');
  await page.selectOption('#lc-engine','compat');
  const rendered=await page.evaluate(async()=>{
    const source=document.createElement('canvas');
    source.width=1920;source.height=1080;
    const ctx=source.getContext('2d');
    const colors=['#1d52d3','#d32819','#2ab63f','#eee153'];
    for(let i=0;i<4;i++){
      ctx.fillStyle=colors[i];ctx.fillRect((i%2)*960,Math.floor(i/2)*540,960,540);
    }
    const frame=new VideoFrame(source,{timestamp:0});
    let released=0;
    await window.receive({importedSharedTexture:{getVideoFrame:()=>frame,release(){released++}}},17,640);
    const screen=document.querySelector('.program .lc-feed');
    const result=[[10,10],[629,10],[10,349],[629,349]].map(([x,y])=>
      [...screen.getContext('2d').getImageData(x,y,1,1).data]);
    return [released,frame.codedWidth,screen.width,screen.height,result,window.ack];
  });
  assert.deepEqual(rendered,[1,0,640,360,[
    [29,82,211,255],[211,40,25,255],[42,182,63,255],[238,225,83,255]
  ],['monitor-drawn',17,true]]);
  await page.selectOption('#lc-profile','720p25');
  await page.click('#lc-apply');
  await page.waitForFunction(()=>document.body.dataset.studioOutput?.includes('25 FPS'));
  await page.click('#nav [data-tab=scenes]');
  const click=pattern=>page.locator('#vs button').filter({hasText:pattern}).first().click();
  await page.waitForSelector('#vs select option',{state:'attached'});
  await click(/Відеосцена|Video scene/);
  await page.fill('#vs input[maxlength="80"]','Studio demo');
  await click(/Джерело|Source/);
  await page.locator('#vs select').last().selectOption('black:');
  await click(/Джерело|Source/);
  const rect=await page.locator('#vs-box').boundingBox();
  assert.ok(rect.width>100);
  await page.mouse.move(rect.x+rect.width*.8,rect.y+rect.height*.8);
  await page.mouse.down();await page.mouse.move(rect.x+rect.width*.7,rect.y+rect.height*.7);await page.mouse.up();
  assert.ok(Number(await page.inputValue('#vs [data-field=x]'))<1200);
  const field=k=>page.locator('#vs [data-field='+k+']');
  const change=async(el,value)=>{await el.fill(String(value));await el.blur()};
  const group=page.locator('#vs input[maxlength="40"]');
  const layers=page.locator('#vs .vs-layer');
  await change(group,'pair');
  await layers.last().click();
  await change(group,'pair');
  const start=Number(await field('x').inputValue());
  await change(field('x'),start+35);
  await click(/^Закріпити$|^Lock$/);
  assert.ok(await field('x').isDisabled());
  await layers.first().click();
  const x=Number(await field('x').inputValue());
  await change(field('x'),x+60);
  assert.equal(Number(await field('x').inputValue()),x);
  await layers.last().click();
  await click(/Відкріпити|Unlock/);
  await change(field('x'),start);
  await layers.first().click();
  assert.equal(Number(await field('x').inputValue()),x-35);
  await change(field('left'),95);
  await change(field('right'),25);
  assert.equal(await field('right').inputValue(),'4');
  await change(field('left'),0);
  await change(field('right'),0);
  await page.fill('#vs [data-field=angle]','35');
  await page.locator('#vs [data-field=angle]').blur();
  await click(/^Зберегти$|^Save$/);
  await page.waitForFunction(()=>document.querySelector('#vs select').options.length===2);
  assert.equal(taken,undefined);
  const [scene]=server.sceneList().scenes;
  assert.equal(scene.layers[1].angle,35);
  await click(/В ефір|Take/);
  assert.equal(taken.name,scene.name);
  await page.click('#nav [data-tab=quick]');
  await page.waitForSelector('#vs-box',{state:'detached'});
  await page.click('#configure');
  await page.click('[data-pad="0"]');
  await page.waitForSelector('#pad-action option:has-text("Studio demo")',{state:'attached'});
  await page.selectOption('#pad-action',{label:'Studio demo'});
  await page.click('#pad-save');
  await page.waitForSelector('#pad-save',{state:'detached'});
  assert.equal(server.getState().pads[0].type,'video.take');
  const action=async(type,data)=>page.evaluate(async a=>{
    const r=await fetch('/api/action',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(a)});
    if(!r.ok)throw Error(await r.text());
    return (await r.json()).state;
  },{type,data});
  const state=await action('deck.save',{index:0,label:'Scene',key:'',midi:'',type:'video.take',data:{id:scene.id},color:'#abcdef'});
  assert.deepEqual(state.videoCatalog,[{name:scene.name,id:scene.id}]);
  assert.equal(state.videoScenes,undefined);
  taken=null;
  const mobile=await browser.newContext({viewport:{width:375,height:812},isMobile:true,hasTouch:true});
  const phone=await mobile.newPage();
  phone.setDefaultTimeout(6000);
  const invitation=server.invite();
  await phone.goto(root+'/control?panel=quick&remote=1#token='+invitation.key);
  await phone.waitForSelector('#pad-grid button');
  assert.equal(await phone.evaluate(()=>location.hash),'');
  assert.ok(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await mobile.close();
  const operator=await browser.newContext();
  const auth=await operator.request.post(root+'/api/auth',{data:{token:server.secrets.control}});
  assert.ok(auth.ok());
  const fire=await operator.request.post(root+'/api/action',{data:{type:'deck.fire',data:{index:0,deckVersion:state.deckVersion}}});
  assert.ok(fire.ok());
  assert.equal((await fire.json()).state.videoScenes,undefined);
  await operator.close();
  assert.equal(taken.id,scene.id);
  await action('project.new',{name:'Blank'});
  assert.equal(server.sceneList().scenes.length,0);
  await action('project.load',{id:'main'});
  assert.equal(server.sceneList().scenes[0].id,scene.id);
  assert.deepEqual(errors,[]);
  console.log('Video editor, pointer move, save, Take, Quick Control and projects passed');
}finally{
  await browser.close();await server.close();fs.rmSync(dataDir,{recursive:true,force:true});
}
