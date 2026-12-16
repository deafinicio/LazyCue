import { webkit,chromium } from 'playwright';
import assert from 'node:assert/strict';
const url='https://deafinicio.github.io/Obs-weboverlay/';
const engine=process.argv[2];
const browser=await ({webkit,chromium})[engine].launch();
try {
 const page=await browser.newPage({viewport:{width:375,height:812},deviceScaleFactor:3,isMobile:true,hasTouch:true});
 page.setDefaultTimeout(12000);
 const errors=[];
 page.on('crash',()=>console.error('CRASH'));
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 const out=page.frameLocator('#preview'),proof=page.frameLocator('#proof-frame');
 const time=out.locator('.slate-time');
 await page.goto(url);
 await proof.locator('.lite .slate-time').waitFor();
 console.log(engine,await page.evaluate(()=>[innerWidth,innerHeight,devicePixelRatio]));
 await page.locator('[data-seconds="600"]').click();
 await page.locator('button[form=slate-form]').click();
 await time.waitFor();
 const read=async()=>{const [m,s]=(await time.textContent()).split(':').map(Number);return m*60+s};
 const start=await read();
 assert.ok(start>585 && start<=600);
 console.log('START',start);
 let previous=start;
 for(let i=1;i<=3;i++){
   await page.reload();
   await proof.locator('.lite .slate-time').waitFor();
   await time.waitFor();
   await page.waitForTimeout(1250);
   const seconds=await read();
   console.log('RELOAD',i,seconds);
   assert.ok(seconds<previous && seconds>500);
   previous=seconds;
 }
 await page.goto(url+'?safe=1');
 await page.locator('[data-command="slate.hide"]').waitFor();
 assert.equal(await page.locator('iframe[src]').count(),0);
 await page.locator('[data-command="slate.hide"]').click();
 await page.locator('[data-command="slate.hide"]').waitFor({state:'detached'});
 await page.locator('#recovery a').click();
 await proof.locator('.lite .slate-time').waitFor();
 await out.locator('#stage[data-output]').waitFor();
 assert.equal(await time.count(),0);
 console.log('RECOVERY OK');
 for(const name of ['aurora','waves','orbit','eclipse','mesh','dusk','stars','plain']){
   await page.locator('[name=background]').selectOption(name);
   await page.locator('button[form=slate-form]').click();
   await out.locator('#stage[data-background='+name+'] .slate-time').waitFor();
   await page.locator('[data-command="slate.hide"]').click();
   await time.waitFor({state:'detached'});
   console.log('PASS',name);
 }
 assert.deepEqual(errors,[]);
 console.log('PASS',engine,'live Pages countdown');
}finally{await browser.close()}