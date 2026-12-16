// Optional UI test: requires a local Playwright installation and Chromium.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createOverlayServer } from '../server.mjs';
const { chromium }=createRequire(import.meta.url)('playwright');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'overlay-ui-'));
const app=createOverlayServer({dataDir:dir,port:0,host:'127.0.0.1'});
const address=await app.start(),base=`http://127.0.0.1:${address.port}`;
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH || undefined,args:['--no-sandbox']});
try {
  const context=await browser.newContext({viewport:{width:1500,height:1050}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`${base}/control#token=${app.secrets.control}`);
  await page.locator('#app').waitFor({state:'visible'});
  const proof=page.frameLocator('#proof-frame');
  await proof.locator('.slate-time').waitFor({timeout:8000});
  await page.locator('[data-tab=question]').click();
  await page.locator('#question-form [name=name]').fill('Олена');
  await page.locator('#question-form [name=text]').fill('Як можна організувати освітню сесію в нашому закладі?');
  await page.locator('#question-form button[type=submit]').click();
  await page.locator('.queue-item').waitFor();
  assert.equal(app.getState().live.question,null);
  await page.locator('.queue-item [data-command="question.take"]').click();
  await page.waitForFunction(()=>document.querySelector('#layer-count').textContent==='1 шар');
  const overlay=await context.newPage();overlay.on('pageerror',e=>errors.push(e.message));await overlay.goto(`${base}/overlay?key=${app.secrets.overlay}`);
  await overlay.locator('.question-text').waitFor();
  assert.match(await overlay.locator('.question-text').textContent(),/освітню сесію/);
  const second=await browser.newContext(),operator=await second.newPage();
  await operator.goto(`${base}/control`);await operator.locator('#login-form [name=token]').fill(app.secrets.control);await operator.locator('#login-form button').click();await operator.locator('#app').waitFor({state:'visible'});
  await operator.locator('[data-tab=speakers]').click();await operator.locator('#title-form [name=name]').fill('Олександр Бондар');await operator.locator('#title-form [name=role]').fill('Ведучий освітньої сесії');await operator.locator('#title-form button[type=submit]').click();
  await overlay.locator('.person-name').waitFor();assert.equal(await overlay.locator('.person-name').textContent(),'Олександр Бондар');
  await page.locator('[data-tab=timer]').click();await page.locator('[data-seconds="60"]').click();await page.locator('#timer-form button[type=submit]').click();await overlay.locator('[data-time]').waitFor();
  await page.locator('[data-command="timer.pause"]').click();
  await page.locator('[data-tab=graphics]').click();await page.locator('#brand-form [name=theme]').selectOption('light');await page.locator('#brand-form button[type=submit]').click();await overlay.locator('#stage.light').waitFor();
  await page.locator('#brand-form [name=theme]').selectOption('midnight');await page.locator('#brand-form button[type=submit]').click();
  await page.locator('[data-tab=polls]').click();await page.locator('summary').click();await page.locator('#poll-form [name=question]').fill('Який формат оберемо?');await page.locator('#poll-form [name=options]').fill('Практичний приклад\nПоширені помилки');await page.locator('#poll-form button[type=submit]').click();await page.locator('[data-command="poll.open"]').click();
  await page.locator('[data-command="poll.visible"]').click();await overlay.locator('.poll-question').waitFor();
  const audienceContext=await browser.newContext(),audience=await audienceContext.newPage();await audience.goto(`${base}/vote?key=${app.secrets.audience}`);await audience.locator('[data-option]').first().click();await audience.getByText('Дякуємо, вашу відповідь прийнято.').waitFor();
  await page.locator('[data-command="poll.reveal"]').click();await overlay.getByText('100%').waitFor();
  await page.locator('[data-tab=scenes]').click();await page.locator('#scene-form [name=name]').fill('Запитання аудиторії');await page.locator('#scene-form button[type=submit]').click();await page.locator('[data-command="scene.take"]').waitFor();
  await page.locator('[data-tab=effects]').click();await page.locator('#effect-form button').click();await overlay.locator('.confetto').first().waitFor();
  await page.locator('[data-tab=slate]').click();await page.locator('#slate-form [name=title]').fill('Невдовзі розпочинаємо');await page.locator('#slate-form button[type=submit]').click();await overlay.locator('.slate').waitFor();
  await page.locator('[data-tab=obs]').click();assert.match(await page.locator('#editor').textContent(),/WebSocket/);
  await page.locator('[data-tab=connect]').click();assert.match(await page.locator('#editor').textContent(),/Browser/);
  await page.locator('#clear-live').click();await overlay.locator('.slate').waitFor({state:'detached'});assert.equal(await overlay.locator('.question').count(),0);
  // Check page transparency and XSS escaping with hostile audience text.
  await page.request.post(base+'/api/action',{data:{type:'question.save',data:{name:'<b>Олена</b>',text:'<img src=x onerror=alert(1)> Запитання'}}});
  const q=app.getState().queue[0];await page.request.post(base+'/api/action',{data:{type:'question.take',data:{id:q.id}}});await overlay.getByText('<img src=x onerror=alert(1)> Запитання',{exact:true}).waitFor();assert.equal(await overlay.locator('#question-layer img').count(),0);
  assert.equal(await overlay.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgba(0, 0, 0, 0)');
  for(const old of app.getState().queue)await page.request.post(base+'/api/action',{data:{type:'question.delete',data:{id:old.id}}});
  await page.request.post(base+'/api/action',{data:{type:'question.save',data:{name:'Олена',text:'Як можна організувати освітню сесію в нашому закладі?'}}});
  await page.request.post(base+'/api/action',{data:{type:'question.take',data:{id:app.getState().queue[0].id}}});
  await page.request.post(base+'/api/action',{data:{type:'timer.set',data:{seconds:45,label:'Час на відповідь'}}});
  await page.locator('[data-tab=question]').click();
  try{await page.waitForFunction(()=>document.querySelector('#layer-count').textContent==='2 шари',null,{timeout:8000});}catch(error){console.error('SYNC DIAGNOSTIC',JSON.stringify({serverRevision:app.getState().revision,serverLive:app.getState().live,panel:await page.locator('#live-summary').textContent(),panelRevision:await page.locator('#app').getAttribute('data-revision'),errors}));throw error;}
  await page.locator('#toast.show').waitFor({state:'hidden'});
  assert.match(await page.frameLocator('#preview').locator('#stage').evaluate(el=>getComputedStyle(el).backgroundImage),/linear-gradient/);
  await page.evaluate(()=>scrollTo(0,0));
  if(process.env.SCREENSHOT_DIR){fs.mkdirSync(process.env.SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,'studio-desktop.png'),fullPage:true});}
  await page.setViewportSize({width:390,height:844});await page.locator('[data-tab=timer]').click();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.evaluate(()=>scrollTo(0,0));
  if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,'studio-mobile.png'),fullPage:true});
  assert.deepEqual(errors,[]);
  console.log('PASS: two operators, transparent overlay, live question/title, timer, style, poll + audience vote, scene, effects, slate, clear, XSS, mobile layout.');
  await audienceContext.close();await second.close();await context.close();
} finally { await browser.close();await app.close();fs.rmSync(dir,{recursive:true,force:true}); }
