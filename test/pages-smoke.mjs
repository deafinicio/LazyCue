import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const prefix='/Obs-weboverlay';let apiRequests=0;
const server=http.createServer((req,res)=>{
  const route=new URL(req.url,'http://localhost').pathname;
  if(route.includes('/api/'))apiRequests++;
  if(!route.startsWith(prefix+'/')){res.writeHead(404).end();return;}
  let name=route.slice(prefix.length+1);if(!name||name.endsWith('/'))name+='index.html';
  const file=path.resolve(root,name);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){res.writeHead(404).end();return;}
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base=`http://127.0.0.1:${server.address().port}${prefix}`;
let browser;
try{
  browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:1500,height:1050}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/');await page.locator('#app').waitFor({state:'visible'});
  assert.match(page.url(),/\/Obs-weboverlay\/docs\//);assert.equal(await page.locator('.demo-banner').count(),1);
  await page.locator('#question-form [name=name]').fill('Тестовий глядач');await page.locator('#question-form [name=text]').fill('Чи працює демо без сервера?');await page.locator('#question-form button[type=submit]').click();
  await page.locator('.queue-item').first().locator('[data-command="question.take"]').click();
  const overlay=await context.newPage();overlay.on('pageerror',e=>errors.push(e.message));await overlay.goto(base+'/docs/overlay.html?key=demo');await overlay.getByText('Чи працює демо без сервера?',{exact:true}).waitFor();
  assert.equal(await overlay.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgba(0, 0, 0, 0)');
  await page.locator('[data-tab=speakers]').click();await page.locator('#title-form [name=name]').fill('Ведучий демо');await page.locator('#title-form button[type=submit]').click();await overlay.getByText('Ведучий демо',{exact:true}).waitFor();
  await page.locator('[data-tab=timer]').click();await page.locator('#timer-form [name=minutes]').fill('0');await page.locator('#timer-form [name=seconds]').fill('2');await page.locator('#timer-form button[type=submit]').click();await page.locator('[data-command="timer.start"]').click();await overlay.getByText('00:00',{exact:true}).waitFor();
  await page.locator('[data-tab=graphics]').click();const proof=page.frameLocator('#proof-frame');
  await proof.locator('.question').waitFor();
  await page.locator('[name=design]').selectOption('signal');
  await page.locator('#proof-kind').selectOption('slate');
  await proof.locator('[data-design=signal] .slate .waves').waitFor();
  assert.equal(await overlay.locator('.slate').count(),0);
  assert.equal(await overlay.locator('#stage').getAttribute('data-design'),'prism');
  await page.locator('#brand-form button[type=submit]').click();
  await overlay.locator('[data-design=signal] .question').waitFor();
  await page.locator('[name=reducedMotion]').check();
  await page.locator('#brand-form button[type=submit]').click();
  await overlay.locator('#stage.still.reduced').waitFor();
  await page.locator('[name=reducedMotion]').uncheck();
  await page.locator('#brand-form button[type=submit]').click();
  await overlay.locator('#stage:not(.still)').waitFor();
  await page.locator('#asset-upload').setInputFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXioAAAAASUVORK5CYII=','base64')});await page.locator('#logo-form [name=asset] option').nth(1).waitFor({state:'attached'});await page.locator('#logo-form button[type=submit]').click();await overlay.locator('.logo').waitFor();assert.match(await overlay.locator('.logo').getAttribute('src'),/^data:image\/png/);
  await page.locator('[data-tab=polls]').click();await page.locator('[data-command="poll.open"]').click();await page.locator('[data-command="poll.visible"]').click();
  const vote=await context.newPage();await vote.goto(base+'/docs/vote.html?key=demo');await vote.locator('[data-option]').first().click();await vote.getByText('Дякуємо, вашу відповідь прийнято.').waitFor();
  await page.locator('[data-command="poll.reveal"]').click();await overlay.getByText('100%',{exact:true}).waitFor();
  await page.locator('[data-tab=effects]').click();await page.locator('[data-command="effect.fire"]').first().click();await overlay.locator('.confetto').first().waitFor();
  await page.locator('[data-tab=obs]').click();assert.equal(await page.locator('#obs-form').count(),0);assert.match(await page.locator('#editor').textContent(),/локальн/);
  await page.reload();await page.locator('#app').waitFor({state:'visible'});await page.getByText('Чи працює демо без сервера?',{exact:true}).waitFor();
  await page.locator('#clear-live').click();await overlay.locator('.question').waitFor({state:'detached'});
  const isolated=await browser.newContext(),other=await isolated.newPage();await other.goto(base+'/docs/');await other.locator('#app').waitFor({state:'visible'});assert.equal(await other.getByText('Чи працює демо без сервера?',{exact:true}).count(),0);await isolated.close();
  page.once('dialog',dialog=>dialog.accept());await page.locator('#demo-reset').click();await page.locator('#app').waitFor({state:'visible'});await page.getByText('Як показати запитання поверх відео під час трансляції?',{exact:true}).waitFor();
  await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if(process.env.SCREENSHOT_DIR){fs.mkdirSync(process.env.SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,'pages-demo-mobile.png'),fullPage:true});await page.setViewportSize({width:1500,height:1050});await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,'pages-demo-desktop.png'),fullPage:true});}
  assert.equal(apiRequests,0);assert.deepEqual(errors,[]);
  console.log('PASS Pages: project subpath, no login/API/server, questions, titles, timer, images, polls, vote tab, effects, persistence, isolated browsers, reset, mobile.');
  await context.close();
}finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
