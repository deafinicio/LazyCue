const {ipcRenderer:ipc}=require('electron');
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
    '#lc-input{min-width:145px;max-width:240px}#lc-strip b{font-family:inherit}'
  ].join('\n');
  document.head.append(style);
  document.title='LazyCue Studio 2';
  $('about').textContent='LazyCue Studio 2 · 2.2.3';
  const strip=document.createElement('section');
  strip.id='lc-strip';
  strip.innerHTML='<b>STUDIO 2</b><select id="lc-input"></select><button id="lc-rescan">↻</button><button id="lc-take"></button><small id="lc-info" role="status">TEST</small><button id="lc-more">•••</button><button id="lc-record">● REC</button><button id="lc-camera"></button><button id="lc-lan"></button>';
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
  controls.innerHTML='<label>Mix B <select id="lc-b"></select></label><label>A <input type="range" id="gain-a" min="0" max="150" value="100"></label><label>B <input type="range" id="gain-b" min="0" max="150" value="100"></label><label>Delay (ms) <input type="number" style="width:72px" id="delay" min="0" max="1500" value="0"></label><label>LUT <input type="file" accept=".cube" id="lut" style="width:182px"></label><button id="lut-clear">× LUT</button><label>RTMP(S) / SRT <input id="stream" type="password" autocomplete="off" placeholder="rtmps://…"></label><button id="broadcast">REC + LIVE</button>';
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
  $('delay').parentElement.firstChild.textContent=t('Затримка REC / LIVE (мс) ','REC / LIVE delay (ms) ');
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
  perf.style.cssText='font-variant-numeric:tabular-nums;color:inherit';
  perf.setAttribute('aria-live','off');
  options.append(perf);
  ipc.on('performance',(_,s)=>{
    const text=[t('CPU системи ','System CPU ')+s.cpu+'%'];
    const missed=t('пропущено','missed');
    if(s.formats)text.push('IN '+s.formats);
    if(s.camera)text.push(s.reading?'CAM '+s.cameraFps+' FPS · '+missed+' '+s.dropped+' · '+t('повтори ','repeats ')+s.repeated:t('CAM · очікує підключення','CAM · waiting for client'));
    if(s.recording)text.push('REC '+s.recordFps+' FPS · '+missed+' '+s.skipped+' · '+s.renderer);
    if(s.codec)text.push('LIVE '+s.codec+(s.codec==='libx264'&&encoder.value!=='libx264'?t(' (резерв)',' (fallback)'):''));
    perf.textContent=text.join('   |   ');
  });

  const second=$('lc-b');
  function mix(){
    return {a:+$('gain-a').value/100,b:+$('gain-b').value/100,delay:Math.max(0,Math.min(1500,+$('delay').value||0))/1000};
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
  $('lc-more').textContent=t('Звук / PiP','Audio / PiP');
  $('lc-more').onclick=()=>{options.hidden=!options.hidden};
  rec.title=t('Запис у папку «Відео» · WebM','Record to Videos · WebM');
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
  const overlayTitle=document.createElement('strong');
  overlayTitle.textContent=t('Полотно графіки','Graphics canvas');
  line.append(mode,apply,current);block.append(title,line,note,overlayTitle);
  function mountProfile(){
    const form=$('output-form');
    if(form&&!block.isConnected)form.before(block);
  }
  new MutationObserver(mountProfile).observe(document.body,{attributes:true,attributeFilter:['data-workspace']});
  mountProfile();
  let selected,camOn=false,recordOn=false,applying=false;
  function lockMode(){
    mode.disabled=apply.disabled=!selected||camOn||recordOn||applying;
    current.textContent=camOn||recordOn?t('Спершу зупини CAM / REC / LIVE','Stop CAM / REC / LIVE first'):
      selected?t('Активний · ','Active · ')+selected.id:'';
  }
  function showProfile(p){
    selected=p;mode.value=p.id;
    const value=p.width+' × '+p.height+' · '+p.fps+' FPS';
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
    recordOn=!!r.recording;lockMode();
    exportButton.hidden=!r.path||!!r.error;
    rec.disabled=false;
    rec.setAttribute('aria-pressed',String(r.recording));
    rec.textContent=r.starting?t('■ Скасувати','■ Cancel'):r.recording?(r.streaming?'■ REC + LIVE':'■ REC'):'● REC';
    gpu.disabled=encoder.disabled=second.disabled=audio.disabled=r.recording;
    $('broadcast').disabled=r.recording;
    $('stream').disabled=r.recording;
    for(const control of Object.values(settings))control.disabled=r.recording;
    if(r.starting){$('lc-saved').textContent='';reset.onclick()}
    if(!r.recording)levels({peaks:[0,0,0,0],formats:[]});
    if(r.path||r.error){
      options.hidden=false;
      $('lc-saved').textContent=[errors[r.error]||r.error,r.path].filter(Boolean).join(' · ');
    }
  }
  ipc.on('record',(_,r)=>recordStatus(r));
  ipc.on('stream-error',(_,error)=>{
    rec.textContent='■ REC';
    options.hidden=false;
    $('lc-saved').textContent=t('Ефір зупинено, запис триває','Stream stopped, recording continues')+' · '+(errors[error]||errors.unknown);
  });
  $('broadcast').onclick=()=>{if($('stream').value&&confirm(t('Почати запис та інтернет-трансляцію?','Record and start network broadcast?')))begin($('stream').value)};
  rec.onclick=()=>begin('');
  function begin(url){return handle(async()=>{
    if(rec.disabled)return;
    if(!audio.disabled&&second.value&&audio.value===second.value)throw Error(t('Вибери різні входи','Select different inputs'));
    rec.disabled=true;
    try{await call('record',{start:rec.getAttribute('aria-pressed')!=='true',encoder:encoder.value,gpu:gpu.checked,device:{
      inputs:[audio.value,second.value],mix:mix(),latency:settings.latency.value,
      channels:+settings.channels.value,audioRate:+settings.audioRate.value,videoRate:+settings.videoRate.value},url});$('stream').value=''}
    catch(e){rec.disabled=false;throw e}
  })}
  const input=$('lc-input'),info=$('lc-info'),cam=$('lc-camera'),lan=$('lc-lan');
  function message(value,error=false){
    info.dataset.error=String(error);
    info.title=info.textContent=value;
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
  $('lc-take').textContent=t('В ефір →','Take →');
  action('lc-rescan',refresh);
  action('lc-take',async()=>{
    const source=sources.get(input.value);
    if(!source)return;
    if(source.id?.startsWith('screen:')&&!confirm(t('Показувати весь екран разом зі сповіщеннями?','Share the entire screen, including notifications?')))return;
    message(t('Підключення…','Connecting…'));
    if(pip.value===input.value)throw Error(t('Вибери різні джерела','Select different sources'));
    await call('input',{...source,pip:sources.get(pip.value),fade:Number($('lc-transition').value)});
  });
  ipc.on('source-info',(_,r)=>message(r.error||r.label,!!r.error));
  function status({camera,error}){
    camOn=!!camera;lockMode();
    cam.setAttribute('aria-pressed',String(camera));
    cam.textContent=camera?t('■ Зупинити камеру','■ Stop camera'):t('▷ Віртуальна камера','▷ Virtual camera');
    if(error)message(error,true);
  }
  status({camera:false});
  ipc.on('status',(_,r)=>status(r));
  action('lc-camera',async()=>status(await call('camera',cam.getAttribute('aria-pressed')!=='true')));
  lan.textContent=t('Оператор / телефон','Operator / phone');
  action('lc-lan',async()=>{
    const network=await call('network',net.hidden);
    networkStatus(network);
  });
  function networkStatus(network){
    strip.dataset.lan=network?'on':'off';
    net.replaceChildren();
    net.hidden=!network;
    lan.setAttribute('aria-pressed',String(!!network));
    lan.textContent=network?t('■ Вимкнути LAN','■ Stop LAN'):t('Оператор / телефон','Operator / phone');
    if(network){
      const line=text=>{const div=document.createElement('div');div.textContent=text;net.append(div)};
      const invites=document.createElement('div');
      let generation=0;
      for(const url of network.urls){
        const row=document.createElement('div');
        const pair=document.createElement('button');
        pair.textContent=t('QR + PIN для телефона','Phone QR + PIN');
        pair.onclick=()=>handle(async()=>{
          const rev=++generation;
          const {png,pin,expires}=await call('invite',url);
          if(!row.isConnected||rev!==generation)return;
          const image=document.createElement('img');
          image.src=png;
          image.alt='Quick Control';
          image.width=208;
          const digits=document.createElement('strong');
          digits.textContent='PIN '+pin;
          invites.replaceChildren(digits,document.createElement('br'),
            t('Вхід один раз протягом 2 хв. Для другого телефона створи новий QR. Повний доступ оператора.',
              'One use within 2 min. Generate a new QR for each phone. Full operator access.'),image);
          row.after(invites);
          setTimeout(()=>{if(rev===generation)invites.replaceChildren()},Math.max(0,expires-Date.now()));
        });
        row.append(pair,'Quick Control  '+url+'?panel=quick&remote=1');
        net.append(row);
        line(t('Оператор  ','Operator  ')+url);
        line(t('Перевірка з телефона  ','Phone connection test  ')+new URL(url).origin+'/api/health');
      }
      if(!network.urls.length)line(t('Немає адреси LAN','No LAN address'));
      else line(t('Якщо сторінка не відкривається, перевір IP Wi-Fi, приватний профіль Windows та ізоляцію клієнтів роутера.',
                  'If unreachable, check Wi-Fi IP, Windows Private profile and access point isolation.'));
      const reveal=document.createElement('details');
      const label=document.createElement('summary');
      label.style.cssText='font-weight:700;cursor:pointer;font-size:14px';
      label.textContent=t('Показати постійний код оператора','Show permanent operator code');
      const code=document.createElement('code');
      code.textContent=network.code;
      reveal.append(label,code);
      net.append(reveal);
    }
  }
  void handle(async()=>{
    const state=await call('state');
    for(const p of state.profiles||[])mode.add(new Option(p.width+' × '+p.height+' · '+p.fps+' FPS',p.id));
    if(state.selected)showProfile(state.selected);
    status(state);
    networkStatus(state.network);
    recordStatus(state);
  });
  const feeds=['proof-frame','preview'].map(id=>{
    const img=document.createElement('img');
    img.className='lc-feed';
    img.alt='';
    $(id).before(img);
    return img;
  });
  const proof=$('proof-frame');
  const ready=()=>proof.contentDocument?.body?.classList.add('return-bg');
  proof.addEventListener('load',ready);
  ready();
  const cursor={};
  const update=async()=>{
    try{
      if(!document.hidden){
        const {preview,program,previewId,programId}=await call('frames',cursor);
        Object.assign(cursor,{previewId,programId});
        [preview,program].forEach((bytes,i)=>{
          if(!bytes)return;
          const img=feeds[i];
          const old=img.src;
          img.src=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));
          if(old)URL.revokeObjectURL(old);
        });
      }
    }finally{setTimeout(update,100)}
  };
  void update();
  installSceneEditor({input,refresh,t,message,proof,call});
  navigator.mediaDevices.addEventListener('devicechange',()=>{if(!audio.disabled)void handle(refresh)});
  void handle(refresh);
});
