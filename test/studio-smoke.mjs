import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createOverlayServer} from '../server.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {WebSocketServer,WebSocket} from 'ws';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'studio-'));
const app=createOverlayServer({dataDir:dir,host:'127.0.0.1',port:0});
const base='http://127.0.0.1:'+(await app.start()).port;
const obs=new WebSocketServer({host:'127.0.0.1',port:0});
obs.on('connection',ws=>{
 const send=(op,d)=>ws.send(JSON.stringify({op,d}));
 send(0,{});
 ws.on('message',data=>{
 const {op,d}=JSON.parse(data);
 if(op===1)send(2,{});
 else if(op===3)send(5,{eventType:'InputVolumeMeters',eventData:{inputs:[{inputName:'ATEM',inputLevelsMul:[[0,0.5,0]]}]}});
 else send(7,{requestId:d.requestId,requestStatus:{result:true},responseData:d.requestType==='GetSourceScreenshot'?{imageData:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXioAAAAASUVORK5CYII='}:{currentProgramSceneName:'Test'}});
 });
});
const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||undefined,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
try{
 const errors=[];
 async function open(){
 const page=await browser.newPage({viewport:{width:1440,height:960}});
 page.setDefaultTimeout(9500);page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
 await page.goto(base+'/control?lang=en#token='+app.secrets.control);
 await page.locator('#slate-form').waitFor();return page;
 }
 const a=await open(),b=await open();
 const tab=(p,k)=>p.click('[data-tab='+k+']');
 await tab(a,'canvas');await a.click('#add-text');
 await a.fill('[data-field=value]','Live test');
 assert.equal(app.getState().live.design,undefined);
 const media=await a.request.post(base+'/api/media',{data:{ext:'json',encoded:Buffer.from(JSON.stringify({v:'5.5.0',fr:25,ip:0,op:100,w:320,h:200,layers:[]})).toString('base64')}});
 assert.ok(media.ok());
 const player=await a.request.get(base+'/lottie-light.js');assert.ok(player.ok());
 const unauthorized=await (await browser.newPage()).request.get(base+'/api/monitor/frame?source=@program');
 assert.equal(unauthorized.status(),401);
 await a.click('#take-design');
 const output=b.frameLocator('#preview');
 await output.getByText('Live test').waitFor();
 await a.click('#pin-pad');await a.click('#pad-key');await a.keyboard.press('F8');
 await a.click('#pad-save');await tab(b,'quick');await b.locator('[data-pad="12"]').waitFor();
 await b.click('[data-pad="10"]');await output.getByText('Live test').waitFor({state:'detached'});
 await b.keyboard.press('F8');await output.getByText('Live test').waitFor();
 await b.click('[data-pad="2"]');await output.locator('.timer-box').waitFor();
 await tab(a,'timer');await a.click('#native-box summary');
 const bounds=await a.locator('.rehearsal .preview-wrap').boundingBox();
 await a.mouse.move(bounds.x+90,bounds.y+80);await a.mouse.down();await a.mouse.move(bounds.x+50,bounds.y+130);await a.mouse.up();
 assert.ok(+await a.inputValue('[data-pose=x]')<0);
 await a.click('#apply-placement');
 await output.locator('#timer-layer[style*="translate(-"]').waitFor();
 await tab(a,'quick');
 const headers={Authorization:'Bearer '+fs.readFileSync(path.join(dir,'deck.key'),'utf8'),'Content-Type':'application/json'};
 assert.equal((await fetch(base+'/api/deck',{method:'POST',headers,body:'{"pad":4}'})).status,200);
 await output.locator('.timer-box').waitFor({state:'detached'});
 await new Promise((ok,no)=>{
 const ws=new WebSocket(base.replace('http:','ws:')+'/api/deck',{headers});
 ws.on('open',()=>ws.send('{"pad":3}'));ws.on('error',no);ws.on('message',m=>{ws.close();JSON.parse(m).ok?ok():no(Error('ws'))});
 });
 await output.locator('.timer-box').waitFor();
 await a.request.post(base+'/api/obs/connect',{data:{port:obs.address().port}});
 await tab(b,'monitor');await b.check('#audio-bars');await b.locator('.ol-meters').getByText(/ATEM.*-6 dB/).waitFor();await b.uncheck('#audio-bars');await b.selectOption('#feed1','@program');await b.click('#start-return');
 await b.locator('.program.returning,.program .returning').first().waitFor();
 await tab(a,'monitor');await a.click('#camera-list');await a.locator('#camera-id option').first().waitFor({state:'attached'});await a.click('#send-camera');
 await b.selectOption('#feed1','@rtc');await b.click('#start-return');
 await b.waitForFunction(()=>document.querySelector('.program video').videoWidth>0,null,{timeout:16000});
 await a.click('#send-camera');
 assert.deepEqual(errors,[]);
 console.log('Draft isolation, shared deck, hotkeys, HTTP, WebSocket, mock OBS and WebRTC video OK');
}finally{await browser.close();obs.close();await app.close();fs.rmSync(dir,{recursive:true,force:true})}
