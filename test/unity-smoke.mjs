// Windows uses this host and the token link printed on its ready line.
// Only synthetic OBS frames and simulated switcher/mixer status are used.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import {WebSocketServer} from 'ws';

const dir=fs.mkdtempSync(path.join(os.tmpdir(),'unity-'));
const file=path.join(dir,'connections.json');
const portProbe=net.createServer().listen(0,'127.0.0.1');
await once(portProbe,'listening');
const port=portProbe.address().port;
await new Promise(resolve=>portProbe.close(resolve));
const obs=new WebSocketServer({host:'127.0.0.1',port:0});
await once(obs,'listening');
obs.on('connection',ws=>{
  const send=(op,d)=>ws.send(JSON.stringify({op,d}));
  send(0,{});
  ws.on('message',data=>{
    const {op,d}=JSON.parse(data);
    if(op===1)return send(2,{});
    if(op!==6)return;
    const responseData=d.requestType==='GetSourceScreenshot'?{imageData:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXioAAAAASUVORK5CYII='}:{sceneName:'Test'};
    send(7,{requestId:d.requestId,requestStatus:{result:true},responseData});
  });
});
fs.writeFileSync(file,JSON.stringify({atem:'invalid',rode:{mix:999},obs:{port:obs.address().port,auto:true,reconnect:false}}));
const child=spawn(process.execPath,['windows/host.mjs',dir,String(port)]);
let browser;
const errors=[];
try{
  const lines=createInterface({input:child.stdout});
  const [ready]=await once(lines,'line',{signal:AbortSignal.timeout(8000)});
  assert.ok(ready.startsWith('ready '));
  const base='http://127.0.0.1:'+port;
  browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||undefined});
  const open=async(remote=false)=>{
    const page=await browser.newPage({viewport:remote?{width:360,height:780}:{width:1366,height:768}});
    page.setDefaultTimeout(6000);page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'/control?lang=en&panel='+(remote?'quick&remote=1':'connect')+'#token='+ready.split(' ')[1]);
    await page.locator(remote?'[data-pad="0"]':'#atem-ip').waitFor();
    return page;
  };
  const p=await open(),phone=await open(true);
  const tab=k=>p.click('[data-tab='+k+']');
  await p.getByText('● ON',{exact:true}).waitFor();
  assert.equal(await p.isChecked('#atem-auto'),false);
  assert.equal(await p.isChecked('#obs-auto'),true);
  assert.equal(await p.isChecked('#rode-auto'),false);
  for(const id of ['#atem-reconnect','#rode-reconnect','#obs-form [name=reconnect]']){
    const saved=p.waitForResponse(r=>r.url().endsWith('/api/connections'));
    await p.check(id);assert.equal((await saved).status(),200);
  }
  await p.reload();
  for(const id of ['#atem-reconnect','#rode-reconnect','#obs-form [name=reconnect]'])assert.ok(await p.isChecked(id));
  assert.doesNotMatch(fs.readFileSync(file,'utf8'),/password/);
  if(await p.locator('#qr-open').count()){
    await p.click('#qr-open');await p.locator('#lan-qr[src^="data:image/png"]').waitFor();
    assert.match(await p.getAttribute('#remote-url','href'),/panel=quick&remote=1&lang=en/);
  }
  await tab('timer');
  await p.check('#timer-form [name=autoHide]');
  await p.reload();await tab('timer');
  assert.ok(await p.isChecked('#timer-form [name=autoHide]'));
  await tab('monitor');
  await p.selectOption('#feed0','@preview');await p.selectOption('#feed1','@program');await p.click('#start-return');
  await p.locator('.rehearsal .returning img').waitFor();await p.locator('.program .returning img').waitFor();
  await tab('effects');
  for(const kind of ['arrow','focus']){
    await p.selectOption('#effect-form [name=kind]',kind);
    // Click before the debounced graphic has been drawn. The UI already
    // knows which tool owns the point, even if an older draft is still visible.
    const frame=await p.locator('#proof-frame').boundingBox();
    await p.mouse.click(frame.x+frame.width*.3,frame.y+frame.height*.65);
    await p.waitForFunction(()=>Math.abs(+document.querySelector('#effect-form [name=x]').value-30)<=1);
    await p.frameLocator('#proof-frame').locator('.cue-'+kind).waitFor();
    const schemes=await p.locator('#proof-frame').evaluate(el=>[
      getComputedStyle(el).colorScheme,
      el.contentWindow.getComputedStyle(el.contentDocument.documentElement).colorScheme
    ]);
    assert.deepEqual(schemes,['light','light']);
    const taken=p.waitForResponse(r=>r.url().endsWith('/api/action'));
    await p.click('button[form=effect-form]');await taken;
    const live=(await (await p.request.get(base+'/api/state')).json()).state.live;
    assert.equal(live.effect.kind,kind);assert.ok(Math.abs(live.effect.y-65)<=1);
    await p.frameLocator('#preview').locator('#effect-layer svg').first().waitFor({state:'attached'});
    assert.equal(await p.locator('.returning img:visible').count(),2);
  }
  const commands=[];
  const fake={
    atem:{status:'ready',inputs:[{id:1,name:'Wide'},{id:2,name:'Side'}],program:1,preview:2,styles:[0,1,2,3],
      style:0,rates:[15,20,25,30],tbar:3500,recording:0,streaming:1,macros:[{id:1,name:'Intro'}],pip:true,
      audio:[{index:1,source:'-1',options:[1,2,4],mode:4,name:'Wide'}]},
    rode:{status:'ready',mode:'hid',mix:7,locked:false,strips:[{index:0,name:'Music',source:'music',writable:true,linked:false,sendMuted:false,level:.5,fader:.75}]}
  };
  for(const page of [p,phone]){
    await page.route('**/api/desk',async route=>route.fulfill({json:{...await (await route.fetch()).json(),...fake}}));
    await page.route('**/api/atem',route=>{commands.push(route.request().postDataJSON());return route.fulfill({json:{}})});
  }
  await tab('quick');
  await p.locator('#tbar').waitFor();await p.click('#desk-place');await p.click('#desk-stack');
  for(let i=0;i<3;i++)await p.click('#desk-mode');
  await p.reload();await tab('quick');await p.locator('#tbar').waitFor();
  assert.equal(await p.locator('.monitors:visible').count(),0);
  assert.equal(await p.getAttribute('#desk-place','aria-pressed'),'true');
  await p.click('#toggle-a');assert.equal(await p.locator('#tbar:visible').count(),0);
  assert.equal(await p.locator('.strip:visible').count(),1);
  await p.click('#toggle-a');
  await phone.click('[data-bus=preview][data-input="1"]');
  await phone.locator('#tbar').press('ArrowRight');
  await phone.waitForTimeout(200);
  assert.ok(commands.some(c=>c.action==='preview'&&c.input===1));
  assert.ok(commands.some(c=>c.action==='tbar'&&c.value===3501));
  assert.equal(await phone.locator('iframe[src],nav:visible,.monitors:visible,.deck-tools:visible').count(),0);
  assert.ok(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.locator('#hardware fieldset details').first().locator('summary').click();
  await p.click('#audio-preset');await p.fill('#pad-label','Music submix');await p.click('#pad-save');
  await phone.locator('[data-pad="12"] b').filter({hasText:'Music submix'}).waitFor();
  await p.click('#new-multi');await p.click('#cue-add');await p.fill('[data-ms]','5000');
  await p.click('#pad-save');await phone.click('[data-pad="13"]');
  await p.locator('#running').waitFor();await p.click('#running summary');
  await p.locator('#running .running').waitFor();await p.click('#cue-stop');
  await p.locator('#running .cancelled').waitFor();
  assert.deepEqual(errors,[]);
  console.log('Windows host, startup, OBS markers, settings, layout, mobile deck, simulated T-Bar, Custom preset and cue cancellation OK');
}finally{
  await browser?.close();
  if(child.exitCode===null){const exit=once(child,'exit');child.stdin.end('stop\n');await exit}
  obs.close();fs.rmSync(dir,{recursive:true,force:true});
}
