import { transitions, initialPads, expireLayers, sizes, backgrounds, mediaSource, effects, markers } from './formats.js?v=f0db03313abb';
const randomUUID = () => crypto.randomUUID();

export class InputError extends Error {}
export const text = (value, max = 500) => {
  if (typeof value !== 'string' || value.length > max) throw new InputError(`Очікується текст до ${max} символів`);
  return value.trim();
};
const choice = (v, options) => {
  if (!options.includes(v)) throw new InputError('Невідоме значення');
  return v;
};
const num = (v, min, max) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new InputError(`Число має бути від ${min} до ${max}`);
  return v;
};
const bool = v => { if (typeof v !== 'boolean') throw new InputError('Очікується так або ні'); return v; };
export const emptyTimer = () => ({ visible: false, defaultLabel:true, label: 'Час на відповідь', durationMs: 60000, remainingMs: 60000, endsAt: null, status: 'ready' });
export function initialState() {
  return {
    version: 1, brandingVersion: 2, revision: 0, output:'1920x1080',
    brand: { name: 'LazyCue', accent: '#a9ef69', theme: 'midnight', motion: 'wipe', design: 'prism', second: '#68b9ff', pace: 640, anchor: 'left', typeface: 'sans', backdrop: 'waves', reducedMotion: false, scale: 1, margin: 72 },
    tickers: [], queue: [], speakers: [], scenes: [], polls: [], activePollId: null,
    live: { images: [], question: null, title: null, timer: emptyTimer(), ticker: { visible: false, defaultText:true, text: 'Свої запитання залишайте в чаті', speed: 80 }, logo: { visible: false, asset: '', position: 'top-right', width: 150 }, pollVisible: false, effect: { kind: 'none', id: '', at: 0 }, slate: { visible: false, title: 'Невдовзі розпочинаємо', subtitle: 'Дякуємо, що ви з нами', countdown: false } },
    history: []
  };
}
// Only replace former factory names once. Never rewrite captions or user-chosen project names.
export function upgradeBranding(state) {
  for (const project of [state, ...Object.values(state.archive || {})]) {
    if (project.brandingVersion >= 2) continue;
    const defaults = project.brandingVersion ? ['Overlazy'] : ['Overlazy', 'CueWeft', 'Overlay Studio'];
    for (const item of [project, ...(project.scenes || [])]) {
      if (defaults.includes(item.brand?.name)) item.brand.name = 'LazyCue';
    }
    const main = project.projects?.find(p => p.id === 'main');
    if (main?.name === 'Overlazy' && !project.projects.some(p => p.name === 'LazyCue')) main.name = 'LazyCue';
    for (const pad of project.pads || []) {
      if (pad.type === 'slate.set' && pad.data?.title === 'Overlazy') pad.data.title = 'LazyCue';
      if (pad.type === 'ticker.set' && pad.data?.text === 'Overlazy') pad.data.text = 'LazyCue';
    }
    project.brandingVersion = 2;
  }
  return state;
}

