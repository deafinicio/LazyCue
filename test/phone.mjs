import { webkit,chromium } from 'playwright';
import assert from 'node:assert/strict';
const engine=process.argv[2],browser=await ({webkit,chromium})[engine].launch();
try {
const page=await browser.newPage({viewport:{width:375,height:812},deviceScaleFactor:3,isMobile:true,hasTouch:true});
page.setDefaultTimeout(7000);
page.on('pageerror',e=>console.error('PAGEERROR',e.message));
const base='https://deafinicio.github.io/Obs-weboverlay/';
await page.goto(base+'?mobile=b81cfa0');
const proof=page.frameLocator('#proof-frame'),out=page.frameLocator('#preview');
await proof.locator('.slate-time').waitFor();
console.log('VERSION',await page.locator('#preview').getAttribute('src'));
assert.ok(new URL(await page.locator('#preview').getAttribute('src')).searchParams.has('v'));
await page.locator('[data-tab=effects]').tap();
for(const k of ['focus','arrow','line','chat','vote','correct','myth','fact','keypoint','applause','countdown']){
 await page.locator('[name=kind]').selectOption(k);
 for(const f of [proof,out]){
  if(f===out)await page.locator('button[form=effect-form]').tap();
  const item=f.locator('.cue-'+k);
  await item.waitFor();
  await page.waitForTimeout(410);
  const result=await item.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return [r.width,r.height,r.right>0&&r.bottom>0&&r.top<innerHeight&&r.left<innerWidth,Number(getComputedStyle(el).opacity),el.getAnimations({subtree:true}).length];
  });
  console.log(k, ...result);
  assert.ok(result[2]&&result[3]>.5&&result[4]>0);
 }
 console.log('PASS',k);
}
}finally{await browser.close()}