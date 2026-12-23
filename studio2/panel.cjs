const {ipcRenderer:ipc,sharedTexture}=require('electron');
const call=(cmd,arg)=>ipc.invoke('studio',cmd,arg);
const $=id=>document.getElementById(id);
window.addEventListener('DOMContentLoaded',()=>{
  const en=document.documentElement.lang==='en';
  const t=(uk,eng)=>en?eng:uk;
  const style=document.createElement('style');
  style.textContent=[
    'body:not([data-workspace="connect"]) #lc-net{display:none}',
    '#lc-strip{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin:0 0 10px;padding:8px;border:1px solid #8893a43b;border-radius:12px;background:#8893a40c}',
    '#lc-strip :is(button,select),#lc-net button{margin:0;font:600 12px Segoe UI,sans-serif;padding:7px 10px;border:1px solid #8995a64a;border-radius:7px;height:34px;cursor:pointer}',
    '#lc-strip select{max-width:260px;min-width:135px;flex:1}#lc-strip option{background:#171c24;color:white}',
    '#lc-strip button[aria-pressed=true]{background:#bbfa7a;color:#17210c}#lc-strip button:hover{border-color:#9ed866}',
    '#lc-strip small{font-size:11px;max-width:196px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-right:auto}',
    '#lc-strip small[data-error=true]{color:#ec6262} #lc-net{margin-bottom:10px;overflow-wrap:anywhere;font-size:12px;line-height:1.7;user-select:text}',
    '.lc-feed{position:absolute;width:100%;height:100%;inset:0;object-fit:contain;pointer-events:none}',
    '#preview,#logout,#open-overlay,.local-badge{display:none!important}.rehearsal .preview-wrap iframe{z-index:1}',
    '.program .preview-wrap:after{display:none}#lc-strip b{font:700 11px Segoe UI;letter-spacing:1.2px;padding:0 5px}',
    '#lc-options{margin-bottom:10px;display:flex;align-items:center;flex-wrap:wrap;gap:12px;font-size:12px}',
    '#lc-options[hidden]{display:none}#lc-options select{max-width:260px;font-size:12px;padding:6px}',
    '#lc-options label{display:flex;align-items:center;gap:5px;margin:0}#lc-options output{overflow-wrap:anywhere}',
    '#lc-strip #lc-record[aria-pressed=true]{background:#fa5950;color:white}#lc-strip #lc-record{color:#ff776e}',
    '#lc-strip small{overflow:hidden;max-width:160px}#lc-net{background:#87909c15;padding:12px;border-radius:8px}',
    '#lc-net button{margin-right:8px}#lc-net code{user-select:all}#lc-net strong{letter-spacing:2px;font-size:22px}#lc-net img{display:block;margin:8px 0}',
    '#lc-strip{padding:0;margin:0;border:0;background:transparent;flex-wrap:nowrap}#lc-strip button{white-space:nowrap;height:29px;min-height:0;padding:3px 9px}',
    '#lc-options{display:grid;gap:12px}#lc-options>section:not([hidden]),#lc-lan-box:not([hidden]){display:flex;align-items:center;flex-wrap:wrap;gap:14px;padding:16px;border:1px solid var(--border);border-radius:12px;background:var(--panel)}',
    '#lc-options h3{width:100%;font-size:14px;margin:0}#lc-options :is(input,select){max-width:100%;width:auto}#lc-options label{flex-wrap:wrap}#lc-options input[type=range]{width:132px}#lc-options output{max-width:100%}',
    '#lc-options #lc-info{font-size:12px;overflow-wrap:anywhere}#lc-info[data-error=true]{color:#ef6655}#lc-lan-box{margin-bottom:12px}#lc-net{width:100%;margin:0;white-space:pre-line}#lc-net output{display:block;color:var(--accent);margin:8px 0}#lc-port{width:95px}',
    '#lc-net .studio-tools{margin-bottom:8px}#lc-net img{height:auto}#lc-options #lc-perf{line-height:1.6}#lc-strip [aria-pressed=true]{box-shadow:0 0 0 1px currentColor}',
    '@media(max-width:1100px){.embedded #about,.embedded #clock{display:none}}@media(max-width:780px){#lc-strip button{font-size:10px;padding:3px 5px}.embedded .breadcrumb{display:none}}',
    '#lc-input{min-width:145px;max-width:240px}#lc-strip b{font-family:inherit}'
  ].join('\n');
  document.head.append(style);
  document.title='LazyCue Studio 3 Alpha';
  $('about').textContent='LazyCue Studio · 3.0.0-alpha.5';
  const strip=document.createElement('section');
  strip.id='lc-strip';
  strip.innerHTML='<select id="lc-input"></select><button id="lc-rescan">↻</button><button id="lc-take"></button><small id="lc-info" role="status">TEST</small><button id="lc-record">● REC</button><button id="lc-camera"></button><button id="lc-lan"></button>';
  const net=document.createElement('section');
  net.id='lc-net';
  net.hidden=true;
  const options=document.createElement('section');
  options.id='lc-options';
  options.hidden=true;
  options.innerHTML='<label><span></span><select id="lc-audio"></select></label><label><span></span><select id="lc-transition"><option value="0">Cut</option><option value="400">Fade · 400 ms</option><option value="900">Fade · 900 ms</option></select></label><label><span></span><select id="lc-pip"></select></label><output id="lc-saved"></output>';
  document.querySelector('.monitors').before(strip,options,net);
  const controls=document.createElement('div');
  controls.style.cssText='display:flex;flex-wrap:wrap;gap:12px;align-items:center;width:100%';
  controls.innerHTML='<label>Mix B <select id="lc-b"></select></label><label>A <input type="range" id="gain-a" min="0" max="150" value="100"></label><label>B <input type="range" id="gain-b" min="0" max="150" value="100"></label><label>Delay (ms) <input type="number" style="width:72px" id="delay" min="-120" max="1500" value="0"></label><label>LUT <input type="file" accept=".cube" id="lut" style="width:182px"></label><button id="lut-clear">× LUT</button><label>RTMP(S) / SRT <input id="stream" type="password" autocomplete="off" placeholder="rtmps://…"></label><button id="broadcast">REC + LIVE</button>';
  options.append(controls);
  const encoder=document.createElement('select');
  encoder.id='lc-encoder';
  for(const [id,label] of [['auto',t('Авто','Auto')],['h264_amf','AMD AMF'],['h264_nvenc','NVIDIA NVENC'],['h264_qsv','Intel Quick Sync'],['libx264','CPU · x264']])
    encoder.add(new Option(label,id));
  encoder.value=localStorage.getItem('lc-encoder')||'auto';
  if(!encoder.value)encoder.value='auto';
  encoder.onchange=()=>localStorage.setItem('lc-encoder',encoder.value);
  const label=document.createElement('label');
  label.append('LIVE · H.264 ',encoder);
  const gpu=document.createElement('input');
  gpu.type='checkbox';
  gpu.checked=localStorage.getItem('lc-gpu')!=='off';
  gpu.onchange=()=>localStorage.setItem('lc-gpu',gpu.checked?'auto':'off');
  const render=document.createElement('label');
  render.append(gpu,t('GPU для кадрів REC','GPU for REC frames'));
  controls.insertBefore(render,$('stream').parentElement);
  controls.insertBefore(label,$('stream').parentElement);
  const quality=document.createElement('div');
  quality.style.cssText='display:flex;align-items:center;flex-wrap:wrap;gap:10px;width:100%';
  options.append(quality);
  const settings={};
  function preference(key,title,values){
    const box=document.createElement('label');
    const select=document.createElement('select');
    select.id='lc-'+key;
    for(const [value,text] of values)select.add(new Option(text,value));
    const saved=localStorage.getItem(select.id);
    if(values.some(([value])=>String(value)===saved))select.value=saved;
    select.onchange=()=>localStorage.setItem(select.id,select.value);
    box.append(title,select);quality.append(box);
    settings[key]=select;
  }
  preference('latency',t('Буфер','Buffer'),[['balanced',t('Збалансований','Balanced')],
    ['interactive',t('Мала затримка','Low latency')],['playback',t('Стабільний','Stable')]]);
  preference('channels',t('Запит входу','Input request'),[[2,'Stereo'],[1,'Mono']]);
  preference('audioRate','Opus',[[192000,'192 kbps'],[256000,'256 kbps']]);
  preference('videoRate','VP8',[[8000000,'8 Mbps'],[12000000,'12 Mbps'],[16000000,'16 Mbps']]);
  preference('liveRate','LIVE H.264',[[0,t('Авто за профілем','Auto by profile')],[4500,'4.5 Mbps'],[6000,'6 Mbps'],[9000,'9 Mbps'],[12000,'12 Mbps']]);
  $('delay').value=localStorage.getItem('lc-sync')||0;
  $('delay').parentElement.firstChild.textContent=t('Синхронізація REC / LIVE, мс (+ звук, − відео) ','REC / LIVE sync, ms (+ audio, − video) ');
  $('delay').onchange=()=>localStorage.setItem('lc-sync',String(Math.max(-120,Math.min(1500,+$('delay').value||0))));
  const hint=document.createElement('small');
  hint.textContent=t('У Meet звук іде з обраного там мікрофона. Затримка та лімітер діють лише на REC / LIVE.',
    'Meet uses its own microphone selection. Delay and limiter affect REC / LIVE only.');
  quality.append(hint);
  const meters=document.createElement('div');
  meters.style.cssText='display:flex;gap:12px;align-items:center;flex-wrap:wrap;width:100%;font-variant-numeric:tabular-nums';
  options.append(meters);
  const readings=['A','B','OUT'].map(name=>{
    const group=document.createElement('div');
    group.style.cssText='display:grid;gap:4px;flex:1 1 170px';
    const text=document.createElement('span'),bar=document.createElement('meter');
    bar.setAttribute('aria-label',name+' dBFS');
    bar.min=-60;bar.max=4;bar.low=-6;bar.high=0;bar.optimum=-18;
    bar.style.cssText='height:14px;width:100%';
    group.append(text,bar);meters.append(group);
    return {name,bar,text};
  });
  const reduction=document.createElement('span'),reset=document.createElement('button');
  reset.textContent=t('Скинути піки','Reset peaks');
  reset.type='button';
  meters.append(reduction,reset);
  const maxima=[0,0,0];
  function levels({peaks,formats}){
    const db=v=>v>0?20*Math.log10(v):-Infinity;
    const label=v=>db(v)<-60?'−∞':db(v).toFixed(1);
    readings.forEach(({name,bar,text},i)=>{
      const value=peaks[i];
      maxima[i]=Math.max(maxima[i],value);
      bar.value=Math.max(-60,db(value));
      text.style.color=maxima[i]>=1?'#f07878':'';
      text.textContent=name+'  '+label(value)+' dBFS · max '+label(maxima[i]);
      bar.title=text.title=formats[i]||'';
    });
    reduction.textContent='LIM −2 dBFS · '+(peaks[3]>0.001?label(1-peaks[3]):'0')+' dB';
    reduction.style.color=peaks[3]>0.02?'#e2ac51':'';
  }
  reset.onclick=()=>{maxima.fill(0);levels({peaks:[0,0,0,0],formats:[]})};
  reset.onclick();
  ipc.on('audio-levels',(_,data)=>levels(data));
  const perf=document.createElement('output');
  perf.id='lc-perf';
  perf.textContent=t('Збір статистики…','Collecting statistics…');
  perf.style.cssText='font-variant-numeric:tabular-nums;color:inherit';
  perf.setAttribute('aria-live','off');
  options.append(perf);
  ipc.on('performance',(_,s)=>{
    const text=[t('CPU системи ','System CPU ')+s.cpu+'%'];
    const missed=t('пропущено','missed');
    const paths={compat:t('Сумісний','Compatibility'),unavailable:s.gpuCompositing?.startsWith('enabled')?
      t('Сумісний · GPU став доступним після перевірки','Compatibility · GPU became available after startup check'):
      t('Сумісний · GPU не готовий під час запуску','Compatibility · GPU not ready at startup'),
      noTextures:t('Сумісний · немає обміну текстурами','Compatibility · texture sharing unavailable'),
      guard:t('Сумісний · запуск було перервано','Compatibility · interrupted startup'),
      probe:t('Сумісний · тест GPU не пройдено','Compatibility · GPU test failed')};
    if(s.path)text.push('Program · '+(paths[s.path]||s.path));
    if(s.readMisses)text.push(t('Пропуски зчитування GPU ','GPU readback skips ')+s.readMisses);
    if(s.formats)text.push('IN '+s.formats);
    if(s.inputs?.some(input=>input.slow))text.push(t('⚠ Низький FPS на вході. До ефіру перевір «Рух і номер кадру» та камеру напряму.',
      '⚠ Low input FPS. Before going live, check Motion and frame ID and the camera directly.'));
    const m=s.monitor;
    if(m?.enabled)text.push(m.ms===null?t('Program · без оновлень','Program · unchanged'):
      'Program '+m.fps+' FPS · '+t('до полотна ','to canvas ')+m.ms+' '+t('мс','ms')+
      ' · '+t('пік ','peak ')+m.max+' '+t('мс','ms')+' · '+missed+' '+m.skipped);
    if(s.camera){
      const unique=s.clients?.length===1?t(' · нові ',' · new ')+s.clients[0].unique+' FPS':'';
      text.push(s.reading?'CAM '+(s.client?s.client+' · ':'')+t('читання ','reads ')+s.cameraFps+' FPS'+unique+
        ' · '+missed+' '+s.dropped:t('CAM · очікує підключення','CAM · waiting for client'));
    }
    if(s.recording)text.push('REC '+s.recordFps+' FPS · '+missed+' '+s.skipped+' · '+s.renderer);
    if(s.codec)text.push('LIVE '+s.codec+(s.codec==='libx264'&&encoder.value!=='libx264'?t(' (резерв)',' (fallback)'):''));
    perf.textContent=text.join('   |   ');
  });

  const second=$('lc-b');
  function mix(){
    return {videoDelay:Math.min(120,Math.max(0,-$('delay').value||0)),a:+$('gain-a').value/100,b:+$('gain-b').value/100,delay:Math.max(0,Math.min(1500,+$('delay').value||0))/1000};
  }
  for(const key of ['gain-a','gain-b','delay'])$(key).oninput=()=>handle(()=>call('mix',mix()));
  $('lut').onchange=()=>handle(async()=>{
    const file=$('lut').files[0];
    if(!file)return;
    if(file.size>12000000)throw Error('LUT > 12 MB');
    await call('lut',await file.text());
    message(file.name);
  });
  $('lut-clear').onclick=()=>handle(async()=>{await call('lut',null);$('lut').value='';message('LUT OFF')});
  const audio=$('lc-audio'),pip=$('lc-pip'),rec=$('lc-record');
  audio.onchange=()=>localStorage.setItem('studio.mic',audio.value);
  audio.previousElementSibling.textContent=t('Аудіо запису','Recording audio');
  pip.previousElementSibling.textContent=t('У кутку','Picture in picture');
  $('lc-transition').previousElementSibling.textContent=t('Перехід','Transition');
  rec.title=t('Почати або зупинити запис · WebM','Start or stop WebM recording');
  const errors={
    'Mix failed':t('Помилка обробки звуку','Audio processing error'),
    GPU:t('Втрачено контекст GPU. Вимкни GPU для кадрів REC і перезапусти запис','GPU context lost. Disable GPU for REC frames and restart recording'),
    ENOSPC:t('Бракує місця на диску','Disk full'),
    EACCES:t('Немає дозволу на запис','Write permission denied'),
    EPERM:t('Запис файлу заблоковано','File write blocked'),
    NotAllowedError:t('Дозволь доступ до мікрофона','Allow microphone access'),
    NotFoundError:t('Не знайдено аудіовхід','Audio input unavailable'),
    'Audio disconnected':t('Аудіовхід від’єднано','Audio disconnected'),
    'Disk too slow':t('Диск не встигає записувати','Disk too slow'),
    'Write failed':t('Помилка запису файлу','File write failed'),
    auth:t('Сервер відхилив доступ. Перевір ключ','Access denied. Check stream key'),
    dns:t('Перевір ім’я сервера та DNS','Check server name and DNS'),
    tls:t('Помилка захищеного з’єднання TLS','TLS handshake failed'),
    timeout:t('Перевищено час очікування','Connection timed out'),
    network:t('Сервер недоступний або з’єднання втрачено','Server unreachable or disconnected'),
    backlog:t('Мережа не встигає передавати відео','Stream queue full'),
    encoder:t('Помилка запуску кодувальника','Encoder unavailable'),
    unknown:t('Причину не визначено','Unknown cause')
  };
  $('lc-saved').setAttribute('role','status');
  // Keep desktop format distinct from the existing overlay canvas size.
  const block=document.createElement('section');
  block.style.cssText='margin:0 0 16px;padding-bottom:16px;border-bottom:1px solid var(--border)';
  const title=document.createElement('strong');
  title.textContent=t('Відеовихід студії','Studio video output');
  const line=document.createElement('div');
  line.style.cssText='display:flex;gap:8px;align-items:center;margin:10px 0;flex-wrap:wrap';
  const mode=document.createElement('select');
  mode.id='lc-profile';
  mode.setAttribute('aria-label',title.textContent);
  mode.style.width='auto';
  const apply=document.createElement('button');
  apply.type='button';apply.className='primary';apply.id='lc-apply';
  apply.textContent=t('Застосувати профіль','Apply profile');
  const current=document.createElement('span');
  const note=document.createElement('div');
  note.className='note-box';
  note.textContent=t('CAM · RGB/sRGB. LIVE · H.264 BT.709. REC · WebM з можливістю експорту в MP4 BT.709. Частота залежить від джерела, ПК та програми відеозв’язку.',
    'CAM · RGB/sRGB. LIVE · H.264 BT.709. REC · WebM with optional BT.709 MP4 export. Actual FPS depends on the source, computer and video client.');
  const engine=document.createElement('select');
  engine.id='lc-engine';
  engine.disabled=true;
  engine.add(new Option(t('Авто · перевірка Direct3D 11','Auto · test Direct3D 11'),'auto'));
  engine.add(new Option(t('Сумісний · без спільних текстур','Compatibility · no shared textures'),'compat'));
  const engineRow=document.createElement('label');
  const savedMode=document.createElement('small');
  savedMode.setAttribute('role','status');
  engineRow.append(t('Вивід Program','Program output'),engine,savedMode);
  engine.onchange=()=>handle(async()=>{
    await call('program-mode',engine.value);
    savedMode.textContent=t('Збережено. Перезапусти LazyCue після ефіру.','Saved. Restart LazyCue after the show.');
  });
  const inputMode=document.createElement('select');
  inputMode.id='lc-input-mode';
  inputMode.disabled=true;
  inputMode.add(new Option(t('Авто · пряме читання кадрів','Auto · direct frames'),'auto'));
  inputMode.add(new Option(t('Сумісний · відеоелемент','Compatibility · video element'),'video'));
  const inputRow=document.createElement('label');
  inputRow.append(t('Захоплення камери','Camera capture'),inputMode);
  inputMode.onchange=()=>handle(async()=>{
    await call('capture-mode',inputMode.value);
    savedMode.textContent=t('Збережено. Перезапусти LazyCue після ефіру.','Saved. Restart LazyCue after the show.');
  });
  line.append(mode,apply,current);block.append(line,inputRow,engineRow,note);
  let selected,camOn=false,recordOn=false,applying=false;
  function lockMode(){
    mode.disabled=apply.disabled=!selected||camOn||recordOn||applying;
    current.textContent=camOn||recordOn?t('Спершу зупини CAM / REC / LIVE','Stop CAM / REC / LIVE first'):
      selected?t('Активний · ','Active · ')+selected.id:'';
  }
  function showProfile(p){
    selected=p;mode.value=p.id;
    const value=p.width+' × '+p.height+' · '+Number(p.fps.toFixed(2))+' FPS';
    document.body.dataset.studioOutput=value;
    if($('resolution'))$('resolution').textContent=value;
    lockMode();
  }
  lockMode();
  apply.onclick=async()=>{
    applying=true;lockMode();
    try{showProfile(await call('profile',mode.value))}
    catch(e){mode.value=selected.id;message(e.message,true)}
    finally{applying=false;lockMode()}
  };
  const exportButton=document.createElement('button');
  exportButton.type='button';exportButton.hidden=true;
  exportButton.textContent=t('Створити MP4 · BT.709','Export MP4 · BT.709');
  options.append(exportButton);
  exportButton.onclick=async()=>{
    exportButton.disabled=true;
    const original=$('lc-saved').textContent;
    $('lc-saved').textContent=t('Експорт MP4…','Exporting MP4…');
    try{
      const file=await call('export709');
      if(!exportButton.hidden){$('lc-saved').textContent=file;exportButton.hidden=true}
    }catch{
      if(!exportButton.hidden)$('lc-saved').textContent=t('Помилка експорту. Оригінал · ','Export failed. Original · ')+original;
    }finally{exportButton.disabled=false}
  };
  function recordStatus(r){
    recordOn=!!r.recording;lockMode();listen.disabled=recordOn;
    if(recordOn)stopMonitor();
    exportButton.hidden=!r.path||!!r.error;
    rec.disabled=false;choose.disabled=!!r.recording;
    rec.setAttribute('aria-pressed',String(r.recording));
    rec.textContent=r.starting?t('■ Скасувати','■ Cancel'):r.recording?(r.streaming?'■ REC + LIVE':'■ REC'):'● REC';
    gpu.disabled=encoder.disabled=second.disabled=audio.disabled=r.recording;
    $('broadcast').disabled=r.recording;
    $('stream').disabled=r.recording;
    for(const control of Object.values(settings))control.disabled=r.recording;
    if(r.starting){$('lc-saved').textContent='';reset.onclick()}
    if(!r.recording)levels({peaks:[0,0,0,0],formats:[]});
    if(r.path||r.error){
      if(r.error)message(errors[r.error]||r.error,true);

      $('lc-saved').textContent=[errors[r.error]||r.error,r.path].filter(Boolean).join(' · ');
    }
  }
  ipc.on('record',(_,r)=>recordStatus(r));
  ipc.on('stream-error',(_,error)=>{
    rec.textContent='■ REC';

    $('lc-saved').textContent=t('Ефір зупинено, запис триває','Stream stopped, recording continues')+' · '+(errors[error]||errors.unknown);
  });
  $('broadcast').onclick=()=>{if(!$('stream').value.trim())return message(t('Вкажи адресу трансляції','Enter a streaming URL'),true);if(confirm(t('Почати запис та інтернет-трансляцію?','Record and start network broadcast?')))begin($('stream').value)};
  rec.onclick=()=>begin('');
  function begin(url){return handle(async()=>{
    if(rec.disabled)return;
    if(!audio.disabled&&second.value&&audio.value===second.value)throw Error(t('Вибери різні входи','Select different inputs'));
    stopMonitor();rec.disabled=listen.disabled=true;
    try{await call('record',{start:rec.getAttribute('aria-pressed')!=='true',encoder:encoder.value,gpu:gpu.checked,device:{
      matrix:settings.matrix.value,inputs:[audio.value,second.value],mix:mix(),latency:settings.latency.value,
      channels:+settings.channels.value,audioRate:+settings.audioRate.value,videoRate:+settings.videoRate.value,liveRate:+settings.liveRate.value},url});$('stream').value=''}
    catch(e){rec.disabled=listen.disabled=false;throw e}
  })}
  const input=$('lc-input'),info=$('lc-info'),cam=$('lc-camera'),lan=$('lc-lan');
  function message(value,error=false){
    info.dataset.error=String(error);
    info.title=info.textContent=value;
    if(error){
      const alert=$('lc-alert')||document.createElement('output');
      alert.id='lc-alert';alert.className='toast';alert.setAttribute('role','alert');
      alert.textContent=value;alert.style.cssText='display:block;opacity:1;pointer-events:none;z-index:500;background:#ffc1bf;color:#300';
      document.body.append(alert);clearTimeout(message.timer);message.timer=setTimeout(()=>alert.remove(),6500);
    }
  }
  async function handle(fn){
    try{await fn()}catch(e){message(e.message,true)}
  }
  function action(id,fn){
    $(id).onclick=()=>handle(async()=>{
      $(id).disabled=true;
      try{await fn()}finally{$(id).disabled=false}
    });
  }
  const sources=new Map();
  function add(kind,id,label){
    const key=kind+':'+id;
    input.add(new Option(label,key));
    sources.set(key,{kind,id});
  }
  async function refresh(){
    const last=input.value,lastMic=localStorage.getItem("studio.mic"),lastB=second.value,lastPip=pip.value;
    const devices=await navigator.mediaDevices.enumerateDevices();
    input.replaceChildren();
    audio.replaceChildren(new Option(t('Без звуку','Silent'),''));
    pip.replaceChildren(new Option(t('Вимкнено','Off'),''));
    for(const d of devices)if(d.kind==='audioinput'&&d.deviceId)
      audio.add(new Option(d.label||'Mic '+audio.length,d.deviceId));
    second.replaceChildren(...Array.from(audio.options,o=>o.cloneNode(true)));
    if([...second.options].some(o=>o.value===lastB))second.value=lastB;
    audio.value=chooseInput([...audio.options],lastMic);
    if(lastMic&&!audio.value)message(t('Вхід недоступний · вибери мікрофон','Input missing · select microphone'),true);
    audio.options[0].text=t('Вхід A вимкнено','Input A disabled');
    sources.clear();
    add('bars','','▥  '+t('Тестовий сигнал','Test bars'));
    add('chart','','▥  '+t('Шкала кольорів та сірого','Colour and grey chart'));
    add('motion','','▶  '+t('Рух і номер кадру','Motion and frame ID'));
    add('black','','■  '+t('Чорний кадр','Black'));
    let n=0;
    for(const d of devices){
      if(d.kind==='videoinput'&&!/LazyCue Virtual Camera/i.test(d.label))
        add('video',d.deviceId,d.label||t('Камера ','Camera ')+(++n));
    }
    for(const d of await call('screens'))add('display',d.id,'▣  '+d.name);
    for(const option of input.options)if(option.value.startsWith('video:'))pip.add(option.cloneNode(true));
    if(sources.has(lastPip))pip.value=lastPip;
    if(sources.has(last))input.value=last;
  }
  $('lc-rescan').title=t('Оновити джерела','Refresh sources');
  input.setAttribute('aria-label',t('Джерело відео','Video source'));
  $('lc-take').textContent=t('Застосувати в ефірі →','Apply on air →');
  action('lc-rescan',refresh);
  action('lc-take',async()=>{
    const source=sources.get(input.value);
    if(!source)throw Error(t('Онови джерела','Refresh sources'));
    if(source.id?.startsWith('screen:')&&!confirm(t('Показувати весь екран разом зі сповіщеннями?','Share the entire screen, including notifications?')))return;
    message(t('Підключення…','Connecting…'));
    if(pip.value===input.value)throw Error(t('Вибери різні джерела','Select different sources'));
    const adjustments=Object.fromEntries(Object.entries(sliders).map(([k,v])=>[k,+v.value]));
    const inset=sources.get(pip.value);
    await call('input',{...source,...adjustments,pip:inset?{...inset,position:corner.value,percent:+size.value}:null,fade:Number($('lc-transition').value)});
  });
  ipc.on('source-info',(_,r)=>message(r.error||r.label,!!r.error));
  let mfAvailable=false;
  const flags={};
  function status({camera,error,mf}){
    for(const [key,box] of Object.entries(flags))box.disabled=!!camera||key==='mf'&&!mfAvailable;
    if(mf)message('Media Foundation · OK');
    camOn=!!camera;lockMode();
    cam.setAttribute('aria-pressed',String(camera));
    cam.textContent=camera?t('■ Зупинити камеру','■ Stop camera'):t('▷ Віртуальна камера','▷ Virtual camera');
    if(error)message(error,true);
  }
  status({camera:false});
  ipc.on('status',(_,r)=>status(r));
  action('lc-camera',async()=>status(await call('camera',camOn?false:Object.fromEntries(Object.entries(flags).map(([k,v])=>[k,v.checked&&!v.disabled])))));
  const lanBox=document.createElement('section');
  lanBox.id='lc-lan-box';
  lanBox.innerHTML='<div class="studio-tools"><strong>LAN</strong><label>TCP <input id="lc-port" type="number" min="1024" max="65535" value="3000" required></label><output id="lc-lan-status"></output></div>';
  lanBox.firstChild.insertBefore(lan,lanBox.querySelector('output'));
  lanBox.append(net);
  document.querySelector('.desk>section').prepend(lanBox);
  const port=$('lc-port'),lanStatus=$('lc-lan-status');
  lan.textContent=t('Увімкнути LAN','Start LAN');
  action('lc-lan',async()=>{
    if(net.hidden&&!port.reportValidity())return;
    try{
      networkStatus(await call('network',net.hidden?port.valueAsNumber:false));
    }catch(e){
      lanStatus.textContent=e.message.includes('EADDRINUSE')?
        t('Порт зайнято. Обери інший.','Port in use. Choose another.'):e.message;
    }
  });
  function networkStatus(network){
    strip.dataset.lan=network?'on':'off';
    net.replaceChildren();
    net.hidden=!network;
    port.disabled=!!network;
    lan.setAttribute('aria-pressed',String(!!network));
    lan.textContent=network?t('■ Вимкнути LAN','■ Stop LAN'):t('Увімкнути LAN','Start LAN');
    lanStatus.textContent=network?t('Сервер працює','Server running')+' · TCP '+network.port:t('Сервер вимкнено','Server stopped');
    if(!network)return;
    const tools=document.createElement('div');
    tools.className='studio-tools';
    const adapter=document.createElement('select');
    adapter.id='lc-interface';adapter.setAttribute('aria-label',t('Адреса для QR','QR address'));
    for(const {name,ip} of network.interfaces)adapter.add(new Option(name+' · '+ip,ip));
    const saved=localStorage.getItem('lc-ip');
    if(network.interfaces.some(a=>a.ip===saved))adapter.value=saved;
    const invites=document.createElement('div'),links=document.createElement('div'),result=document.createElement('output');
    const button=(id,title,fn)=>{
      const b=document.createElement('button');
      b.textContent=title;b.id=id;tools.append(b);action(id,fn);
      return b;
    };
    net.append(tools,links,result,invites);
    tools.append(adapter);
    button('lc-refresh',t('Оновити адреси','Refresh IPs'),async()=>networkStatus(await call('lan-refresh')));
    if(!network.urls.length){links.textContent=t('Немає приватної IPv4-адреси LAN','No private LAN IPv4 address');return}
    let revision=0;
    const url=()=>network.urls[adapter.selectedIndex];
    const quick=()=>url()+'?panel=quick&remote=1';
    function show(){
      revision++;
      invites.replaceChildren();
      result.textContent='';
      links.textContent='Quick Control  '+quick()+'\n'+t('Оператор  ','Operator  ')+url()+'\n'+
        t('Перевірка з телефона  ','Check on phone  ')+new URL(url()).origin+'/api/health';
    }
    adapter.onchange=()=>{localStorage.setItem('lc-ip',adapter.value);show()};
    show();
    button('lc-pair',t('QR + PIN для телефона','Phone QR + PIN'),async()=>{
      const rev=++revision;
      invites.replaceChildren();
      const {png,pin,expires}=await call('invite',url());
      if(!invites.isConnected||rev!==revision)return;
      const image=document.createElement('img');
      image.src=png;image.alt='Quick Control';image.width=208;
      const digits=document.createElement('strong');
      digits.textContent='PIN '+pin;
      invites.replaceChildren(digits,document.createElement('br'),
        t('Одноразовий вхід на 2 хв. Новий код замінює попередній. Повний доступ оператора.',
          'One use within 2 min. Replaces previous code. Full operator access.'),image);
      setTimeout(()=>{if(rev===revision)invites.replaceChildren()},Math.max(0,expires-Date.now()));
    });
    async function check(){
      const ip=adapter.value;
      result.textContent=t('Перевіряю…','Checking…');
      try{
        const data=await call('lan-check',ip);
        if(ip!==adapter.value)return;
        result.textContent=(data.ok?t('На цьому ПК сервер відповідає','Server reachable on this PC'):t('Сервер не відповідає на цій адресі','Server unreachable on this address'))+
          ' · Windows '+data.profile+' · '+t('Правило TCP ','TCP rule ')+data.rule+'\n'+
          (data.profile==='Public'?t('Профіль Public. Правило інсталятора діє лише у приватній мережі.','Public profile. Installer rule only applies to private networks.'):
          t('Відкрий адресу перевірки на телефоні. Якщо вона недоступна, звір підмережу, профіль Windows, порт і ізоляцію Wi-Fi.','Open the test URL on your phone. Check the subnet, Windows profile, TCP port and Wi-Fi isolation.'));
      }catch{result.textContent=t('Онови список адрес і повтори перевірку','Refresh IPs and try again')}
    }
    button('lc-check',t('Перевірити LAN','Test LAN'),check);
    button('lc-firewall',t('Узгодити порт із брандмауером…','Update firewall port…'),async()=>{
      try{if(await call('lan-rule'))await check()}
      catch{result.textContent=t('Правило не змінено. Перевір дозвіл LAN в інсталяторі та права адміністратора.','Rule unchanged. Check installer LAN option and administrator rights.')}
    });
    const reveal=document.createElement('details');
    const summary=document.createElement('summary');
    summary.textContent=t('Показати постійний код оператора','Show permanent operator code');
    const code=document.createElement('code');code.textContent=network.code;
    reveal.append(summary,code);net.append(reveal);
    if(network.port!==3000)result.textContent=t('Перевір правило Windows для нового порту.','Check the Windows rule for the new port.');
  }
  // Keep controls mounted between tabs, preserving source selection and in-flight recording state.
  const pane=(key,caption,...items)=>{
    const group=document.createElement('section');
    group.dataset.group=key;
    const heading=document.createElement('h3');heading.textContent=caption;
    group.append(heading,...items);
    options.append(group);
    return group;
  };
  const parent=id=>$(id).parentElement;
  const sourceRow=document.createElement('div');
  sourceRow.className='studio-tools';
  sourceRow.append(input,$('lc-rescan'),parent('lc-transition'),$('lc-take'),info);
  pane('output pip',t('Джерело відео','Video source'),sourceRow);
  const correction=pane('output',t('Корекція джерела','Source adjustments'));
  const sliders={};
  let adjustFrame;
  function adjust(){
    const source=sources.get(input.value);
    cancelAnimationFrame(adjustFrame);
    if(source)adjustFrame=requestAnimationFrame(()=>handle(()=>call('adjust',{
      kind:source.kind,id:source.id,...Object.fromEntries(Object.entries(sliders).map(([k,v])=>[k,+v.value]))
    })));
  }
  const help=document.createElement('small');
  help.textContent=t('Зміни одразу видно в ефірі для активного окремого джерела. Для сцен використовуй редактор сцени.',
    'Changes go live immediately for the active single source. Use the scene editor for scenes.');
  correction.append(help);
  for(const [key,caption] of [['brightness',t('Яскравість','Brightness')],['contrast',t('Контраст','Contrast')],['saturation',t('Насиченість','Saturation')]]){
    const row=document.createElement('label');
    const range=document.createElement('input');
    range.type='range';range.min=0;range.max=200;range.id='lc-'+key;
    range.value=localStorage.getItem(range.id)??100;
    const value=document.createElement('output');
    range.oninput=e=>{value.textContent=range.value+'%';localStorage.setItem(range.id,range.value);if(e)adjust()};
    range.oninput();sliders[key]=range;
    row.append(caption,range,value);correction.append(row);
  }
  const flat=document.createElement('button');
  flat.textContent=t('Скинути корекцію','Reset adjustments');
  flat.onclick=()=>{for(const r of Object.values(sliders)){r.value=100;r.oninput()}adjust()};
  correction.append(flat,parent('lut'),$('lut-clear'));
  preference('matrix',t('Матриця входу WebM','WebM input matrix'),[['auto',t('Автоматично','Auto')],['bt709','BT.709'],['bt601','BT.601']]);
  pane('output',t('Формат, колір і моніторинг','Format, colour & monitoring'),block,parent('lc-matrix'));
  const extra=pane('output',t('Віртуальна камера · додатково','Virtual camera · advanced'));
  for(const [key,title] of [
    ['direct',t('Прямий запис D3D11','Direct D3D11 publish')],
    ['phase',t('Фазова корекція · тест','Phase correction · experimental')],
    ['yuv','DirectShow NV12 / YUY2 · β'],
    ['mf','Media Foundation · Windows 11 · α']
  ]){
    const box=flags[key]=document.createElement('input');
    box.type='checkbox';box.id='lc-'+key;
    box.checked=(localStorage.getItem(box.id)??String(key==='direct'))==='true';
    box.onchange=()=>localStorage.setItem(box.id,String(box.checked));
    const label=document.createElement('label');label.append(box,title);extra.append(label);
  }
  const fallback=document.createElement('select');
  fallback.add(new Option(t('Чорний кадр','Black'),'black'));
  fallback.add(new Option(t('Заставка «Сигнал перервано»','Signal interrupted slate'),'slate'));
  fallback.value=localStorage.getItem('lc-signal')==='slate'?'slate':'black';
  fallback.onchange=()=>handle(async()=>{await call('signal',fallback.value);localStorage.setItem('lc-signal',fallback.value)});
  fallback.onchange();
  const labelLost=document.createElement('label');
  labelLost.append(t('При втраті сигналу','On signal loss'),fallback);extra.append(labelLost);
  const graph=document.createElement('canvas'),exportStats=document.createElement('button');
  graph.width=960;graph.height=154;graph.style.cssText='width:100%;max-height:154px;background:#121720;border-radius:8px';
  const history=[],clients=document.createElement('div'),summary=document.createElement('output');
  clients.style.cssText='width:100%;line-height:1.7;font-variant-numeric:tabular-nums;white-space:pre-line';
  exportStats.textContent=t('Зберегти звіт JSON','Save JSON report');
  exportStats.onclick=()=>handle(async()=>{if(await call('diagnostics'))message(t('Звіт збережено','Report saved'))});
  const verdict=document.createElement('strong');
  verdict.id='lc-verdict';verdict.setAttribute('role','status');verdict.style.cssText='width:100%;line-height:1.5';
  function judge(v){
    const n=x=>String(x);
    const why={
      source:t('Чесні FPS: вибери камеру як джерело.','Real FPS: select a camera source.'),
      measure:t('Чесні FPS: вимірюю, зачекай 10 секунд.','Real FPS: measuring, wait 10 seconds.'),
      client:t('Чесні FPS: увімкни CAM і відкрий камеру в Meet, Zoom або Teams.','Real FPS: turn CAM on and open the camera in Meet, Zoom or Teams.'),
      rate:t('ні. Джерело ','no. Source ')+n(v.from)+t(' не ділиться рівно на профіль ',' does not divide evenly into profile ')+n(v.to)+
        t('. Вибери однакову частоту або рівно вдвічі меншу.','. Select the same rate or exactly half.'),
      'client-rate':t('ні. Програма дзвінка читає ','no. The call client reads ')+n(v.to)+t(' з профілю ',' from profile ')+n(v.from)+
        t('. Зміни профіль на 29.97, 30, 59.94 або 60.','. Change the profile to 29.97, 30, 59.94 or 60.'),
      input:t('ні. Замало кадрів надходить від джерела.','no. The source delivers too few frames.'),
      render:t('ні. Комп’ютер не встигає малювати Program.','no. This computer cannot draw Program in time.'),
      camera:t('ні. Кадри губляться між Program і віртуальною камерою.','no. Frames are lost between Program and the virtual camera.')};
    if(v.state==='ok')return '✓ '+t('Чесні ','Real ')+n(v.goal)+' FPS: '+t('так, нових кадрів за секунду ','yes, new frames per second ')+n(v.fps);
    if(v.state!=='bad')return why[v.reason];
    return '⚠ '+t('Чесні FPS: ','Real FPS: ')+why[v.reason]+(v.fps!==undefined&&v.reason!=='client-rate'?' '+n(v.fps)+' / '+n(v.goal)+'.':'');
  }
  pane('stats',t('Чи отримує дзвінок повну частоту','Does the call receive the full rate'),verdict);
  pane('stats',t('Відео за останню хвилину · FPS','Video over the last minute · FPS'),perf,graph,summary,exportStats);
  const explain=document.createElement('small');
  explain.textContent=t('Вік кадру вимірюємо від публікації до читання. Нерухомий кадр може повторюватися. Для перевірки вибери «Рух і номер кадру» перед ефіром.',
    'Frame age covers publish to read. Static frames may repeat. Select Motion and frame ID before going live to test.');
  pane('stats',t('Клієнти камери','Camera clients'),clients,explain);
  ipc.on('performance',(_,s)=>{
    const list=s.clients||[],colours=['#aaf570','#50dbea','#ffaa6c'];
    history.push([s.renderFps,s.monitor?.enabled?s.monitor.fps:null,list.length?Math.max(...list.map(c=>c.unique)):null]);
    if(history.length>60)history.shift();
    if(s.verdict)verdict.textContent=judge(s.verdict);
    if(document.body.dataset.workspace!=='stats')return;
    const ctx=graph.getContext('2d');
    ctx.clearRect(0,0,960,154);ctx.font='14px sans-serif';
    for(const n of [0,30,60]){
      const y=142-1.8*n;
      ctx.fillStyle='#c1cada';ctx.fillText(n,6,y+4);ctx.fillStyle='#3a434e';ctx.fillRect(34,y,920,1);
    }
    ['Render','Program',t('CAM · унікальні, максимум','CAM · unique, highest')].forEach((title,i)=>{
      ctx.strokeStyle=ctx.fillStyle=colours[i];ctx.lineWidth=2;
      ctx.fillText(title+'  '+(history.at(-1)[i]??'—'),40+190*i,20);
      ctx.beginPath();let line=false;
      history.forEach((row,k)=>{
        if(row[i]==null){line=false;return}
        const x=36+(60-history.length+k)*15.5,y=142-Math.min(64,row[i])*1.8;
        if(line)ctx.lineTo(x,y);else ctx.moveTo(x,y);
        line=true;
      });
      ctx.stroke();
    });
    const ms=t(' мс',' ms');
    const dist=v=>v?[v.p50,v.p95,v.max].join(' / ')+ms:'—';
    summary.textContent=(s.signalLost?t('⚠ Сигнал втрачено · ','⚠ Signal lost · '):'')+
      t('Втрати сигналу ','Signal losses ')+(s.losses||0)+' · RAM '+s.memoryMB+' MB · GPU process CPU '+s.gpuProcessCPU+'% · Render '+(s.renderMs??'—')+ms+
      ' · Readback p50 / p95 / max '+dist(s.readback)+' · D3D11 → CAM '+s.directFrames;
    clients.textContent=list.map(c=>{
      const mismatch=c.width!==selected?.width||c.height!==selected?.height||Math.abs(c.requested-selected?.fps)>.02;
      return (mismatch?'⚠ ':'')+'#'+c.id+' · '+c.format+' · '+c.width+'×'+c.height+' @ '+c.requested+
        ' → '+c.fps+' FPS · '+t('унікальні ','unique ')+c.unique+' · '+t('повтори ','repeats ')+c.repeats+
        t(' · пропуски ',' · misses ')+c.missed+t(' · чорні ',' · black ')+c.black+
        '\np50 / p95 / max · '+t('вік ','age ')+dist(c.age)+' · jitter '+dist(c.jitter)+' · '+t('обробка ','processing ')+dist(c.cost);
    }).join('\n\n')||t('Немає активних клієнтів','No active clients');
  });
  pane('audio',t('Входи запису і трансляції','Recording and stream inputs'),parent('lc-audio'),parent('lc-b'),parent('gain-a'),parent('gain-b'),parent('delay'));
  pane('audio',t('Якість звуку','Audio quality'),parent('lc-latency'),parent('lc-channels'),parent('lc-audioRate'),hint);
  // Meter the same mixer as REC without sending microphone audio to speakers.
  let monitor;
  const listen=document.createElement('button');
  listen.id='lc-test-audio';
  function stopMonitor(){
    const prev=monitor;
    monitor=null;
    if(prev){
      for(const stream of prev.streams)for(const track of stream.getTracks())track.stop();
      void prev.context.close();
      reset.onclick();
    }
    listen.textContent=t('Перевірити рівні','Test levels');
    listen.setAttribute('aria-pressed','false');
  }
  stopMonitor();
  listen.onclick=()=>handle(async()=>{
    if(monitor)return stopMonitor();
    const ids=[audio.value,second.value];
    if(!ids.some(Boolean))throw Error(t('Обери аудіовхід','Select an input'));
    if(ids[0]===ids[1])throw Error(t('Вибери різні входи','Select different inputs'));
    const context=new AudioContext({sampleRate:48000,latencyHint:settings.latency.value});
    const current=monitor={context,streams:[],gains:[]};
    listen.textContent=t('■ Завершити перевірку','■ Stop test');
    listen.setAttribute('aria-pressed','true');
    reset.onclick();
    try{
      await context.audioWorklet.addModule('/studio-audio.js');
      if(monitor!==current)return;
      const mixer=new AudioWorkletNode(context,'studio-mix',{numberOfInputs:2,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'});
      const silence=context.createGain();silence.gain.value=0;
      mixer.connect(silence).connect(context.destination);
      const formats=['',''];
      mixer.port.onmessage=({data:peaks})=>{if(monitor===current)levels({peaks,formats})};
      for(const [i,id] of ids.entries()){
        if(!id)continue;
        const stream=await navigator.mediaDevices.getUserMedia({audio:{deviceId:{exact:id},sampleRate:{ideal:48000},channelCount:{ideal:+settings.channels.value},echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
        if(monitor!==current){stream.getTracks().forEach(track=>track.stop());return}
        current.streams.push(stream);
        const track=stream.getAudioTracks()[0],format=track.getSettings();
        track.onended=()=>{if(monitor===current){stopMonitor();message(errors['Audio disconnected'],true)}};
        formats[i]=(format.sampleRate||'?')+' Hz · '+(format.channelCount||'?')+' ch';
        const gain=current.gains[i]=context.createGain();
        gain.gain.value=i?mix().b:mix().a;
        context.createMediaStreamSource(stream).connect(gain).connect(mixer,0,i);
      }
      await context.resume();
    }catch(e){
      if(monitor===current){stopMonitor();throw Error(errors[e.name]||e.message)}
    }
  });
  for(const node of [audio,second,settings.latency,settings.channels])node.addEventListener('change',stopMonitor);
  for(const [i,key] of ['gain-a','gain-b'].entries())$(key).addEventListener('input',()=>{
    if(monitor?.gains[i])monitor.gains[i].gain.value=+$(key).value/100;
  });
  pane('audio',t('Вимірювання рівнів · dBFS','Levels · dBFS'),listen,meters);
  const folder=document.createElement('output'),choose=document.createElement('button');
  choose.id='lc-folder';choose.textContent=t('Вибрати папку…','Choose folder…');
  choose.onclick=()=>handle(async()=>{folder.textContent=await call('folder')});
  pane('record',t('Локальний запис · WebM','Local recording · WebM'),choose,folder,parent('lc-videoRate'),render,$('lc-saved'),exportButton);
  pane('record',t('Трансляція','Streaming'),parent('stream'),label,$('broadcast'));
  const corner=document.createElement('select');
  corner.id='lc-corner';
  for(const [id,text] of [['br',t('Праворуч унизу','Bottom right')],['bl',t('Ліворуч унизу','Bottom left')],['tr',t('Праворуч угорі','Top right')],['tl',t('Ліворуч угорі','Top left')]])corner.add(new Option(text,id));
  corner.value=localStorage.getItem('lc-corner')||'br';
  corner.onchange=()=>localStorage.setItem('lc-corner',corner.value);
  const size=document.createElement('input');
  size.type='range';size.min=10;size.max=50;size.value=localStorage.getItem('lc-pip-size')||25;size.id='lc-pip-size';
  const pct=document.createElement('output');
  size.oninput=()=>{pct.textContent=size.value+'%';localStorage.setItem('lc-pip-size',size.value)};
  size.oninput();
  const position=document.createElement('label'),width=document.createElement('label');
  position.append(t('Позиція','Position'),corner);width.append(t('Ширина','Width'),size,pct);
  pane('pip','PiP',parent('lc-pip'),position,width);
  quality.remove();controls.remove();
  document.querySelector('.desk>section').prepend(options);
  document.querySelector('.topbar-right').prepend(strip);
  const applySettings=()=>{
    const tab=document.body.dataset.workspace;
    for(const group of options.children)group.hidden=!group.dataset.group.split(' ').includes(tab);
    options.hidden=!['audio','record','pip','output','stats'].includes(tab);
    lanBox.hidden=tab!=='connect';
    if(tab!=='audio'&&monitor)stopMonitor();
  };
  new MutationObserver(applySettings).observe(document.body,{attributes:true,attributeFilter:['data-workspace']});
  applySettings();
  void handle(async()=>{
    const state=await call('state');
    for(const p of state.profiles||[])mode.add(new Option(p.width+' × '+p.height+' · '+Number(p.fps.toFixed(2))+' FPS',p.id));
    if(state.selected)showProfile(state.selected);
    mfAvailable=!!state.mfSupported;
    inputMode.value=state.captureMode||'auto';inputMode.disabled=false;
    engine.value=state.programMode||'auto';engine.disabled=false;
    folder.textContent=state.folder||'';port.value=state.port||3000;
    status(state);
    networkStatus(state.network);
    recordStatus(state);
  });
  const [rehearsal,program]=['proof-frame','preview'].map(id=>{
    const canvas=document.createElement('canvas');
    canvas.className='lc-feed';
    $(id).before(canvas);
    const ctx=canvas.getContext('2d',{alpha:false,desynchronized:true});
    function draw(frame,width,height){
      if(canvas.width!==width||canvas.height!==height){
        canvas.width=width;canvas.height=height;
      }
      if(frame instanceof ImageData)ctx.putImageData(frame,0,0);
      else ctx.drawImage(frame,0,0,width,height);
    }
    return {canvas,draw};
  });
  const proof=$('proof-frame');
  const ready=()=>proof.contentDocument?.body?.classList.add('return-bg');
  proof.addEventListener('load',ready);
  ready();

  // Never poll for Program. Acknowledge even failed frames so the producer
  // cannot block capture, recording or future paints on a closed monitor.
  sharedTexture?.setSharedTextureReceiver(async({importedSharedTexture:surface},id,limit)=>{
    let frame,ok=false;
    try{
      frame=surface.getVideoFrame();
      const width=Math.min(limit,frame.displayWidth);
      program.draw(frame,width,Math.round(width*frame.displayHeight/frame.displayWidth));
      ok=true;
    }catch{ /* The main process switches the panel to BGRA on failure. */ }
    finally{
      frame?.close();
      surface.release();
      ipc.send('monitor-drawn',id,ok);
    }
  });
  let raw=false;
  ipc.on('program-frame',(_,packet)=>{
    const {id,width,height,pixels}=packet;
    let ok=false;
    try{
      if(!raw){
        let frame;
        try{
          frame=new VideoFrame(pixels,{format:'BGRA',codedWidth:width,codedHeight:height,timestamp:id});
          program.draw(frame,width,height);
          ok=true;
        }catch{raw=true}
        finally{frame?.close()}
      }
      if(raw){
        const data=new Uint8ClampedArray(pixels.buffer,pixels.byteOffset,pixels.byteLength);
        for(let i=0;i<data.length;i+=4){
          const b=data[i];data[i]=data[i+2];data[i+2]=b;
        }
        program.draw(new ImageData(data,width,height),width,height);
        ok=true;
      }
    }finally{ipc.send('monitor-drawn',id,ok)}
  });
  let previewPort;
  function visibleWidth(canvas){
    if(document.hidden||!canvas.clientHeight)return 0;
    return Math.ceil(Math.min(canvas.clientWidth,canvas.clientHeight*16/9)*devicePixelRatio);
  }
  function resizeMonitors(){
    ipc.send('monitor-size',visibleWidth(program.canvas));
    previewPort?.postMessage({show:!!visibleWidth(rehearsal.canvas)});
  }
  ipc.on('rehearsal-port',e=>{
    previewPort?.close();
    previewPort=e.ports[0];
    previewPort.onmessage=({data})=>{
      try{
        if(data instanceof ImageData)rehearsal.draw(data,data.width,data.height);
        else rehearsal.draw(data,data.displayWidth,data.displayHeight);
      }finally{
        data.close?.();
        previewPort.postMessage({drawn:true});
      }
    };
    previewPort.onmessageerror=()=>previewPort.postMessage({fallback:true});
    resizeMonitors();
  });
  if(ipc.send){
    ipc.send('monitor-open');
    const observer=new ResizeObserver(resizeMonitors);
    observer.observe(rehearsal.canvas);
    observer.observe(program.canvas);
    document.addEventListener('visibilitychange',resizeMonitors);
  }
  installSceneEditor({input,refresh,t,message,proof,call});
  navigator.mediaDevices.addEventListener('devicechange',()=>{if(!audio.disabled)void handle(refresh)});
  void handle(refresh);
});
