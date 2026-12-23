import {distribution,assess} from './statistics.mjs';
import {CameraSession,supported} from './mf/session.mjs';
import {adapters,diagnose,validPort,matchFirewall} from './network.mjs';
import {profile,profiles,export709} from './profiles.mjs';
import {binary} from './encoders.mjs';
import {validateScene} from './scenes.mjs';
import {parseCube} from './cube.mjs';
import {copyProjects} from './migrate.mjs';
import {Recording} from './record.mjs';
import {app, BrowserWindow, MessageChannelMain, sharedTexture, nativeImage, desktopCapturer, dialog, ipcMain, session} from 'electron';
import {cpus} from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {createOverlayServer} from '../server.mjs';
import {localTransport,origin} from './local.mjs';
import {ProgramMonitor,snapshots} from './monitor.mjs';
import {TextureOutput,probeTextures,readbackWorker} from './textures.mjs';
import {VideoOutput} from './output.mjs';

import {watchGPU} from './gpu-startup.mjs';

const gpuStatus=watchGPU(app);
const smoke = process.argv.includes('--studio-test');
const testCamera=smoke&&process.argv.includes('--test-camera-input');
if(testCamera)app.commandLine.appendSwitch('use-fake-device-for-media-stream','fps=60');
const soak=smoke&&process.argv.includes('--soak-90');
const root = import.meta.dirname;
const bin = path.dirname(process.execPath);
const data = smoke ? fs.mkdtempSync(path.join(app.getPath('temp'),'Studio2-'))
  : path.join(process.env.LOCALAPPDATA || app.getPath('userData'),'LazyCueStudio3Alpha','Data');
const report = line=>{
  if(smoke) fs.appendFileSync(soak?path.join(app.getPath('temp'),'LazyCue-3-soak.log'):path.join(bin,'smoke.log'),String(line)+'\n');
};
if(smoke){
  const testUI=path.join(app.getPath('temp'),'LazyCue3-Test-UI');
  fs.mkdirSync(testUI,{recursive:true});
  app.setPath('userData',testUI);
}
if(!app.requestSingleInstanceLock())app.exit(0);
app.commandLine.appendSwitch('force-device-scale-factor','1');
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');
app.setAppUserModelId('LazyCue.Studio3Alpha');

let mf,recorder, panel, program, studio, desktop, output, textures, closing=false, pendingScreen;
const frames = {};
function trusted(event,win){
  if(!win||win.isDestroyed()||event.sender!==win.webContents)return false;
  const frame=event.senderFrame;
  if(!frame||frame!==win.webContents.mainFrame)return false;
  try{return new URL(frame.url).origin===origin}
  catch{return false}
}
function notify(channel,value){
  if(panel&&!panel.isDestroyed())panel.webContents.send(channel,value);
}
function createWindow(preload,options){
  const win = new BrowserWindow({
    show:false,autoHideMenuBar:true,backgroundColor:'#101214',...options,
    webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,
      backgroundThrottling:false,offscreen:options.offscreen||false,preload:path.join(root,preload)}
  });
  win.removeMenu();
  const web=win.webContents;
  web.setWindowOpenHandler(()=>({action:'deny'}));
  web.on('will-navigate',(event,url)=>{
    const next=new URL(event.url??url);
    if(win!==panel||next.origin!==origin||next.pathname!=='/control')event.preventDefault();
  });
  web.on('render-process-gone',(_,details)=>fail(new Error('Renderer: '+details.reason)));
  if(smoke)web.on('console-message',(_,d)=>report(d.message));
  return win;
}

