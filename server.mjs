import {DeviceLink,preferences,diagnostics} from './lib/connections.mjs';
import {obsPassword} from './lib/obs-password.mjs';
import {playAudio} from './lib/obs-audio.mjs';
import {Sequence} from './lib/sequence.mjs';
import {nearby} from './lib/lan.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { randomInt, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { spawn } from 'node:child_process';
import { upgradeBranding, initialState, applyAction, liveState, timerRemaining, InputError, text } from './lib/state.mjs';
import { expireLayers } from './public/formats.js';
import { ObsBridge } from './lib/obs.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const {version} = JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
const token = () => randomBytes(24).toString('base64url');
const equal = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const left = Buffer.from(a), right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};
import {mediaLibrary,sendMovie} from './lib/library.mjs';
const mime = { '.mp4':'video/mp4', '.webm':'video/webm','.woff2':'font/woff2','.json':'application/json', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };
export function createOverlayServer({ desktopFrames=null, easy=false, dataDir = path.join(root, 'data'), port = Number(process.env.PORT || 3000), host = '0.0.0.0' } = {}) {
  fs.mkdirSync(path.join(dataDir, 'assets'), { recursive: true });
  const log=diagnostics(dataDir);
  const secretsPath = path.join(dataDir, 'secrets.json'), statePath = path.join(dataDir, 'state.json');
  const secrets = fs.existsSync(secretsPath) ? JSON.parse(fs.readFileSync(secretsPath, 'utf8')) : { control: token(), overlay: token(), audience: token() };
  if (!fs.existsSync(secretsPath)) fs.writeFileSync(secretsPath, JSON.stringify(secrets), { mode: 0o600 });
  let state = initialState();
  if (fs.existsSync(statePath)) {
    function loadProject(file) {
      const saved = JSON.parse(fs.readFileSync(file,'utf8'));
      // Never replace a project written by a newer version with an older backup.
      if (saved?.version != null && saved.version !== 1) {
        throw Object.assign(new Error('Unsupported state.json version'), {code:'STATE_VERSION'});
      }
      if (!saved?.live?.timer || !saved.live.slate || !Array.isArray(saved.queue) ||
          !Array.isArray(saved.polls) || !Array.isArray(saved.history) || !Number.isInteger(saved.revision)) {
        throw new Error('Incomplete state.json');
      }
      return saved;
    }
    let saved;
    try{saved=loadProject(statePath)}
    catch(error){
      if(error.code==='STATE_VERSION'||!fs.existsSync(statePath+'.bak'))throw error;
      saved=loadProject(statePath+'.bak');
      fs.copyFileSync(statePath,statePath+'.'+Date.now()+'.unreadable',fs.constants.COPYFILE_EXCL);
      fs.copyFileSync(statePath+'.bak',statePath+'.tmp');
      fs.renameSync(statePath+'.tmp',statePath);
      log('state','restored backup after invalid state.json');
    }
    state = upgradeBranding(saved);
    // Restart is always safe: keep drafts/presets, but require an explicit take to air.
    state = applyAction(state, { type: 'live.clear' });
    state.live.timer.remainingMs = timerRemaining(state.live.timer);
    state.live.timer.status = 'paused'; state.live.timer.endsAt = null;
    state.polls.forEach(p => { if (p.status === 'open') p.status = 'closed'; });
  }
  let ballots = {};
  const ballotsPath = path.join(dataDir, 'ballots.json');
  if (fs.existsSync(ballotsPath)) {
    try {
      ballots = JSON.parse(fs.readFileSync(ballotsPath, 'utf8'));
      if (!ballots || Array.isArray(ballots) || typeof ballots !== 'object' ||
          Object.values(ballots).some(row => !Array.isArray(row))) throw new SyntaxError();
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      // Never reset voter identities silently or overwrite the operator's file.
      ballots = null;
      log('ballots','invalid ballots.json · voting suspended');
    }
  }
  const sessions = new Map(), clients = new Set(), rate = new Map(), obs = new ObsBridge();
  const library=mediaLibrary(dataDir,()=>{
    for(const client of clients)if(client.kind==='control'&&!client.res.destroyed&&client.sessionExpiry>Date.now())
      client.res.write('event: library\ndata: refresh\n\n');
  },log);
  const frames=new Map();
  obs.onDisconnect = () => frames.clear();
  async function snapshot(source,width){
    if(desktopFrames&&['@program','@preview'].includes(source)){
      const key=source.slice(1);
      const image=desktopFrames.snapshot?await desktopFrames.snapshot(key):desktopFrames[key];
      if(!image)throw new InputError('Studio 2 · waiting');
      return {name:'LazyCue '+key,imageData:'data:image/jpeg;base64,'+image.toString('base64')};
    }
    const key=JSON.stringify([source,width]);
    const cached = frames.get(key);
    if (cached?.until > Date.now()) return cached.promise;
    if(frames.size>30)frames.clear();
    const promise=(async()=>{
      let name=source;
      if(source==='@program'||source==='@preview'){
        const program=source==='@program';
        const scene=await obs.request(program?'GetCurrentProgramScene':'GetCurrentPreviewScene').catch(e=>{
          if(!program&&obs.connected)throw new InputError('Preview · увімкніть Studio Mode / enable Studio Mode');
          throw e;
        });
        name=scene.sceneName||scene.currentProgramSceneName||scene.currentPreviewSceneName;
      }
      try{
      const {imageData}=await obs.request('GetSourceScreenshot',{sourceName:name,imageFormat:'jpg',imageWidth:width,imageCompressionQuality:72});
      return {name,imageData};
      }catch(error){
        if(!obs.connected)throw error;
        try{
          const {imageData}=await obs.request('GetSourceScreenshot',{sourceName:name,imageFormat:'png',imageWidth:Math.min(width,640)});
          return {name,imageData};
        }catch{throw new InputError(source==='@preview'?'Preview · перевірте Studio Mode / check Studio Mode':'OBS · немає кадру / frame unavailable')}
      }
    })();
    // Coalesce even slow captures. A rejected request must never poison the cache.
    const entry = {promise, until:Infinity};
    frames.set(key, entry);
    try {
      const frame = await promise;
      entry.until = Date.now() + 150;
      return frame;
    } catch (error) {
      if (frames.get(key) === entry) frames.delete(key);
      throw error;
    }
  }
  const local=req=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
  const keyPath=path.join(dataDir,'deck.key');
  const deckKey=fs.existsSync(keyPath)?fs.readFileSync(keyPath,'utf8'):token();
  if(!fs.existsSync(keyPath))fs.writeFileSync(keyPath,deckKey,{mode:0o600});
  const credentials=obsPassword(dataDir);
  const {prefs,save}=preferences(dataDir,log);
  const atem=new DeviceLink('atem',log),mixer=new DeviceLink('rode',log);
  const devices={atem,rode:mixer,obs};
  obs.log=log;
  let startup,obsAttempt=0;
  async function autoObs(){
    const {port}=prefs.obs;
    try{
      const password=await credentials.read(port);
      if(!manual.has('obs')&&prefs.obs.auto&&prefs.obs.port===port)await obs.connect({...prefs.obs,password});
    }catch(error){
      if(!manual.has('obs')&&error instanceof InputError)obs.error=error.message;
      log('obs','check port and password');
    }
  }
  const manual=new Set();
  function autoConnect(){
    for(const key of Object.keys(devices)){
      if(manual.has(key)||!prefs[key].auto)continue;
      log(key,'auto-connect');
      if(key==='obs')void autoObs();
      else devices[key].connect(prefs[key]);
    }
  }
  function videoTarget(id){
    const scene=state.videoScenes?.find(s=>s.id===id);
    if(!scene||!desktopFrames?.takeScene)throw new InputError('Відеосцена недоступна / Video scene unavailable');
    return scene;
  }
  function checkCue(action) {
    const {type, data} = action;
    if(type==='video.take')videoTarget(data.id);
    if (type === 'obs.audio' && !obs.connected) throw new InputError('OBS offline');
    if (type === 'atem' && atem.read().status !== 'ready') throw new InputError('ATEM offline');
    if (type === 'rode') {
      const status = mixer.read();
      if (status.status !== 'ready' || status.locked) throw new InputError('RØDE · locked / offline');
      if (data.mix != null && data.mix !== status.mix) throw new InputError('RØDE · Custom mix');
    }
    if (type === 'clip.take' || type === 'slate.set') {
      for (const asset of [data.source, data.after?.source]) {
        if (typeof asset === 'string' && asset.startsWith('/assets/') && !library.has(asset)) throw new InputError('Немає файлу / Missing file');
      }
    }
  }
  const sequence=new Sequence(()=>state,execute,checkCue);
  async function execute(action,signal){
    if(action?.type==='video.take'){
      const scene=videoTarget(action.data.id);
      try{return await desktopFrames.takeScene(scene,signal)}
      catch{throw new InputError('Перевір джерела у «Сценах» / Check inputs in Scenes')}
    }
    if(action?.type==='obs.audio')return playAudio(obs,action.data,signal);
    if(action?.type==='atem')return atem.run(action.data,signal);
    if(action?.type==='rode')return mixer.run(action.data,signal);
    dispatch(action);
  }
  async function runAction(action){
    const pad=action?.type==='deck.fire'&&Number.isInteger(action.data?.index)&&state.pads?.[action.data.index];
    if (action?.type === 'deck.fire' && action.data && Object.hasOwn(action.data,'deckVersion')
        && action.data.deckVersion !== (state.deckVersion ?? null)) {
      throw new InputError('Пульт змінився. Перевірте кнопку / Deck changed. Check the button');
    }
    if(pad?.type==='multi')return sequence.start(pad,action.data.index);
    const target = pad?.type === 'preset' ? state.presets?.find(p => p.id === pad.data.id) : pad;
    const cancel = ['live.clear','project.load','project.new','project.copy'].includes(target?.type || action?.type);
    if(pad&&['video.take','obs.audio','atem','rode'].includes(pad.type))return execute(pad);
    dispatch(action);
    if (cancel) sequence.cancel();
  }
  async function trigger(index){
    if(!Number.isInteger(index)||index<1||index>32)throw new InputError('Pad');
    limit('hardware',240,60000);
    await runAction({type:'deck.fire',data:{index:index-1}});
    return {ok:true,revision:state.revision};
  }
  const addresses=[];
  const hosts=new Set();
  const publicUrl = process.env.PUBLIC_URL ? new URL(process.env.PUBLIC_URL) : null;
  if (publicUrl) {
    if (publicUrl.protocol !== 'https:' || publicUrl.pathname !== '/') throw new Error('PUBLIC_URL має бути HTTPS-адресою без шляху');
  }
  function refreshAddresses(){
    let interfaces={};
    try { interfaces=os.networkInterfaces(); } catch {}
    const ips=Object.values(interfaces).flat().filter(a=>a&&a.family==='IPv4'&&!a.internal).map(a=>a.address);
    addresses.splice(0,addresses.length,...new Set(ips));
    hosts.clear();
    for(const host of ['localhost','127.0.0.1','[::1]',os.hostname().toLowerCase(),...addresses])hosts.add(host);
    if(publicUrl)hosts.add(publicUrl.hostname.toLowerCase());
    return addresses;
  }
  refreshAddresses();
  let lastBackup=0;
  const recentErrors=[];
  function persist() {
    if(Date.now()-lastBackup>300000&&fs.existsSync(statePath)){
      fs.copyFileSync(statePath,statePath+'.bak.tmp');
      fs.renameSync(statePath+'.bak.tmp',statePath+'.bak');
      lastBackup=Date.now();
    }
    fs.writeFileSync(statePath + '.tmp', JSON.stringify(state)); fs.renameSync(statePath + '.tmp', statePath);
  }
  function publicPoll() {
    const poll = state.polls.find(p => p.id === state.activePollId);
    if (!poll) return null;
    return { id: poll.id, question: poll.question, status: poll.status, reveal: poll.reveal, options: poll.options.map(o => ({ id: o.id, label: o.label, ...(poll.reveal ? { votes: o.votes } : {}) })), total: poll.options.reduce((n, o) => n + o.votes, 0) };
  }
  function payload(kind) {
    return { now: Date.now(), state: kind === 'overlay' ? liveState(state) : {...state,archive:undefined,videoScenes:undefined,videoCatalog:desktopFrames?(state.videoScenes||[]).map(({id,name})=>({id,name})):undefined} };
  }
  function broadcast() {
    const messages=new Map();
    for(const client of clients){
      if(client.res.destroyed)continue;
      if(client.kind==='control'&&client.sessionExpiry<Date.now()){client.res.end();continue}
      if(client.res.writableLength>2000000){client.res.destroy();continue}
      if(!messages.has(client.kind))messages.set(client.kind,`event: state\ndata: ${JSON.stringify(payload(client.kind))}\n\n`);
      client.res.write(messages.get(client.kind));
    }
  }
  let deadline;
  function scheduleExpiry(){
    clearTimeout(deadline);
    const {timer:t,slate:s}=state.live;
    const next=Math.min(t.visible&&t.autoHide&&t.status==='running'?t.endsAt:Infinity,
      s.visible&&s.autoHide&&(s.countdown||s.clip)?s.endsAt:Infinity);
    if(!Number.isFinite(next))return;
    deadline=setTimeout(()=>{
      if(expireLayers(state.live,Date.now())){
        state.revision++;
        // A disk failure must not freeze output, crash the host or stop the next timer.
        try { persist(); } catch (error) { log('expiry',error.code || 'write failed'); }
        broadcast();
      }
      scheduleExpiry();
    },Math.max(1,next-Date.now()));
    deadline.unref();
  }
  function dispatch(action) {
    const previous=state;
    const next=applyAction(state,action);
    if (!ballots && next.polls.some(p=>p.status==='open')) {
      throw new InputError('Відновіть ballots.json і перезапустіть сервер / Restore ballots.json and restart');
    }
    const slate=next.live.slate;
    if(slate.visible&&[slate.source,slate.after?.source].some(a=>a?.startsWith('/assets/')&&!library.has(a)))
      throw new InputError('Немає файлу / Missing file');
    state=next;
    try{persist()}catch(error){state=previous;throw error}
    scheduleExpiry();broadcast();return state;
  }
  function json(res, status, value) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value));
  }
  function limit(key, max, windowMs) {
    const now = Date.now(), item = rate.get(key);
    if (!item || item.until < now) { rate.set(key, { until: now + windowMs, count: 1 }); return; }
    if (++item.count > max) throw Object.assign(new Error('Забагато спроб. Зачекайте хвилину.'), { status: 429 });
  }
  let invitation;
  function redeem(value){
    if(!invitation||invitation.expires<=Date.now())return false;
    if(!equal(value,invitation.key)&&!equal(value,invitation.pin))return false;
    invitation=null;
    return true;
  }
  const sessionId = req => req.headers.cookie?.split(';').map(x => x.trim()).find(x => x.startsWith('studio_session='))?.slice(15);
  function session(req) {
    const id = sessionId(req);
    return id && (sessions.get(id) || 0) > Date.now();
  }
  async function body(req, max = 100000) {
    if (!req.headers['content-type']?.startsWith('application/json')) throw new InputError('Потрібен JSON');
    const chunks = []; let length = 0;
    for await (const chunk of req) {
      length += chunk.length;
      if (length > max) throw Object.assign(new Error('Файл або запит завеликий'), { status: 413 });
      chunks.push(chunk);
    }
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new InputError('Неправильний JSON'); }
  }
  function meta(req) {
    const p = server.address()?.port || port;
    const base = `http://${req.headers.host}`;
    const audienceBase = publicUrl?.origin || (addresses[0] ? `http://${addresses[0]}:${p}` : base);
    return { desktop:!!desktopFrames,embedded:!!desktopId&&sessionId(req)===desktopId,passwordStorage:local(req)&&credentials.available,passwordSaved:local(req)&&credentials.saved,connections:local(req)?prefs:undefined,library:library.list(), base, lan: addresses.map(ip => `http://${ip}:${p}`), overlayUrl: `${base}/overlay?key=${secrets.overlay}`, audienceUrl: `${audienceBase}/vote?key=${secrets.audience}`, audiencePublic: !!publicUrl, mediaList:fs.readdirSync(path.join(dataDir,'assets')).filter(n=>/^[a-f0-9-]+\.(webm|mp4|woff2|json|svg)$/.test(n)).map(n=>'/assets/'+n),operatorCode: desktopFrames?undefined:easy?'—':secrets.control, obs: obs.status(), assetList: fs.readdirSync(path.join(dataDir, 'assets')).filter(n => /^[a-f0-9-]+\.(png|jpg|webp|gif)$/.test(n)).map(n => `/assets/${n}`) };
  }
  const server = http.createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; frame-src 'self' https://www.youtube-nocookie.com; media-src 'self' https: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'");
    try {
      const rawHost = req.headers.host || '';
      if(!rawHost||/[\s@\\\\/?#]/.test(rawHost)||!URL.canParse('http://'+rawHost))
        return json(res,400,{error:'Invalid Host'});
      const hostname=new URL('http://'+rawHost).hostname;
      const cookieFlags=publicUrl?.hostname===hostname.toLowerCase()?'; Secure':'';
      if (!hosts.has(hostname.toLowerCase())) return json(res, 403, { error: 'Неприпустима адреса сервера' });
      const url = new URL(req.url, `http://${rawHost}`), route = url.pathname;
      if (req.method === 'POST') {
        if (req.headers.origin && ![`http://${rawHost}`, publicUrl?.origin].includes(req.headers.origin)) return json(res, 403, { error: 'Запит з іншого сайту заборонено' });
      }
      if(route==='/api/deck'&&req.method==='POST'&&local(req)&&!req.headers.origin&&equal(req.headers.authorization,'Bearer '+deckKey))
        return json(res,200,await trigger((await body(req,512)).pad));
      const unlocked=easy&&!publicUrl&&nearby(req.socket.remoteAddress.replace(/^::ffff:/,''));
      // 1.5.x Windows clients compare the original, unversioned response byte for byte.
      if(route==='/api/access')return json(res,200,{app:url.searchParams.get('client')==='lazycue'?'LazyCue':'Overlazy',easy:unlocked});
      if (route === '/api/health') return json(res, 200, { ok: true, version });
      if (route === '/api/auth' && req.method === 'POST') {
        limit(`login:${req.socket.remoteAddress}`, 12, 60000);
        const input = await body(req);
        if (!(unlocked&&input.local===true)&&!equal(input.token, secrets.control)&&!redeem(input.token)) return json(res, 401, { error: 'Неправильний код оператора' });
        const id = token(); sessions.set(id, Date.now() + 12 * 3600000);
        res.setHeader('Set-Cookie', `studio_session=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${cookieFlags}`);
        return json(res, 200, { ok: true });
      }
      if (route === '/api/logout' && req.method === 'POST') {
        const id = sessionId(req);
        if (id) {
          sessions.delete(id);
          for (const client of clients) {
            if (client.sessionId === id) {
              clients.delete(client);
              client.res.end();
            }
          }
        }
        res.setHeader('Set-Cookie', 'studio_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
        return json(res, 200, { ok: true });
      }
      if (route === '/api/overlay/events' || route === '/api/events') {
        const isOverlay = route.includes('overlay');
        if (isOverlay ? !equal(url.searchParams.get('key'), secrets.overlay) : !session(req)) return json(res, 401, { error: 'Потрібен доступ' });
        if (clients.size >= 100) return json(res, 503, { error: 'Забагато панелей та оверлеїв' });
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'Connection': 'keep-alive', 'X-Accel-Buffering': 'no' });
        const client = { local:local(req),sessionId:isOverlay?null:sessionId(req),sessionExpiry:sessions.get(sessionId(req)), kind: isOverlay ? 'overlay' : 'control', res };
        clients.add(client); res.write(`event: state\ndata: ${JSON.stringify(payload(client.kind))}\n\n`);
        req.on('close', () => clients.delete(client)); return;
      }
      if (route === '/api/poll' || route === '/api/vote') {
        if (!equal(url.searchParams.get('key'), secrets.audience)) return json(res, 401, { error: 'Посилання на голосування недійсне' });
        if (req.method === 'GET' && route === '/api/poll') {
          limit(`poll:${req.socket.remoteAddress}`, 3000, 60000);
          return json(res, 200, { poll: publicPoll(), name: state.brand.name });
        }
        if (req.method === 'POST' && route === '/api/vote') {
          limit(`vote:${req.socket.remoteAddress}`, 180, 60000);
          const input = await body(req);
          if (!/^[a-f0-9-]{36}$/i.test(input.voterId || '')) throw new InputError('Неправильний ідентифікатор браузера');
          const poll = state.polls.find(p => p.id === input.pollId);
          if (!poll || poll.status !== 'open' || poll.id !== state.activePollId) throw new InputError('Голосування закрите');
          if (!ballots) throw new InputError('Голосування недоступне / Voting unavailable');
          if (ballots[input.pollId]?.includes(input.voterId)) return json(res, 409, { error: 'Цей браузер уже проголосував' });
          dispatch({ type: 'poll.vote', data: { pollId: input.pollId, optionId: input.optionId } });
          ballots[input.pollId] ||= []; ballots[input.pollId].push(input.voterId);
          fs.writeFileSync(ballotsPath + '.tmp', JSON.stringify(ballots)); fs.renameSync(ballotsPath + '.tmp', ballotsPath);
          return json(res, 200, { ok: true });
        }
      }
      if (route.startsWith('/api/')) {
        if (!session(req)) return json(res, 401, { error: 'Увійдіть за кодом оператора' });
        if (route === '/api/state' && req.method === 'GET') return json(res, 200, { ...payload('control'), meta: meta(req) });
        if (route === '/api/action' && req.method === 'POST') {
          limit(`action:${req.socket.remoteAddress}`, 240, 60000);
          const action = await body(req,220000);
          if (action.type === 'poll.vote') throw new InputError('Голосуйте через сторінку учасника');
          await runAction(action); return json(res, 200, payload('control'));
        }
        if(route==='/api/desk'&&req.method==='GET'){
          return json(res,200,{atem:atem.read(),rode:mixer.read(),obs:obs.connected,obsError:obs.error,now:Date.now(),sequence:sequence.status});
        }
        if(route==='/api/sequence/stop'&&req.method==='POST'){
          sequence.cancel();return json(res,200,{ok:true});
        }
        if(route==='/api/obs/forget'&&req.method==='POST'){
          if(!local(req))return json(res,403,{error:'localhost'});
          obsAttempt++;credentials.clear();
          return json(res,200,{ok:true});
        }
        if(route==='/api/connections'&&req.method==='POST'){
          if(!local(req))return json(res,403,{error:'Set up on localhost'});
          const {key,patch}=await body(req,1024);
          const next=save(key,patch);
          if(key!=='obs'&&devices[key].options)devices[key].options=next;
          devices[key].setReconnect(next.reconnect);
          return json(res,200,prefs);
        }
        if(route==='/api/rode'||route==='/api/atem'){
          const key=route.slice(5),device=devices[key];
          if(req.method==='POST'){
            limit(key,1500,60000);
            const command=await body(req,8192);
            if(['connect','disconnect','lock','link','assign'].includes(command.action)&&!local(req))
              return json(res,403,{error:'Connect from localhost'});
            if(['connect','disconnect'].includes(command.action))manual.add(key);
            if(command.action==='connect'){
              if(key==='atem'&&!command.ip)throw new InputError('ATEM · IPv4');
              if(typeof command.remember==='boolean')command.auto=command.remember;
              device.connect(save(key,command));
            }else if(command.action==='disconnect')device.close();
            else await device.run(command);
          }
          return json(res,200,device.read());
        }
        if(route==='/api/operator-qr'){
          if(!server.listening)return json(res,409,{error:'LAN offline'});
          const host=url.searchParams.get('ip');
          if(!addresses.includes(host))throw new InputError('LAN IP');
          const qr=(await import('qrcode')).default;
          const lang=url.searchParams.get('lang')==='en'?'en':'uk';
          const remote=url.searchParams.has('remote')?'?panel=quick&remote=1&lang='+lang:'';
          return json(res,200,{png:await qr.toDataURL('http://'+host+':'+server.address().port+'/control'+remote,{width:280})});
        }
        if(route==='/api/library'){
          if(req.method==='GET')return json(res,200,library.list());
          if(req.method==='POST')return json(res,200,library.edit(await body(req,4096),state));
        }
        if(route==='/api/movie'&&req.method==='POST')return json(res,200,await library.uploadMovie(req,url));
        if(route==='/api/media'&&req.method==='POST'){
          const {ext,encoded,name:original}=await body(req,14000000);
          if(!['webm','woff2','json','svg'].includes(ext)||typeof encoded!=='string')throw new InputError('Media type');
          const bytes=Buffer.from(encoded,'base64');
          if(bytes.length>10*1024*1024||bytes.length<8)throw new InputError('10 MB');
          if(ext==='webm'&&bytes.readUInt32BE()!==0x1a45dfa3||ext==='woff2'&&bytes.toString('ascii',0,4)!=='wOF2')throw new InputError('Invalid file');
          if(ext==='svg'&&!/<svg[\s>]/i.test(bytes.toString('utf8',0,1024)))throw new InputError('SVG');
          if(ext==='json'){
            let obj;
            try{obj=JSON.parse(bytes)}catch{throw new InputError('JSON')}
            if(!Array.isArray(obj?.layers)||!(obj.w>0&&obj.w<=4096&&obj.h>0&&obj.h<=4096)||obj.assets?.some?.(x=>x.u||x.p)||obj.fonts||obj.chars||obj.segments)throw new InputError('Vector Lottie only');
          }
          const folder=path.join(dataDir,'assets');
          if(fs.readdirSync(folder).length>=100)throw new InputError('100 assets');
          const name=randomUUID()+'.'+ext;
          fs.writeFileSync(path.join(folder,name),bytes);
          return json(res,200,library.register(name,original));
        }
        if (route === '/api/assets' && req.method === 'POST') {
          const input = await body(req, 7200000);
          if (typeof input.data !== 'string') throw new InputError('Оберіть зображення');
          const match = input.data.match(/^data:image\/(png|jpeg|webp|gif);base64,([a-zA-Z0-9+/=]+)$/);
          if (!match) throw new InputError('Підтримуються PNG, JPG, WebP та GIF. SVG не приймається.');
          const bytes = Buffer.from(match[2], 'base64');
          if (bytes.length > 5 * 1024 * 1024) throw new InputError('Максимум 5 МБ');
          const type = match[1];
          const valid = type === 'png' ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : type === 'jpeg' ? bytes[0] === 255 && bytes[1] === 216 : type === 'webp' ? bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP' : /^GIF8[79]a$/.test(bytes.toString('ascii', 0, 6));
          if (!valid) throw new InputError('Вміст файлу не відповідає формату зображення');
          const assetDir = path.join(dataDir, 'assets');
          if (fs.readdirSync(assetDir).length >= 100) throw new InputError('Ліміт бібліотеки: 100 зображень');
          const name = `${randomUUID()}.${type === 'jpeg' ? 'jpg' : type}`;
          fs.writeFileSync(path.join(assetDir, name), bytes);
          return json(res,200,library.register(name,input.name));
        }
        if(route==='/api/monitor/frame'){
          limit('frames:'+req.socket.remoteAddress,900,60000);
          const width=Number(url.searchParams.get('width'));
          return json(res,200,await snapshot(text(url.searchParams.get('source'),200),[480,640,960,1280].includes(width)?width:640));
        }
        if(route==='/api/diagnostics')return json(res,200,{uptime:process.uptime(),version,clients:clients.size,memory:process.memoryUsage(),errors:recentErrors});
        if(route==='/api/monitor/levels')return json(res,200,{inputs:obs.levels()});
        if(route==='/api/monitor/stats'){
          const stats=obs.connected?await obs.request('GetStats'):{};
          return json(res,200,{stats,obs:obs.connected,uptime:process.uptime(),memory:process.memoryUsage().rss,clients:clients.size,port:server.address()?.port ?? 0});
        }
        if(route==='/api/monitor/signal'&&req.method==='POST'){
          limit('rtc:'+req.socket.remoteAddress,120,60000);
          const signal=await body(req,20000);
          if(!['offer','answer','bye'].includes(signal.type)||typeof signal.id!=='string'||signal.id.length>80)throw new InputError('RTC');
          if(signal.type==='answer'&&!local(req))return json(res,403,{error:'localhost'});
          for(const client of clients)if(client.kind==='control'&&client.sessionExpiry>Date.now()&&(signal.type==='answer'||client.local))
            client.res.write('event: signal\ndata: '+JSON.stringify(signal)+'\n\n');
          return json(res,200,{ok:true});
        }
        if (route === '/api/obs/connect' && req.method === 'POST') {
          manual.add('obs');
          const input=await body(req,4096);
          if(input.password!=null&&typeof input.password!=='string')throw new InputError('OBS · password');
          const settings=local(req)?save('obs',input):input;
          const attempt=++obsAttempt;
          const remember=local(req)&&credentials.available&&input.rememberPassword===true;
          const password=input.password||(remember?await credentials.read(settings.port):'');
          if(attempt!==obsAttempt)throw new InputError('OBS · cancelled');
          const status=await obs.connect({...settings,password});
          if (attempt !== obsAttempt) throw new InputError('OBS · cancelled');
          if(remember&&input.password&&attempt===obsAttempt)await credentials.save(settings.port,password);
          return json(res,200,{...status,passwordSaved:local(req)&&credentials.saved});
        }
        if (route === '/api/obs/disconnect' && req.method === 'POST') { manual.add('obs');obsAttempt++;obs.disconnect(); return json(res, 200, obs.status()); }
        if (route === '/api/obs/inputs' && req.method === 'GET') return json(res, 200, await obs.request('GetInputList'));
        if (route === '/api/obs/filters' && req.method === 'GET') return json(res, 200, await obs.request('GetSourceFilterList', { sourceName: text(url.searchParams.get('source'), 200) }));
        if (route === '/api/obs/filter' && req.method === 'POST') {
          const input = await body(req), sourceName = text(input.sourceName, 200), filterName = text(input.filterName, 200);
          const { filters } = await obs.request('GetSourceFilterList', { sourceName });
          const filter = filters.find(f => f.filterName === filterName);
          if (!filter) throw new InputError('Фільтр не знайдено');
          if (typeof input.enabled === 'boolean') await obs.request('SetSourceFilterEnabled', { sourceName, filterName, filterEnabled: input.enabled });
          if (input.amount !== undefined) {
            if (filter.filterKind !== 'clut_filter' || typeof input.amount !== 'number' || input.amount < 0 || input.amount > 1) throw new InputError('Інтенсивність доступна лише для Apply LUT: 0–100%');
            await obs.request('SetSourceFilterSettings', { sourceName, filterName, filterSettings: { clut_amount: input.amount }, overlay: true });
          }
          return json(res, 200, { ok: true });
        }
        return json(res, 404, { error: 'Маршрут не знайдено' });
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Метод не підтримується' });
      let file;
      if(route==='/lottie-light.js')file=path.join(root,'node_modules/lottie-web/build/player/lottie_light.min.js');
      else if (/^\/assets\/[a-f0-9-]+\.(png|jpg|webp|gif|webm|mp4|json|woff2|svg)$/.test(route)) file = path.join(dataDir, route.slice(1));
      else {
        const routes = { '/': 'index.html', '/control': 'index.html', '/overlay': 'overlay.html', '/vote': 'vote.html' };
        const name = routes[route] || route.slice(1);
        if (!/^[a-zA-Z0-9_.-]+$/.test(name)) return json(res, 404, { error: 'Не знайдено' });
        file = path.join(root, 'public', name);
      }
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return json(res, 404, { error: 'Не знайдено' });
      if(route.startsWith('/assets/'))res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; sandbox");
      if(/\.(webm|mp4)$/.test(route))return sendMovie(req,res,file,mime[path.extname(file)]);
      res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      if (req.method === 'HEAD') res.end(); else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
    } catch (error) {
      recentErrors.unshift({time:new Date().toISOString(),method:req.method,status:error.status|| (error instanceof InputError?400:500),kind:error.name});
      recentErrors.length=Math.min(100,recentErrors.length);
      if (!res.headersSent) json(res, error.status || (error instanceof InputError ? 400 : 500), { error: error instanceof InputError || error.status ? error.message : 'Помилка сервера або OBS. Перевірте підключення.' });
      else res.end();
      if (!(error instanceof InputError) && !error.status) log('http',error.code || error.name);
    }
  });
  const heartbeat = setInterval(() => {
    for (const c of clients) {
      if(c.res.destroyed||c.res.writableEnded){clients.delete(c);continue}
      if (c.kind === 'control' && c.sessionExpiry <= Date.now()) {
        clients.delete(c);
        c.res.end();
        continue;
      }
      c.res.write(`event: clock\ndata: ${Date.now()}\n\n`);
    }
    for (const [key, value] of rate) if (value.until < Date.now()) rate.delete(key);
    for (const [key, until] of sessions) if (until < Date.now()) sessions.delete(key);
  }, 5000); heartbeat.unref();
  let hardware;
  async function enableHardware(){
    let WebSocketServer;
    try{({WebSocketServer}=await import('ws'))}catch{return}
    hardware=new WebSocketServer({noServer:true,maxPayload:512,perMessageDeflate:false});
    server.on('upgrade',(req,socket,head)=>{
      if(!local(req)||req.headers.origin||req.url!=='/api/deck'||!equal(req.headers.authorization,'Bearer '+deckKey))return socket.destroy();
      hardware.handleUpgrade(req,socket,head,ws=>{
        ws.on('error',()=>ws.terminate());
        ws.on('message',async msg=>{
          try{ws.send(JSON.stringify(await trigger(JSON.parse(msg.toString()).pad)))}
          catch{ws.send('{"ok":false}')}
        });
      });
    });
  }
  let desktopId;
  return {
    // Only the local desktop IPC handler has this capability. LAN operators
    // receive names and opaque IDs and can fire a configured pad.
    sceneList(){
      return {project:state.projectId||'main',scenes:structuredClone(state.videoScenes||[])};
    },
    editScene(project,id,scene){
      if(!desktopFrames||project!==(state.projectId||'main'))throw Error('Project changed');
      const scenes=[...(state.videoScenes||[])];
      const index=scenes.findIndex(row=>row.id===id);
      if(id&&index<0)throw Error('Scene missing');
      if(scene){
        if(scenes.some(row=>row.name===scene.name&&row.id!==id))throw Error('Назва зайнята / Name in use');
        const row={...structuredClone(scene),id:id||randomUUID()};
        if(id)scenes[index]=row;
        else scenes.push(row);
      }else{
        if(index<0)throw Error('Scene missing');
        scenes.splice(index,1);
      }
      const previous=state;
      state={...state,videoScenes:scenes,revision:state.revision+1,deckVersion:randomUUID()};
      try{persist()}catch(error){state=previous;throw error}
      broadcast();
      return this.sceneList();
    },
    desktopSession() {
      if(!desktopId) {
        desktopId = token();
        sessions.set(desktopId, Number.MAX_SAFE_INTEGER);
        startup = setTimeout(autoConnect,350);
      }
      return 'studio_session='+desktopId;
    },
    // The trusted desktop creates one invitation at a time. Never put
    // permanent operator credentials in the QR or remote session metadata.
    invite(){
      if(!desktopId||!server.listening)throw Error('LAN offline');
      invitation={key:token(),pin:String(randomInt(10000000,100000000)),expires:Date.now()+120000};
      return {...invitation};
    },
    async stopRemote() {
      invitation=null;
      if(!server.listening)return;
      const stopped = new Promise(resolve=>server.close(resolve));
      hardware?.clients.forEach(ws=>ws.terminate());
      server.closeAllConnections();
      for(const key of sessions.keys())if(key!==desktopId)sessions.delete(key);
      await stopped;
    },
    server, secrets, getState: () => structuredClone(state),
    async start(listenPort=port) {
      if(!Number.isInteger(listenPort)||listenPort<0||listenPort>65535)throw Error('Invalid port');
      if(server.listening)return server.address();
      refreshAddresses();
      await new Promise((resolve,reject)=>{
        const listening=()=>{server.off('error',failed);resolve()};
        function failed(error){server.off('listening',listening);reject(error)}
        server.once('error',failed);
        server.listen(listenPort,host,listening);
      });
      log('server','listening '+server.address().port);
      if(!hardware)await enableHardware().catch(()=>log('deck','WebSocket unavailable'));
      if(!desktopId)startup=setTimeout(autoConnect,350);
      return server.address();
    },
    async close() { manual.add('obs');obsAttempt++;clearTimeout(startup);sequence.cancel();await mixer.close();await atem.close();hardware?.clients.forEach(ws=>ws.terminate());clearTimeout(deadline);clearInterval(heartbeat); obs.disconnect(); for (const c of clients) c.res.end(); clients.clear(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); },
    addresses,refreshAddresses
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = createOverlayServer();
  try {
    const address = await app.start();
    const local = `http://127.0.0.1:${address.port}`;
    console.log(`\n  LazyCue / OBS Studio\n\n  Панель: ${local}/control\n  Код оператора: ${app.secrets.control}\n  OBS Browser Source: ${local}/overlay?key=${app.secrets.overlay}\n\n  Оператор у мережі:\n${app.addresses.map(ip => `  http://${ip}:${address.port}/control`).join('\n')}\n\n  Не закривайте це вікно під час ефіру. Зупинка: Ctrl+C\n`);
    if (process.argv.includes('--open')) {
      const url = `${local}/control#token=${app.secrets.control}`;
      const launch = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
      const child = spawn(...launch, { stdio: 'ignore' }); child.on('error', () => {}); child.unref();
    }
    const stop = () => app.close().then(() => process.exit());
    process.on('SIGINT', stop); process.on('SIGTERM', stop);
  } catch (error) { console.error(error.code === 'EADDRINUSE' ? 'Порт 3000 зайнятий. Закрийте інший екземпляр або задайте PORT.' : error.message); process.exitCode = 1; }
}
