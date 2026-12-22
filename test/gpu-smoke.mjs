import {chromium} from 'playwright';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

// SwiftShader exercises the shader even on CI machines without a physical GPU.
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage();
  const preload=readFileSync('studio2/program.cjs','utf8');
  await page.addScriptTag({content:"const require=()=>({ipcRenderer:{on(){}}});"+preload});
  for(const width of [1280,1920])for(const gpu of [false,true]){
    const result=await page.evaluate(({width,gpu})=>{
      const height=width*9/16;
      const surface=recordingSurface(gpu,{width,height});
      const bitmap=new Uint8Array(width*height*4);
      bitmap.set([11,22,211,255]);
      bitmap.set([151,75,39,255],bitmap.length-4);
      const temp=document.createElement('canvas');
      temp.width=2;
      temp.height=1;
      const ctx=temp.getContext('2d');
      function sample(bytes){
        surface.draw(bytes);
        ctx.drawImage(surface.canvas,0,0,1,1,0,0,1,1);
        ctx.drawImage(surface.canvas,width-1,height-1,1,1,1,0,1,1);
        return [...ctx.getImageData(0,0,2,1).data];
      }
      const first=sample(bitmap),repeat=sample(null);
      bitmap[2]=50;
      const update=sample(bitmap);
      surface.close();
      return {mode:surface.mode,first,repeat,update};
    },{width,gpu});
    console.log(result);
    assert.equal(result.mode,gpu?'WebGL 2':'Canvas 2D');
    assert.deepEqual(result.first,[211,22,11,255,39,75,151,255]);
    assert.deepEqual(result.repeat,result.first);
    assert.equal(result.update[0],50);
  }
}finally{await browser.close()}
