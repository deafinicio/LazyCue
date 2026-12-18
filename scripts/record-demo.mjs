// Record the real Browser Source in an isolated, local-only rehearsal.
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createOverlayServer } from '../server.mjs';
const { chromium }=createRequire(import.meta.url)('playwright');
const dataDir=mkdtempSync(path.join(tmpdir(),'lazycue-demo-'));
const app=createOverlayServer({dataDir,port:0,host:'127.0.0.1'});
const base='http://127.0.0.1:'+(await app.start()).port;
const browser=await chromium.launch({headless:true, executablePath:process.env.BROWSER_PATH||undefined});
try{
  const page=await browser.newPage({viewport:{width:800,height:450}});
  const api=page.request;
  await api.post(base+'/api/auth',{data:{token:app.secrets.control}});
  await page.goto(base+'/overlay?lang=en&key='+app.secrets.overlay);
  await page.addStyleTag({content:`
    #stage{background:radial-gradient(ellipse at 45% 46%,#374f52,#202936 58%,#10151b)}
    #stage::before{content:"";position:absolute;inset:0;background:url('/icon.svg') center 31% / 245px no-repeat}
    #stage .show-name{pointer-events:none;position:absolute;top:49%;width:100%;text-align:center;font-size:86px;letter-spacing:-5px;font-weight:800;color:#f2f7fa}
  `});
  await page.evaluate(()=>{
    const title=document.createElement('div');title.textContent='LazyCue';title.className='show-name';
    document.querySelector('#stage').prepend(title);
  });
  const act=async(type,data={})=>{
    const result=await api.post(base+'/api/action',{data:{type,data}});
    if(!result.ok())throw Error(await result.text());
    await page.waitForTimeout(28);
  };
  const brand=app.getState().brand;
  await act('brand.set',{...brand,motion:'fade',pace:450});
  let i=0;
  mkdirSync('frames',{recursive:true});
  async function record(count){
    for(let j=0;j<count;j++){
      const started=Date.now();
      await page.screenshot({path:'frames/'+String(++i).padStart(3,'0')+'.png'});
      await page.waitForTimeout(Math.max(0,125-Date.now()+started));
    }
  }
  await act('slate.set',{visible:true,background:'plain',title:'Starting soon',subtitle:'Less work. More show.',seconds:3,countdown:true,buildUp:true,buildSeconds:3});
  await page.waitForTimeout(470);
  await record(21);
  await act('slate.hide');
  await act('title.take',{name:'Jamie Lee',role:'Host  /  Creative Hour'});
  await act('ticker.set',{visible:true,text:'LIVE    •    Share your questions in the chat',speed:130});
  await act('timer.take',{label:'Q&A',seconds:60});
  await record(17);
  await act('title.hide');
  await act('question.save',{name:'Alex',text:'Can I run the show from my phone?',tag:'Audience Q&A'});
  await act('question.take',{id:app.getState().queue[0].id});
  await record(17);
  await act('live.clear');
  await act('poll.create',{question:'What should we try next?',options:['Countdown','Live Q&A','Confetti']});
  await act('poll.open');
  for(const [index,n] of [1,2,5].entries()){
    const optionId=app.getState().polls[0].options[index].id;
    for(let k=0;k<n;k++)await act('poll.adjust',{optionId,delta:1});
  }
  await act('poll.visible',{visible:true});await act('poll.reveal',{reveal:true});
  await act('title.take',{name:'LazyCue',role:'Live polls  /  OBS Studio'});
  await record(9);
  await act('effect.fire',{kind:'confetti'});
  await record(16);
}finally{await browser.close();await app.close();rmSync(dataDir,{recursive:true,force:true});}
