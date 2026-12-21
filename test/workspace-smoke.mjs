import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createOverlayServer} from '../server.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lazycue-media-'));
const app=createOverlayServer({dataDir:dir,host:'127.0.0.1',port:0,easy:true});
const base='http://127.0.0.1:'+(await app.start()).port;
const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||undefined});
const p=await browser.newPage({viewport:{width:1535,height:792}});
p.setDefaultTimeout(5500);
const errors=[];
p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
try{
 await p.goto(base+'/control?lang=uk&panel=quick');
 await p.waitForSelector('#pad-grid button');
 for(const [width,height] of [[1535,792],[1366,660],[1093,560],[1920,990]]){
   await p.setViewportSize({width,height});
   const visible=await p.locator('#pad-grid button').evaluateAll(btns=>btns.filter(b=>b.getBoundingClientRect().bottom<=b.closest('.desk>section').getBoundingClientRect().bottom).length);
   console.log(width,height,visible);

   assert.equal(visible,12);
 }
 const rail=async()=>p.locator('.app-body').evaluate(e=>e.getBoundingClientRect().width);
 const normal=await rail();await p.click('#nav-mode');const icons=await rail();assert.ok(icons>normal);
 await p.click('#nav-mode');assert.ok(await rail()>icons);
 await p.reload();await p.waitForSelector('#nav-mode');assert.equal(await rail(),1920);await p.click('#nav-mode');
 await p.setViewportSize({width:1366,height:660});
 await p.click('[data-tab=canvas]');
 assert.equal(await p.locator('#nav [data-tab=logo]').count(),0);
 const b=await p.locator('.monitors').boundingBox();
 await p.click('#add-text');
 await p.locator('.desk>section').first().evaluate(e=>e.scrollTop=e.scrollHeight);
 assert.deepEqual(await p.locator('.monitors').boundingBox(),b);
 await p.click('#remove-art');
 // Two-second VP8 colour card, generated with ffmpeg.
 const file={name:'Оупенер.webm',mimeType:'video/webm',buffer:Buffer.from('GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAKpEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEjTbuMU6uEHFO7a1OsggKT7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuNy4xMDNXQYxMYXZmNjEuNy4xMDNEiYhAn0AAAAAAABZUrmvIrgEAAAAAAAA/14EBc8WIJK9DH9INvw+cgQAitZyDdW5kiIEAhoVWX1ZQOIOBASPjg4QO5rKA4JCwgVC6gTCagQJVsIRVuYEBElTDZ/tzc59jwIBnyJlFo4dFTkNPREVSRIeMTGF2ZjYxLjcuMTAzc3PWY8CLY8WIJK9DH9INvw9nyKFFo4dFTkNPREVSRIeUTGF2YzYxLjE5LjEwMSBsaWJ2cHhnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjAyLjAwMDAwMDAwMAAfQ7Z1QOrngQCjvYEAAIAwAwCdASpQADAAAEcIhYWIhYSIAgICdaoCBsymRgF0x1f+AP7++Y1/+8Z//cZ//cZ/8vv7ovtRUpijloEA+gDRAQAFEKwAGAAYWC/0AAiHAACjloEB9ADRAQAFEKwAGAAYWC/0AAiHAACjloEC7gDRAQAFEKwAGAAYWC/0AAiHAACjloED6ADRAQAFEKwAGAAYWC/0AAiHAACjloEE4gDRAQAFEKwAGAAYWC/0AAiHAACjloEF3ADRAQAFEKwAGAAYWC/0AAiHAACjloEG1gDRAQAFEBAUYABhYL/QACIcAAAcU7trkbuPs4EAt4r3gQHxggGj8IED','base64')};
 await p.setInputFiles('#media-upload',process.env.TEST_MOVIE||file);
 await p.waitForSelector('[data-media=preview]');
 const row=p.locator('#media-list tr').first();
 const asset=await row.getAttribute('data-asset');
 const part=await p.request.get(base+asset,{headers:{Range:'bytes=0-9'}});
 assert.equal(part.status(),206);assert.equal((await part.body()).length,10);
 p.once('dialog',d=>d.accept('Новий ролик'));
 await p.click('[data-media=rename]');await row.getByText('Новий ролик').waitFor();
 await p.click('[data-media=preview]');
 const proof=p.frameLocator('#proof-frame'),out=p.frameLocator('#preview');
 await proof.locator('video').waitFor();assert.ok(await proof.locator('video').evaluate(v=>v.muted));
 assert.equal(app.getState().live.slate.visible,false);
 await p.click('button[form=clip-form]');await out.locator('video').waitFor();
 assert.ok(await out.locator('video').evaluate(v=>v.muted));
 assert.equal((await p.request.post(base+'/api/library',{data:{asset,action:'delete'}})).status(),400);
 await out.locator('video').waitFor({state:'detached'});
 await p.click('[data-tab=slate]');
 await p.fill('[name=minutes]','0');await p.fill('[name=seconds]','1');
 await p.selectOption('[name=after]',asset);
 await p.click('button[form=slate-form]');
 await out.locator('.slate-time').waitFor();
 await out.locator('video').waitFor();
 await p.waitForTimeout(450);
 assert.ok(await out.locator('video').evaluate(v=>v.currentTime>0&&!v.loop&&v.videoWidth>0));
 await out.locator('video').waitFor({state:'detached'});
 assert.equal(app.getState().live.slate.visible,false);
 await p.click('[data-tab=canvas]');
 p.once('dialog',d=>d.accept());await p.click('[data-media=delete]');
 await p.locator('[data-media=preview]').waitFor({state:'detached'});
 assert.equal((await p.request.get(base+asset)).status(),404);
 assert.deepEqual(errors,[]);
 console.log('Workspace, media library, preview, direct play, countdown, return and file protection OK');
}catch(error){console.error(await p.locator('#toast').textContent());await p.screenshot({path:'/tmp/error-lc.png'});throw error}
finally{await browser.close();await app.close();fs.rmSync(dir,{recursive:true,force:true})}