export function timerRemaining(timer, now = Date.now()) {
  return timer.status === 'running' ? Math.max(0, timer.endsAt - now) : timer.remainingMs;
}
export function liveState(state) {
  const poll = state.polls.find(p => p.id === state.activePollId);
  return { output:state.output, revision: state.revision, brand: state.brand, live: state.live, poll: state.live.pollVisible && poll ? poll : null };
}
const mustFind = (list, id) => { const item = list.find(q => q.id === id); if (!item) throw new InputError('Елемент не знайдено'); return item; };
function question(data) {
  const body = text(data.text, 600);
  if (!body) throw new InputError('Введіть запитання');
  return { id: data.id || randomUUID(), name: text(data.name || 'Учасник', 80), text: body, tag: text(data.tag || 'Запитання аудиторії', 60), done: false };
}
function title(data) {
  const name = text(data.name, 80);
  if (!name) throw new InputError('Введіть ім’я');
  return { name, role: text(data.role || '', 120) };
}
function color(v){
 if(typeof v!=='string'||!/^#[a-f0-9]{6}$/i.test(v))throw new InputError('Color');
 return v;
}
function design(layers){
 if(!Array.isArray(layers)||layers.length>32)throw new InputError('1–32 layers');
 return layers.map(l=>{
  const asset=l.asset?text(l.asset,160):'';
  if(asset&&!mediaSource('image',asset)&&!/^\/assets\/[a-f0-9-]+\.(webm|mp4|json|svg)$/.test(asset))throw new InputError('Image');
  return {kind:choice(l.kind,['text','box','image']),asset,value:text(l.value,500),
   x:num(l.x,0,100),y:num(l.y,0,100),w:num(l.w,1,150),h:num(l.h,1,150),angle:num(l.angle,-180,180),
   size:num(l.size,1,35),radius:num(l.radius,0,50),opacity:num(l.opacity,0,100),border:num(l.border,0,20),
   ink:color(l.ink),fill:color(l.fill),end:color(l.end),bg:bool(l.bg),gradient:bool(l.gradient),shadow:bool(l.shadow),
   font:typeof l.font==='string'&&/^\/assets\/[a-f0-9-]+\.woff2$/.test(l.font)?l.font:choice(l.font,['system-ui','Georgia','monospace','Arial','Verdana','Impact']),locked:bool(l.locked),
   loop:choice(l.loop,['none','float','shine','pulse','wave']),group:text(l.group||'',50)};
 });
}
// A copy owns new ballots, but buttons and linked actions must still select its polls.
function resetCopiedPolls(project) {
  const ids = new Map();
  for (const poll of project.polls) {
    const id = randomUUID();
    ids.set(poll.id, id);
    Object.assign(poll, {id, status:'draft', reveal:false});
    for (const option of poll.options) option.votes = 0;
  }
  project.activePollId = ids.get(project.activePollId) ?? null;
  function rebind(action) {
    if (action.type === 'multi') action.data.steps.forEach(rebind);
    if (action.type === 'poll.select' && ids.has(action.data.id)) {
      action.data.id = ids.get(action.data.id);
    }
  }
  project.pads?.forEach(rebind);
  project.presets?.forEach(rebind);
}

function localClip(data){
  const source=mediaSource('video',text(data.source,160));
  if(!source.startsWith('/assets/'))throw new InputError('MP4 / WebM');
  return {source,duration:num(data.duration,1,86400000),audio:bool(data.audio??false)};
}
const padTypes=['video.take','obs.audio','preset','multi','rode','clip.take','poll.select','atem','image.hide','timer.reset','poll.open','poll.close','slate.set','slate.hide','timer.take','timer.visible','timer.pause','timer.start','ticker.set','ticker.take','ticker.hide','question.take','question.hide','title.take','title.hide','effect.fire','poll.visible','poll.reveal','scene.take','design.take','design.hide','live.clear','image.take'];

function padData(state,type,payload,step=false){
  if(!payload||typeof payload!=='object'||Array.isArray(payload)||JSON.stringify(payload).length>180000)throw new InputError('Pad');
  if(step&&type==='delay'){num(payload.ms,50,3600000);return}
  if(step&&type==='wait.slate')return;
  if(type==='clip.take')localClip(payload);
  if(type==='slate.set'&&payload.after&&payload.countdown)localClip(payload.after);
  if(type==='rode'&&payload.action==='level'){
    if(!Number.isInteger(payload.ms??0))throw new InputError('RØDE · ms');
    num(payload.ms??0,0,30000);num(payload.value,0,1);
  }
  choice(type,padTypes);
  if(type==='video.take')mustFind(state.videoScenes||[],payload.id);
  if(type==='preset')mustFind(state.presets||[],payload.id);
  if(type==='obs.audio'){
    if(!text(payload.inputName,200))throw new InputError('OBS · input');
    choice(payload.action,['restart','stop','mute','level']);
    if(payload.action==='mute')bool(payload.value);
    if(payload.action==='level'){num(payload.ms,0,30000);num(payload.value,0,1)}
  }
  if(type==='atem')choice(payload.action,['preview','program','cut','auto','usk','dsk','macro','ftb','still','pip','transition','audio','tbar','recording','streaming']);
  if(type==='rode')choice(payload.action,['mute','cue','monitor','level','bank','pad','record','monitorMute','marker','sendMute','restore']);
  if(type==='design.take')payload.layers=design(payload.layers);
  if(type==='multi'){
    if(step||!Array.isArray(payload.steps)||!payload.steps.length||payload.steps.length>32)throw new InputError('Multi Action · 1–32');
    for(const item of payload.steps)padData(state,item?.type,item?.data,true);
  }
}
export function applyAction(current, action, now = Date.now()) {
  if (!action || typeof action !== 'object') throw new InputError('Неправильна команда');
  const {archive={},...working}=current;
  const state = structuredClone(working), data = action.data || {};
  if(current.archive)state.archive=archive;
  state.live.images ??= [];
  state.tickers ??= [];
  expireLayers(state.live, now);
  switch (action.type) {
    case 'project.save':
    case 'project.rename':
    case 'project.copy':
    case 'project.new':
    case 'project.load':
    case 'project.delete': {
      const id=state.projectId||'main';
      state.projects??=[{id,name:'LazyCue',at:now}];
      const active=mustFind(state.projects,id);
      const name=text(data.name??'',70);
      if(['project.new','project.copy','project.rename'].includes(action.type)&&(!name||state.projects.some(x=>x.name===name&&x.id!==(action.type==='project.rename'?data.id:''))))throw new InputError('Назва зайнята або порожня / Choose a unique name');
      if(action.type==='project.rename'){mustFind(state.projects,data.id).name=name;break}
      const store=state.archive={...archive};
      if(action.type==='project.delete'){
        mustFind(state.projects,data.id);
        if(data.id===id)throw new InputError('Active project');
        delete store[data.id];state.projects=state.projects.filter(p=>p.id!==data.id);break;
      }
      active.at=now;
      if(data.layers)state.artDraft=design(data.layers);
      if(action.type==='project.save')break;
      const {projects,archive:ignored,history,projectId,revision,...snapshot}=state;
      store[id]=snapshot;
      let next;
      if(action.type==='project.load'){
        mustFind(projects,data.id);
        if(data.id===id||!store[data.id])throw new InputError('Project');
        next=store[data.id];delete store[data.id];state.projectId=data.id;
      }else{
        if(projects.length>=25)throw new InputError('25 projects maximum');
        state.projectId=randomUUID();projects.push({id:state.projectId,name,at:now});
        next=action.type==='project.copy'?structuredClone(snapshot):initialState();
        if(action.type==='project.copy') resetCopiedPolls(next);
      }
      const clean=applyAction({...next,revision:0,history:[]},{type:'live.clear'},now);
      clean.live.timer=emptyTimer();clean.live.slate.endsAt=null;
      clean.polls.forEach(p=>{if(p.status==='open')p.status='closed'});
      return {...clean,deckVersion:randomUUID(),history:[],revision:revision+1,projects,archive:store,projectId:state.projectId};
    }
    case 'desk.save': {
      if(JSON.stringify(data).length>12000||!Array.isArray(data.inputs)||!Array.isArray(data.channels))throw new InputError('Desk');
      const keys=new Set((state.pads||initialPads()).map(p=>p.key).filter(Boolean));
      for(const item of [...data.inputs,...data.channels]){
        text(item.name,40);
        if(item.key){text(item.key,64);if(keys.has(item.key))throw new InputError('Duplicate shortcut');keys.add(item.key)}
      }
      state.desk=structuredClone(data);break;
    }
    case 'preset.delete': {
      mustFind(state.presets||[],data.id);
      if(state.pads?.some(p=>[p,...(p.type==='multi'?p.data.steps:[])].some(a=>a.type==='preset'&&a.data.id===data.id)))throw new InputError('Пресет використовується / Preset in use');
      state.presets=state.presets.filter(p=>p.id!==data.id);break;
    }
    case 'preset.save': {
      state.presets??=[];
      const label=text(data.label,50);
      const item={id:data.id||randomUUID(),label,type:data.type,data:structuredClone(data.data)};
      if(!label||['obs.audio','atem','rode','multi','preset'].includes(item.type)||state.presets.some(p=>p.label===label&&item.id!==p.id))throw new InputError('Preset · name / type');
      padData(state,item.type,item.data);
      if(data.id)Object.assign(mustFind(state.presets,data.id),item);
      else if(state.presets.length<100)state.presets.push(item);
      else throw new InputError('100 presets');
      break;
    }
    case 'preset': {
      const item=mustFind(state.presets||[],data.id);
      return applyAction(current,item,now);
    }
    case 'deck.move': {
      if(data.revision!=null&&data.revision!==state.revision)throw new InputError('Пульт змінився / Desk changed');
      state.pads??=initialPads();
      if(![data.index,data.to].every(i=>Number.isInteger(i)&&state.pads[i]))throw new InputError('Pad');
      state.pads.splice(data.to,0,...state.pads.splice(data.index,1));break;
    }
    case 'deck.save': {
      const index=num(data.index,0,31);
      if(!Number.isInteger(index))throw new InputError('Index');
      state.pads??=initialPads();
      const {key,midi,label,type}=data;
      if(index>state.pads.length||state.pads.some((p,i)=>i!==index&&((key&&p.key===key)||(midi&&p.midi===midi))))throw new InputError('Duplicate shortcut / MIDI');
      if(key&&state.desk?.inputs?.some(i=>i.key===key))throw new InputError('Duplicate ATEM shortcut');
      const payload=structuredClone(data.data);
      padData(state,type,payload);
      state.pads[index]={key:text(key,64),midi:text(midi,40),label:text(label,50),type:choice(type,padTypes),data:payload,color:color(data.color),wide:!!data.wide};
      if(Number.isInteger(data.to)&&state.pads[data.to]&&data.to!==index)state.pads.splice(data.to,0,...state.pads.splice(index,1));
      break;
    }
    case 'deck.remove': {
      state.pads??=initialPads();
      if(Number.isInteger(data.index)&&state.pads[data.index])state.pads.splice(data.index,1);
      break;
    }
    case 'deck.fire': {
      const pad=(state.pads??initialPads())[data.index];
      if(!Number.isInteger(data.index)||!pad)throw new InputError('Pad');
      return applyAction(current,{type:choice(pad.type,padTypes),data:pad.data},now);
    }
    case 'design.take': state.live.design=design(data.layers);break;
    case 'design.hide': state.live.design=[];break;
    case 'question.save': {
      const q = question(data);
      if (data.id) Object.assign(mustFind(state.queue, data.id), q);
      else { if (state.queue.length >= 200) throw new InputError('Черга: максимум 200 запитань'); state.queue.unshift(q); }
      break;
    }
    case 'question.take': state.live.question = { ...mustFind(state.queue, data.id), takeId: randomUUID() }; break;
    case 'question.hide': state.live.question = null; break;
    case 'question.done': mustFind(state.queue, data.id).done = bool(data.done); break;
    case 'question.delete':
      mustFind(state.queue, data.id);
      state.queue = state.queue.filter(q => q.id !== data.id); break;
    case 'title.take': state.live.title = { ...title(data), takeId: randomUUID() }; break;
    case 'title.hide': state.live.title = null; break;
    case 'speaker.save':
      if (state.speakers.length >= 30) throw new InputError('Максимум 30 ведучих');
      state.speakers.push({ id: randomUUID(), ...title(data) }); break;
    case 'speaker.delete': state.speakers = state.speakers.filter(s => s.id !== data.id); break;
    case 'timer.take':
    case 'timer.set': {
      const seconds = num(data.seconds, 1, 86400);
      state.live.timer = { ...emptyTimer(), takeId:randomUUID(), autoHide:bool(data.autoHide??false), defaultLabel:false, label: text(data.label || 'Час на відповідь', 80), durationMs: seconds * 1000, remainingMs: seconds * 1000, visible: true };
      if(action.type==='timer.take')Object.assign(state.live.timer,{status:'running',endsAt:now+seconds*1000});
      break;
    }
    case 'timer.start': {
      const t = state.live.timer;
      if (t.status !== 'running' || timerRemaining(t, now) === 0) { const remaining = timerRemaining(t, now); t.endsAt = now + (remaining > 0 ? remaining : t.durationMs); t.status = 'running'; t.visible = true; }
      break;
    }
    case 'timer.pause': { const t = state.live.timer; t.remainingMs = timerRemaining(t, now); t.status = 'paused'; t.endsAt = null; break; }
    case 'timer.reset': { const t = state.live.timer; t.status = 'ready'; t.endsAt = null; t.remainingMs = t.durationMs; break; }
    case 'timer.visible': state.live.timer.visible = bool(data.visible); break;
    case 'ticker.save': {
      const name=text(data.name,80),body=text(data.text,800),speed=num(data.speed,20,200);
      if(!name||!body)throw new InputError('Вкажіть назву й текст рядка');
      if(state.tickers.length>=60)throw new InputError('Максимум 60 шаблонів');
      state.tickers.unshift({id:randomUUID(),name,text:body,speed});break;
    }
    case 'ticker.delete': state.tickers=state.tickers.filter(t=>t.id!==data.id);break;
    case 'ticker.take': {
      const {text,speed}=mustFind(state.tickers,data.id);
      state.live.ticker={visible:true,text,speed};break;
    }
    case 'ticker.hide': state.live.ticker.visible=false;break;
    case 'image.take': {
      const list=state.live.images;
      const asset=mediaSource('image',text(data.asset,150));
      if(!asset)throw new InputError('Оберіть завантажене зображення');
      const image={asset,x:num(data.x,0,100),y:num(data.y,0,100),width:num(data.width,2,150),
        height:num(data.height,2,150),angle:num(data.angle,-180,180),fit:choice(data.fit,['contain','fill'])};
      if(data.id)Object.assign(mustFind(list,data.id),image);
      else {
        if(list.length>=12)throw new InputError('Максимум 12 зображень');
        list.push({...image,id:randomUUID()});
      }
      break;
    }
    case 'image.hide': state.live.images=state.live.images.filter(i=>i.id!==data.id);break;
    case 'ticker.set': state.live.ticker = { visible: bool(data.visible), text: text(data.text, 800), speed: num(data.speed ?? 80, 20, 200) }; break;
    case 'logo.set': {
      const asset = text(data.asset || '', 150);
      if (asset && !/^\/assets\/[a-f0-9-]+\.(png|jpg|webp|gif)$/.test(asset)) throw new InputError('Оберіть завантажене зображення');
      state.live.logo = { visible: bool(data.visible), asset, width: num(data.width ?? 150, 50, 600), position: choice(data.position || 'top-right', ['top-right', 'top-left']) }; break;
    }
    case 'placement.set': {
      const id=choice(data.id,['question','title','timer','ticker','poll']);
      state.brand.placements??={};
      state.brand.placements[id]={x:num(data.x,-100,100),y:num(data.y,-100,100),zoom:num(data.zoom,20,200),angle:num(data.angle,-180,180)};
      break;
    }
    case 'brand.set': {
      if (!/^#[0-9a-f]{6}$/i.test(data.accent)) throw new InputError('Неправильний колір');
      if (data.second !== undefined && !/^#[0-9a-f]{6}$/i.test(data.second)) throw new InputError('Неправильний колір');
      state.brand = {
        placements:state.brand.placements||{},design: choice(data.design ?? 'prism',['prism','signal','soft']),
        second: data.second ?? '#68b9ff', pace:num(data.pace ?? 640,200,1400),
        anchor:choice(data.anchor ?? 'left',['left','center','right']),
        typeface:choice(data.typeface ?? 'sans',['sans','serif','mono']),
        backdrop:choice(data.backdrop ?? 'waves',['waves','orbit','plain']),
        name: text(data.name, 100), accent: data.accent, theme: choice(data.theme, ['midnight', 'light', 'glass']), motion: choice(data.motion, transitions), reducedMotion: bool(data.reducedMotion), scale: num(data.scale, 0.7, 1.3), margin: num(data.margin, 20, 160) }; break;
    }
    case 'output.set': state.output=choice(data.size,sizes);break;
    case 'slate.hide': state.live.slate.visible=false;break;
    case 'clip.take': {
      const clip=localClip(data);
      state.live.slate={...clip,visible:true,background:'video',layout:'full',clip:true,
        autoHide:true,loop:false,countdown:false,seconds:clip.duration/1000,title:'',subtitle:'',
        takeId:randomUUID(),endsAt:now+clip.duration};
      break;
    }
    case 'slate.set': {
      const background=choice(data.background??'waves',Object.keys(backgrounds));
      const source=mediaSource(background,text(data.source||'',2048));
      if(!source && ['image','video','youtube'].includes(background))throw new InputError('Перевірте джерело фону');
      const seconds=num(data.seconds??300,1,86400);
      const layout=background==='youtube'?choice(data.layout??'side',['full','strip','side']):
        background==='video'?choice(data.layout??'cover',['cover','full']):'cover';
      state.live.slate={layout,autoHide:bool(data.autoHide??false),
        buildUp:bool(data.buildUp??false),buildSeconds:num(data.buildSeconds??10,1,86400),
        buildStyle:choice(data.buildStyle??'pulse',['pulse','glow','both']),visible:bool(data.visible),title:text(data.title,120),subtitle:text(data.subtitle||'',180),
        countdown:layout!=='full'&&bool(data.countdown??false),seconds,endsAt:now+seconds*1000,background,source,
        loop:bool(data.loop??true),shade:num(data.shade??45,0,95),takeId:randomUUID()};
      if(data.after&&state.live.slate.countdown){
        state.live.slate.after=localClip(data.after);
        state.live.slate.autoHide=true;
      }
      break;
    }
    case 'effect.fire': {
      const kind=choice(data.kind,[...Object.keys(effects),'none']);
      const fx={kind,id:randomUUID(),at:now};
      if(effects[kind]?.[2]||markers.includes(kind)){
        fx.duration=num(data.duration??effects[kind][1],2000,20000);
        if(markers.includes(kind)){
          fx.x=num(data.x??50,0,100);fx.y=num(data.y??50,0,100);
          fx.size=num(data.size??100,40,200);
        }else{
          fx.label=text(data.label||'',100)||effects[kind][2];
          fx.position=choice(data.position??'top',['top','middle','bottom']);
        }
      }
      state.live.effect=fx;break;
    }
    case 'poll.create': {
      const q = text(data.question, 180);
      if (!q || !Array.isArray(data.options) || data.options.length < 2 || data.options.length > 6) throw new InputError('Потрібне запитання та 2–6 варіантів');
      const options = data.options.map(label => ({ id: randomUUID(), label: text(label, 100), votes: 0 }));
      if (options.some(o => !o.label)) throw new InputError('Заповніть усі варіанти');
      if (state.polls.length >= 30) throw new InputError('Максимум 30 голосувань');
      const poll = { id: randomUUID(), question: q, options, status: 'draft', reveal: false };
      state.polls.forEach(p => { if (p.status === 'open') p.status = 'closed'; });
      state.polls.unshift(poll); state.activePollId = poll.id; state.live.pollVisible = false; break;
    }
    case 'poll.select':
      mustFind(state.polls, data.id);
      state.polls.forEach(p => { if (p.status === 'open') p.status = 'closed'; });
      state.activePollId = data.id; state.live.pollVisible = false; break;
    case 'poll.open': { const p = mustFind(state.polls, state.activePollId); p.status = 'open'; break; }
    case 'poll.close': mustFind(state.polls, state.activePollId).status = 'closed'; break;
    case 'poll.visible': state.live.pollVisible = bool(data.visible); break;
    case 'poll.reveal': mustFind(state.polls, state.activePollId).reveal = bool(data.reveal); break;
    case 'poll.adjust': {
      const poll = mustFind(state.polls, state.activePollId);
      const option = mustFind(poll.options, data.optionId);
      choice(data.delta, [-1, 1]);
      option.votes = Math.max(0, option.votes + data.delta); break;
    }
    case 'poll.vote': {
      const p = mustFind(state.polls, state.activePollId);
      if (p.id !== data.pollId || p.status !== 'open') throw new InputError('Голосування закрите');
      mustFind(p.options, data.optionId).votes += 1; break;
    }
    case 'scene.save': {
      if (state.scenes.length >= 20) throw new InputError('Максимум 20 сцен');
      const name = text(data.name, 80); if (!name) throw new InputError('Назвіть сцену');
      const live = structuredClone(state.live); live.timer = emptyTimer(); live.pollVisible = false; live.slate.countdown = false; delete live.slate.after; live.effect.kind = 'none';
      state.scenes.push({ id: randomUUID(), name, live, brand: structuredClone(state.brand) }); break;
    }
    case 'scene.take': {
      const scene = mustFind(state.scenes, data.id);
      state.live = structuredClone(scene.live);
      if(state.live.slate.clip){
        state.live.slate.takeId=randomUUID();
        state.live.slate.endsAt=now+state.live.slate.seconds*1000;
      }
      state.brand = structuredClone(scene.brand); break;
    }
    case 'scene.delete': state.scenes = state.scenes.filter(s => s.id !== data.id); break;
    case 'live.clear': {
      state.live.question = null; state.live.title = null; state.live.timer.visible = false;
      state.live.design=[]; state.live.images=[]; state.live.ticker.visible = false; state.live.logo.visible = false; state.live.pollVisible = false;
      state.live.slate.visible = false; state.live.effect = { kind: 'none', id: randomUUID(), at: now }; break;
    }
    default: throw new InputError('Невідома команда');
  }
  if (['deck.save','deck.remove','deck.move','preset.save','preset.delete','desk.save'].includes(action.type)) {
    state.deckVersion = randomUUID();
  }
  state.revision += 1;
  if (action.type !== 'poll.vote') state.history = [{ id: randomUUID(), action: action.type, at: now }, ...state.history].slice(0, 60);
  return state;
}