async function main(){
  const ses=session.defaultSession;
  if(!smoke && process.env.LOCALAPPDATA){
    const previous=path.join(process.env.LOCALAPPDATA,'LazyCueStudio2','Data');
    const old=fs.existsSync(path.join(previous,'state.json'))?previous:path.join(process.env.LOCALAPPDATA,'OverlayStudio','Data');
    if(!fs.existsSync(data)&&fs.existsSync(path.join(old,'state.json'))){
      const result=await dialog.showMessageBox({type:'question',buttons:['Копіювати / Copy','Чистий старт / Start empty'],
        message:'Скопіювати проєкти й медіа з попередньої версії LazyCue?\nCopy projects and media from the previous LazyCue installation?',
        detail:'Оригінали залишаться на місці. Originals stay in place.'});
      if(!result.response)copyProjects(old,data);
    }
  }
  studio=createOverlayServer({dataDir:data,port:smoke?0:3000,desktopFrames:frames});
  const portFile=path.join(data,'lan-port.txt'),folderFile=path.join(data,'record-folder.txt');
  let port=3000,folder=smoke?data:app.getPath('videos');
  if(fs.existsSync(portFile)){
    const value=Number(fs.readFileSync(portFile,'utf8'));
    if(validPort(value))port=value;
  }
  if(!smoke&&fs.existsSync(folderFile)){
    const saved=fs.readFileSync(folderFile,'utf8');
    if(path.isAbsolute(saved))folder=saved;
  }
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
  panel=createWindow('panel.cjs',{width:1480,height:930,minWidth:1000,minHeight:680,icon:path.join(root,'lazycue.ico')});
  app.on('second-instance',()=>{if(panel.isMinimized())panel.restore();panel.focus()});
  panel.on('close',e=>{if(!closing){e.preventDefault();void quit()}});
  const profilePath=path.join(data,'video-profile.txt');
  let selected=profile(),lastRecording,exporting=false;
  if(fs.existsSync(profilePath)){
    try{selected=profile(fs.readFileSync(profilePath,'utf8').trim())}
    catch{report('Invalid profile, using 1080p30')}
  }
  const captureFile=path.join(data,'camera-input.txt');
  const captureMode=fs.existsSync(captureFile)&&fs.readFileSync(captureFile,'utf8').trim()==='video'?'video':'auto';
  const modeFile=path.join(data,'program-mode.txt');
  const guard=path.join(data,'texture-test.pending');
  const mode=fs.existsSync(modeFile)&&fs.readFileSync(modeFile,'utf8').trim()==='compat'?'compat':'auto';
  const monitor=new ProgramMonitor(frame=>notify('program-frame',frame));
  output=new VideoOutput(bin,status=>notify('status',status),monitor);
  output.configure(selected);
  let reader,reason='compat';
  const readbackPath=path.join(bin,'camera','Readback.node');
  if(smoke){
    const worker=readbackWorker(readbackPath);
    if(!await worker.loaded)throw Error('Readback worker load failed');
    worker.close();
    report('D3D11 module loaded in Electron worker');
  }
  const gpuStartup={mode};
  if(mode==='auto'){
    reason=sharedTexture?.importSharedTexture?'unavailable':'noTextures';
    if(fs.existsSync(guard))reason='guard';
    else if(process.platform==='win32'&&sharedTexture?.importSharedTexture){
      Object.assign(gpuStartup,await gpuStatus.waitForCompositing());
      report('GPU startup '+JSON.stringify(gpuStartup));
    }
    if(gpuStartup.decision?.startsWith('enabled')){
      let probe,passed=false;
      try{
        fs.writeFileSync(guard,'probe');
        reader=readbackWorker(readbackPath);
        probe=new BrowserWindow({show:false,frame:false,width:320,height:180,useContentSize:true,
          webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,
            backgroundThrottling:false,offscreen:{useSharedTexture:true}}});
        passed=await probeTextures(probe,reader);
      }catch(e){report('D3D11 probe '+e.message)}
      finally{probe?.destroy()}
      if(!passed){
        reader?.close();reader=null;reason='probe';
        fs.rmSync(guard,{force:true});
      }
    }
  }
  function programWindow(accelerated){
    const window=createWindow('program.cjs',{offscreen:accelerated?{useSharedTexture:true}:true,
      width:selected.width,height:selected.height,frame:false,useContentSize:true});
    window.webContents.setFrameRate(Math.ceil(selected.fps));
    return window;
  }
  program=programWindow(!!reader);
  if(reader){
    textures=new TextureOutput({reader,api:sharedTexture,output,monitor,
      target:()=>panel.webContents.mainFrame,
      capture:()=>program.webContents.capturePage(),
      bitmap:(data,size)=>{
        const bytes=Buffer.from(data);
        return {getSize:()=>size,toBitmap:()=>bytes,
          resize:opts=>nativeImage.createFromBitmap(bytes,size).resize(opts)};
      }});
    output.onDemand=()=>textures?.request();
    program.webContents.on('paint',({texture})=>{
      if(texture){
        if(textures)textures.paint(texture);
        else texture.release();
      }
    });
  }
  function handleBitmap(){
    program.webContents.on('paint',(_,dirty,image)=>output.paint(image));
  }
  if(!textures)handleBitmap();
  function cpuTimes(){
    const stats={idle:0,total:0};
    for(const {times} of cpus()){
      stats.idle+=times.idle;
      for(const time of Object.values(times))stats.total+=time;
    }
    return stats;
  }
  let previous=cpuTimes();
  mf=new CameraSession(bin,value=>notify('status',value));
  const history=[];
  let pipeline={},formats='';
  ipcMain.on('pipeline',(event,value)=>{if(trusted(event,program))pipeline=value});
  ipcMain.on('source-formats',(event,value)=>{if(trusted(event,program))formats=value});
  const telemetry=setInterval(()=>{
    const current=cpuTimes();
    const elapsed=current.total-previous.total;
    const cpu=elapsed>0?100*(1-(current.idle-previous.idle)/elapsed):0;
    previous=current;
    const metrics=app.getAppMetrics();
    const entry={timestamp:Date.now(),profile:selected.id,gpuCompositing:gpuStatus.current(),...pipeline,
      videoDelayMs:output.videoDelay||0,memoryMB:Math.round(metrics.reduce((n,p)=>n+p.memory.workingSetSize,0)/1024),
      gpuProcessCPU:Number((metrics.find(p=>p.type==='GPU')?.cpu.percentCPUUsage||0).toFixed(1)),
      readback:distribution(textures?.readTimes.splice(0)||[]),directFrames:textures?.directFrames||0,
      path:textures?.path||reason,readMisses:textures?.drops||0,...output.stats(),monitor:monitor.stats(),client:output.client,formats,repeated:output.repeated,cpu:Math.round(cpu*10)/10,
      camera:output.active,reading:!!output.reading,recording:!!output.recording,renderer:output.renderer,
      codec:recorder?.streaming?recorder.codec:null};
    history.push(entry);
    if(history.length>600)history.shift();
    entry.verdict=assess(history,selected.fps);
    notify('performance',entry);
  },1000);
  telemetry.unref();
  const send=(...args)=>{if(!program.isDestroyed())program.webContents.send(...args)};
  const allowedDisplays=new Set(),requests=new Map();
  let serial=0;
  ipcMain.handle('choose-display',(event,id)=>{
    if(!trusted(event,program)||!allowedDisplays.has(id))throw Error('Display not approved');
    pendingScreen=id;
  });
  ipcMain.on('scene-result',(event,{token,ok})=>{
    if(trusted(event,program))requests.get(token)?.(ok);
  });
  function compose(slot,scene,signal){
    if(signal?.aborted||closing)return Promise.reject(Error('Cancelled'));
    if(scene?.layers.some(l=>!l.hidden&&l.kind==='display'&&!allowedDisplays.has(l.id)))
      return Promise.reject(Error('Відкрий сцену на ПК / Open scene locally'));
    const token=++serial;
    return new Promise((resolve,reject)=>{
      function abort(){
        send('cancel-composition',token);
        finish(false);
      }
      function finish(ok){
        clearTimeout(timer);
        requests.delete(token);
        signal?.removeEventListener('abort',abort);
        if(ok)resolve();
        else reject(Error('Перевір джерела / Check sources'));
      }
      const timer=setTimeout(abort,15000);
      signal?.addEventListener('abort',abort,{once:true});
      requests.set(token,finish);
      send('composition',{slot,scene,token});
    });
  }
  frames.takeScene=(scene,signal)=>compose('live',validateScene(scene),signal);
  recorder=new Recording(folder,send,result=>{
    output.recording=false;output.delayFrames=[];output.record=null;
    lastRecording=result.error?null:result.path;
    notify('record',result);
  });
  recorder.warn=error=>notify('stream-error',error);
  ipcMain.handle('record-chunk',(e,packet)=>{
    if(!trusted(e,program))throw Error('Window');
    return recorder.chunk(packet);
  });
  ipcMain.on('audio-levels',(e,data)=>{
    if(trusted(e,program)&&data.id===recorder.id&&recorder.started&&!recorder.stopping)
      notify('audio-levels',data);
  });
  ipcMain.on('record-ready',(e,id,renderer)=>{
    if(trusted(e,program)&&id===recorder.id&&!recorder.stopping&&!recorder.finishing){
      if(!recorder.started){
        output.recording=output.fresh=true;output.delayFrames=[];
        textures?.request();
        output.renderer=renderer;
        notify('record',{recording:true,streaming:recorder.streaming,codec:recorder.codec});
        recorder.started=true;
      }
      output.record=bytes=>send('record-frame',id,bytes);
    }
  });
  ipcMain.on('record-done',(e,result)=>{
    if(trusted(e,program))void recorder.finish(result);
  });
  const jpg=snapshots(output,()=>send('preview-snapshot'));
  frames.snapshot=async key=>{
    if(key==='program'&&textures)await textures.request(true);
    return jpg.get(key);
  };
  ipcMain.on('clean',(e,bytes)=>{
    if(trusted(e,program))jpg.finish(bytes instanceof Uint8Array&&bytes.length<500000?Buffer.from(bytes):null);
  });
  ipcMain.on('monitor-open',e=>{
    if(!trusted(e,panel))return;
    // A new document cannot acknowledge its predecessor's last paint.
    monitor.subscribe(0);
    monitor.ack(monitor.busy,false);
    const {port1,port2}=new MessageChannelMain();
    program.webContents.postMessage('rehearsal-port',null,[port1]);
    panel.webContents.postMessage('rehearsal-port',null,[port2]);
  });
  ipcMain.on('monitor-size',(e,width)=>{
    if(trusted(e,panel))monitor.subscribe(width);
  });
  ipcMain.on('monitor-drawn',(e,id,ok)=>{
    if(!trusted(e,panel))return;
    if(textures)textures.acknowledge(id,ok===true);
    else monitor.ack(id,ok===true);
  });
  ipcMain.on('source-info',(e,value)=>{if(trusted(e,program))notify('source-info',value)});
  ipcMain.handle('studio',async(event,cmd,arg)=>{
    if(!trusted(event,panel))throw Error('Window');
    switch(cmd){
      case 'scenes': return studio.sceneList();
      case 'save-scene': return studio.editScene(arg.project,arg.id,validateScene(arg.scene));
      case 'delete-scene': return studio.editScene(arg.project,arg.id,null);
      case 'rehearse-video':
      case 'take-video': {
        const scene=arg?validateScene(arg):null;
        if(!scene&&cmd!=='rehearse-video')throw Error('Scene');
        for(const l of scene?.layers||[])if(l.kind==='display'&&!l.hidden)allowedDisplays.add(l.id);
        return compose(cmd==='take-video'?'live':'draft',scene);
      }
      case 'capture-mode':
        if(!['auto','video'].includes(arg))throw Error('Invalid input mode');
        fs.writeFileSync(captureFile+'.tmp',arg);
        fs.renameSync(captureFile+'.tmp',captureFile);
        return;
      case 'program-mode':
        if(!['auto','compat'].includes(arg))throw Error('Invalid Program mode');
        fs.writeFileSync(modeFile+'.tmp',arg);
        fs.renameSync(modeFile+'.tmp',modeFile);
        fs.rmSync(guard,{force:true});
        return;
      case 'profile': {
        if(output.active||recorder.file)throw Error('Stop CAM / REC / LIVE');
        const next=profile(arg);
        fs.writeFileSync(profilePath+'.tmp',next.id);
        fs.renameSync(profilePath+'.tmp',profilePath);
        selected=next;
        textures?.reset();
        program.setContentSize(next.width,next.height);
        program.webContents.setFrameRate(Math.ceil(next.fps));
        output.configure(next);
        send('profile',next);
        return next;
      }
      case 'export709':
        if(!lastRecording||recorder.file||exporting)throw Error('Export unavailable');
        exporting=true;
        try{return await export709(binary,lastRecording,recorder.inputMatrix)}
        finally{exporting=false}
      case 'screens': return (await screens()).map(({id,name})=>({id,name}));
      case 'input':
        if(arg.kind==='display')allowedDisplays.add(arg.id);
        program.webContents.send('input',arg);
        return;
      case 'adjust': send('adjust',arg);return;
      case 'mix':
        output.videoDelay=Math.min(120,Math.max(0,Number(arg.videoDelay)||0));
        send('mix',arg);return;
      case 'lut': send('lut',arg===null?null:parseCube(arg));return;
      case 'signal': send('signal',arg==='slate'?'slate':'black');return;
      case 'diagnostics': {
        const file=await dialog.showSaveDialog(panel,{defaultPath:'LazyCue-video.json',filters:[{name:'JSON',extensions:['json']}]});
        if(file.canceled)return false;
        await fs.promises.writeFile(file.filePath,JSON.stringify({version:app.getVersion(),
          gpu:app.getGPUFeatureStatus(),gpuStartup,history},null,2));
        return true;
      }
      case 'camera': {
        if(!arg){mf.stop();return output.camera(false)}
        if(output.active)return {camera:true};
        output.flags=(arg.phase?1:0)|(arg.yuv?2:0);
        output.direct=arg.direct!==false;
        const result=output.camera(true);
        if(supported&&arg.mf)mf.start();
        return result;
      }
      case 'record':
        if(arg.start){
          if(closing)throw Error('Closing');
          output.videoDelay=Math.min(120,Math.max(0,Number(arg.device.mix?.videoDelay)||0));
          const gpu=app.getGPUFeatureStatus();
          recorder.start({...arg.device,profile:selected,gpu:gpu.webgl2?.startsWith('enabled')&&arg.gpu!==false},arg.url,arg.encoder||'auto');
          notify('record',{recording:true,starting:true});
        }else{
          output.recording=false;output.delayFrames=[];output.record=null;
          recorder.stop();
        }
        return;
      case 'folder': {
        if(recorder.file)throw Error('REC');
        const {canceled,filePaths}=await dialog.showOpenDialog(panel,{defaultPath:recorder.folder,properties:['openDirectory','createDirectory']});
        if(canceled)return recorder.folder;
        if(recorder.file)throw Error('REC');
        fs.accessSync(filePaths[0],fs.constants.W_OK);
        fs.writeFileSync(folderFile,filePaths[0]);
        return recorder.folder=filePaths[0];
      }
      case 'state': return {captureMode,mfSupported:supported,programMode:mode,folder:recorder.folder,port,selected,profiles,camera:output.active,recording:!!recorder.file,streaming:recorder.streaming,network:networkInfo()};
      case 'invite': {
        const qr=(await import('qrcode')).default;
        if(!networkInfo()?.urls.includes(arg))throw Error('LAN offline');
        const {key,pin,expires}=studio.invite();
        const link=arg+'?panel=quick&remote=1#token='+key;
        return {pin,expires,png:await qr.toDataURL(link,{width:280})};
      }
      case 'network':
        if(arg!==false){
          if(!validPort(arg))throw Error('TCP 1024–65535');
          if(!studio.server.listening){
            await studio.start(smoke?0:arg);
            port=arg;
            try{fs.writeFileSync(portFile,String(port))}catch{await studio.stopRemote();throw Error('LAN settings')}
          }
        }else await studio.stopRemote();
        return networkInfo();
      case 'lan-check':
        if(!studio.server.listening)throw Error('LAN offline');
        return diagnose(arg,studio.server.address().port);
      case 'lan-rule': {
        if(!studio.server.listening||smoke)throw Error('LAN offline');
        const actual=studio.server.address().port;
        const reply=await dialog.showMessageBox(panel,{type:'question',buttons:['Скасувати / Cancel','Дозволити / Allow'],defaultId:0,cancelId:0,
          message:'LazyCue · Windows Firewall · TCP '+actual,
          detail:'Застосувати порт до правила інсталятора? Тільки приватна мережа та локальна підмережа. / Update installer rule for Private networks and LocalSubnet only?'});
        if(reply.response===1)await matchFirewall(actual);
        return reply.response===1;
      }
      case 'lan-refresh':
        studio.refreshAddresses();
        return networkInfo();
    }
    throw Error('Command');
  });
  async function loadProgram(){
    await program.loadURL(origin+'/overlay?key='+studio.secrets.overlay);
    send('capture-mode',captureMode);
    send('profile',selected);
  }
  await loadProgram();
  if(textures){
    for(let n=0;n<40&&!textures.latest;n++)await sleep(50);
    await textures.request(true);
    if(!textures.latest||!textures.native||!output.image){
      textures.close();textures=null;
      program.destroy();
      program=programWindow(false);
      handleBitmap();
      reason='probe';
      await loadProgram();
    }
    if(!textures)fs.rmSync(guard,{force:true});
  }
  gpuStartup.path=textures?.path||reason;
  report('Program engine '+(textures?.path||reason));
  await panel.loadURL(origin+'/control');
  panel.show();
  if(textures)setTimeout(()=>fs.rmSync(guard,{force:true}),5000).unref();
  report('loaded');
  if(testCamera){
    await (await import('./input-test.mjs')).testInput(panel,history,report,sleep);
    await quit();
  }else if(smoke)await smokeTest();
}

