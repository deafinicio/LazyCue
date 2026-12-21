import {app, BrowserWindow, desktopCapturer, dialog, ipcMain, session} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {createOverlayServer} from '../server.mjs';
import {localTransport,origin} from './local.mjs';
import {VideoOutput} from './output.mjs';

const smoke = process.argv.includes('--studio-test');
const root = import.meta.dirname;
const bin = path.dirname(process.execPath);
const data = smoke ? fs.mkdtempSync(path.join(app.getPath('temp'),'Studio2-'))
  : path.join(process.env.LOCALAPPDATA || app.getPath('userData'),'LazyCueStudio2','Data');
const report = line=>{
  if(smoke) fs.appendFileSync(path.join(bin,'smoke.log'),String(line)+'\n');
};
if(!app.requestSingleInstanceLock())app.exit(0);
app.commandLine.appendSwitch('force-device-scale-factor','1');
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');
app.setAppUserModelId('LazyCue.Studio2');

let panel, program, studio, desktop, output, closing=false, pendingScreen;
const frames = {};
const trusted = (event,win)=>win && !win.isDestroyed() && event.sender===win.webContents &&
  event.senderFrame===win.webContents.mainFrame && new URL(event.senderFrame.url).origin===origin;
function notify(channel,value){
  if(panel&&!panel.isDestroyed())panel.webContents.send(channel,value);
}
function createWindow(preload,options){
  const win = new BrowserWindow({
    show:false,autoHideMenuBar:true,backgroundColor:'#101214',...options,
    webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,
      backgroundThrottling:false,offscreen:!!options.offscreen,preload:path.join(root,preload)}
  });
  win.removeMenu();
  const web=win.webContents;
  web.setWindowOpenHandler(()=>({action:'deny'}));
  web.on('will-navigate',event=>event.preventDefault());
  web.on('render-process-gone',(_,details)=>fail(new Error('Renderer: '+details.reason)));
  if(smoke)web.on('console-message',(_,d)=>report(d.message));
  return win;
}

async function main(){
  const ses=session.defaultSession;
  studio=createOverlayServer({dataDir:data,port:smoke?0:3000,desktopFrames:frames});
  desktop=localTransport(studio);
  ses.protocol.handle('http',request=>desktop.serve(request));
  const grant=(contents,permission,url)=>Boolean(contents && !contents.isDestroyed() &&
    (contents===program?.webContents || contents===panel?.webContents) &&
    url?.startsWith(origin+'/') && ['media','display-capture','midi','clipboard-sanitized-write'].includes(permission));
  ses.setPermissionCheckHandler((contents,permission,url)=>grant(contents,permission,url?.replace(/\/?$/,'/')));
  ses.setPermissionRequestHandler((contents,permission,cb,d)=>cb(grant(contents,permission,d.requestingUrl)));
  ses.setDisplayMediaRequestHandler(async(req,cb)=>{
    const id=pendingScreen;
    pendingScreen=null;
    if(!id || req.frame!==program.webContents.mainFrame)return cb({});
    try{
      const source=(await screens()).find(s=>s.id===id);
      cb(source?{video:source}:{});
    }catch{cb({})}
  });
  program=createWindow('program.cjs',{offscreen:true,width:1280,height:720,frame:false,useContentSize:true});
  panel=createWindow('panel.cjs',{width:1480,height:930,minWidth:1000,minHeight:680,icon:path.join(root,'lazycue.ico')});
  app.on('second-instance',()=>{if(panel.isMinimized())panel.restore();panel.focus()});
  panel.on('close',e=>{if(!closing){e.preventDefault();void quit()}});
  program.webContents.setFrameRate(30);
  output=new VideoOutput(bin,status=>notify('status',status),frames);
  program.webContents.on('paint',(_,dirty,image)=>output.paint(image));
  ipcMain.on('clean',(e,bytes)=>{
    if(trusted(e,program)&&bytes instanceof Uint8Array&&bytes.length<500000)frames.preview=Buffer.from(bytes);
  });
  ipcMain.on('source-info',(e,value)=>{if(trusted(e,program))notify('source-info',value)});
  ipcMain.handle('studio',async(event,cmd,arg)=>{
    if(!trusted(event,panel))throw Error('Window');
    switch(cmd){
      case 'screens': return (await screens()).map(({id,name})=>({id,name}));
      case 'input':
        pendingScreen=arg.kind==='display'?arg.id:null;
        program.webContents.send('input',arg);
        return;
      case 'camera': return output.camera(arg);
      case 'network':
        if(arg)await studio.start();
        else await studio.stopRemote();
        return studio.server.listening ? {urls:studio.addresses.map(ip=>'http://'+ip+':'+studio.server.address().port+'/control'),code:studio.secrets.control}:null;
      case 'frames':return frames;
      case 'offline':return !studio.server.listening;
    }
    throw Error('Command');
  });
  await program.loadURL(origin+'/overlay?key='+studio.secrets.overlay);
  await panel.loadURL(origin+'/control');
  if(!smoke)panel.show();
  report('loaded');
  if(smoke)await smokeTest();
}

async function screens(){
  return (await desktopCapturer.getSources({types:['screen','window'],thumbnailSize:{width:0,height:0}}))
    .filter(s=>s.id!==panel.getMediaSourceId()&&s.id!==program.getMediaSourceId());
}
async function smokeTest(){
  const run=js=>panel.webContents.executeJavaScript(js);
  for(let i=0;i<80;i++){
    if(await run('!document.querySelector("#app").hidden && !!document.querySelector("#lc-camera")') && frames.preview)break;
    await sleep(150);
  }
  if(studio.server.listening||!frames.preview||!await run('!document.querySelector("#app").hidden'))throw Error('Offline boot');
  report('offline');
  await run('document.querySelector("#lc-camera").click()');
  for(let i=0;i<40&&!output.active;i++)await sleep(100);
  if(!output.active)throw Error('Camera start');
  report('sending');
  report(await run(fs.readFileSync(path.join(root,'loopback.js'),'utf8')));
  if(!output.active||output.sent<5||!frames.program)throw Error('No camera frames');
  report('frames '+output.sent);
  await run('document.querySelector("#lc-camera").click()');
  await sleep(250);
  if(output.active)throw Error('Camera stop');
  report('PASS');
  await quit();
}
function fail(err){
  if(closing)return;
  report(err.stack||err);
  if(!smoke)dialog.showErrorBox('LazyCue Studio 2',err.message);
  void quit(1);
}
async function quit(code=0){
  if(closing)return;
  closing=true;
  const timeout=setTimeout(()=>app.exit(1),5000);
  output?.close();
  program?.destroy();
  panel?.destroy();
  desktop?.close();
  await studio?.close();
  if(smoke)fs.rmSync(data,{recursive:true,force:true});
  clearTimeout(timeout);
  app.exit(code);
}
app.whenReady().then(main).catch(fail);