function networkInfo(){
  if(!studio.server.listening)return null;
  const interfaces=adapters().filter(a=>studio.addresses.includes(a.ip));
  const urls=interfaces.map(({ip})=>'http://'+ip+':'+studio.server.address().port+'/control');
  return {urls,interfaces,port:studio.server.address().port,code:studio.secrets.control};
}
async function screens(){
  return (await desktopCapturer.getSources({types:['screen','window'],thumbnailSize:{width:0,height:0}}))
    .filter(s=>s.id!==panel.getMediaSourceId()&&s.id!==program.getMediaSourceId());
}
async function smokeTest(){
  const run=js=>panel.webContents.executeJavaScript(js);
  for(let i=0;i<80;i++){
    if(await run('!document.querySelector("#app").hidden && !!document.querySelector("#lc-camera")') && (output.image||textures?.latest))break;
    await sleep(150);
  }
  if(studio.server.listening||!(output.image||textures?.latest)||!await run('!document.querySelector("#app").hidden'))throw Error('Offline boot');
  report('offline');
  await run('document.querySelector("#lc-engine").value="compat";document.querySelector("#lc-engine").dispatchEvent(new Event("change"))');
  await sleep(150);
  if(fs.readFileSync(path.join(data,'program-mode.txt'),'utf8')!=='compat')throw Error('Program preference');
  report('Program preference persisted');
  await (await import('./device-check.mjs')).checkDevices();
  report('ATEM UDP loopback, HID enumeration and MIDI module passed');
  // Load the actual processor via the offline HTTP transport on Windows.
  report(await program.webContents.executeJavaScript(`(async()=>{
    const audio=new OfflineAudioContext(2,4800,48000);
    await audio.audioWorklet.addModule('/studio-audio.js');
    const mix=new AudioWorkletNode(audio,'studio-mix',{numberOfInputs:2,outputChannelCount:[2]});
    for(let i=0;i<2;i++){
      const tone=audio.createConstantSource();
      tone.connect(mix,0,i);tone.start();
    }
    mix.connect(audio.destination);
    const buffer=await audio.startRendering();
    const peak=Math.max(...buffer.getChannelData(0));
    if(peak<0.78||peak>0.795)throw Error('Limiter '+peak);
    return 'Audio peak '+peak;
  })()`));
  await run('document.querySelector("#nav [data-tab=scenes]").click()');
  for(let i=0;i<30&&!await run('!!document.querySelector("#vs select option")');i++)await sleep(100);
  if(!await run('!!document.querySelector("#vs select option")'))throw Error('Scene editor missing');
  await run('document.querySelector("#nav [data-tab=quick]").click()');
  report('Scene editor loaded');
  await run('document.querySelector("#nav [data-tab=output]").click()');
  await run('document.querySelector("#lc-profile").value="720p25";document.querySelector("#lc-apply").click()');
  for(let i=0;i<40&&output.profile.id!=='720p25';i++)await sleep(100);
  if(output.profile.id!=='720p25')throw Error('Profile switch failed');
  for(let i=0;i<40&&output.image?.getSize().width!==1280;i++){
    await textures?.request(true);
    await sleep(100);
  }
  if(output.image?.getSize().width!==1280||output.image?.getSize().height!==720)throw Error('Wrong Program dimensions');
  report('720p25 selected');
  if(!await run('document.querySelector("#lc-input option[value=\\"motion:\\"]")!==null'))throw Error('Motion source missing');
  await run('document.querySelector("#lc-camera").click()');
  for(let i=0;i<40&&!output.active;i++)await sleep(100);
  if(!output.active)throw Error('Camera start');
  await sleep(250);
  if(output.sent>1)throw Error('Unrequested video before camera open');
  if(soak){
    await (await import('./soak.mjs')).soak(run,output,report,90);
    report('PASS 90 min');
    return quit();
  }
  const loopStart=performance.now();
  await (await import('./monitor-test.mjs')).testMonitor(program,panel,report);
  for(let n=0;n<35&&output.reading;n++)await sleep(100);
  if(output.reading)throw Error('Motion client did not disconnect');
  const beforeLoop=output.sent;
  report('sending');
  report(await run(fs.readFileSync(path.join(root,'loopback.js'),'utf8')));
  if(!output.active||output.sent-beforeLoop<5||!(output.image||textures?.directFrames))throw Error('No camera frames');
  const elapsed=performance.now()-loopStart;
  report('frames '+output.sent+' in '+Math.round(elapsed)+' ms, repeats '+output.repeated);
  if(output.sent>Math.ceil(elapsed*output.profile.fps/1000)+2)throw Error('Camera exceeded target rate');
  for(let n=0;n<35&&output.reading;n++)await sleep(100);
  const idle=output.sent;
  await sleep(350);
  if(output.sent!==idle)throw Error('Camera continued after disconnect');
  report('Idle camera traffic stopped');
  await run('document.querySelector("#lc-camera").click()');
  await sleep(250);
  if(output.active)throw Error('Camera stop');
  await run('document.querySelector("#lc-record").click()');
  for(let i=0;i<50&&!recorder.started;i++)await sleep(100);
  if(!recorder.started)throw Error('WebM did not start');
  await sleep(1800);
  await run('document.querySelector("#lc-record").click()');
  for(let i=0;i<50&&recorder.file;i++)await sleep(100);
  if(recorder.file||fs.statSync(recorder.path).size<200)throw Error('Empty WebM');
  report('WebM '+fs.statSync(recorder.path).size);
  const copy=await export709(binary,recorder.path);
  if(fs.statSync(copy).size<200)throw Error('Empty BT.709 MP4');
  report('BT.709 MP4 '+fs.statSync(copy).size);
  report('Renderer '+output.renderer);
  if(!output.delivered||!await run('document.querySelector("#lc-perf").textContent.includes("CPU")'))
    throw Error('Missing video telemetry');
  await run('document.querySelector("#nav [data-tab=connect]").click();document.querySelector("#lc-lan").click()');
  for(let i=0;i<40&&!studio.server.listening;i++)await sleep(100);
  if(!studio.server.listening)throw Error('No operator listener');
  const tabs=await run('Array.from(document.querySelectorAll("#nav [data-tab]"), el=>el.dataset.tab)');
  if(!['quick','timer','connect','stats'].every(tab=>tabs.includes(tab)))throw Error('Missing studio tabs');
  for(const tab of ['connect',...tabs]){
    const selector=JSON.stringify('#nav [data-tab="'+tab+'"]');
    await run('document.querySelector('+selector+').click()');
    const [active,visible,on]=await run('[document.body.dataset.workspace,document.querySelector("#lc-net").offsetHeight>0,document.querySelector("#lc-lan").getAttribute("aria-pressed")]');
    if(active!==tab||visible!==(tab==='connect')||on!=='true')throw Error('LAN layout: '+tab);
  }
  report('LAN details only in Connections across '+tabs.length+' tabs');
  const remote='http://127.0.0.1:'+studio.server.address().port;
  const forbidden=await fetch(remote+'/api/state');
  if(forbidden.status!==401)throw Error('Missing operator login');
  const page=await fetch(remote+'/control?panel=quick&remote=1');
  if(!page.ok)throw Error('Quick Control page');
  await run('document.querySelector("#nav [data-tab=connect]").click();document.querySelector("#lc-lan").click()');
  for(let i=0;i<40&&studio.server.listening;i++)await sleep(100);
  if(studio.server.listening)throw Error('LAN stop');
  report('LAN and Quick Control OK');
  report('PASS');
  await quit();
}
function fail(err){
  if(closing)return;
  report(err.stack||err);
  if(!smoke)dialog.showErrorBox('LazyCue Studio 3 Alpha',err.message);
  void quit(1);
}
async function quit(code=0){
  if(closing)return;
  closing=true;
  const timeout=setTimeout(()=>app.exit(1),5000);
  if(recorder?.file){
    if(program.isDestroyed()&&recorder.owned)
      await recorder.finish({id:recorder.id,error:'Renderer closed'});
    else recorder.stop();
    for(let i=0;i<35&&recorder.file;i++)await sleep(100);
  }
  if(textures&&code===0)fs.rmSync(path.join(data,'texture-test.pending'),{force:true});
  textures?.close();
  mf?.stop();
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
