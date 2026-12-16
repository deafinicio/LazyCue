import { sizes, backgrounds, mediaSource, effects, markers, effectDuration } from './formats.js';
const $ = s => document.querySelector(s);
const escape = value => String(value ?? '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[s]);
const paths = { question:'M5 5h14v10H9l-4 4V5zm4 4h6m-6 3h4', speakers:'M16 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m10-13a3 3 0 1 1-6 0 3 3 0 0 1 6 0m4 6a4 4 0 0 1 4 4v3', timer:'M12 8v5l3 2M9 2h6m3 3 2 2M21 13a9 9 0 1 1-18 0 9 9 0 0 1 18 0', graphics:'M3 4h18v16H3V4zm0 11 5-5 5 5 4-3 4 4M15 8h.01', polls:'M4 20V11h4v9m3 0V4h4v16m3 0v-6h4v6', scenes:'M3 4h18v12H3zM7 20h10m-5-4v4', effects:'m12 2 2.8 6.2L22 11l-7.2 2.8L12 21l-2.8-7.2L2 11l7.2-2.8L12 2z', obs:'M4 4h16v12H4zM8 20h8m-4-4v4m-4-9 3 3 5-6', connect:'M8 8 4 12l4 4m8-8 4 4-4 4m-3-11-2 22' };
const icon = id => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[id]}"></path></svg>`;
Object.assign(paths,{slate:'M3 5h18v14H3z M10 9l5 3-5 3z',logo:paths.graphics,ticker:'M2 7h20v10H2z M6 12h12',output:'M2 4h20v14H2z M8 21h8'});
const tabs={
  slate:['Заставка','Заставка з відліком','Задайте час і фон. Перевірте репетицію та запустіть відлік в ефірі.'],
  question:['Запитання','Нове запитання','Додайте текст у чергу. Для показу натисніть «В ефір» у черзі.'],
  speakers:['Титри','Ім’я та роль','Введіть дані або виберіть збереженого ведучого.'],
  timer:['Кутовий таймер','Таймер поверх відео','Для відповідей і вправ. Повноекранний відлік є в розділі «Заставка».'],
  logo:['Логотип','Зображення в кутку','Завантажте графіку та виберіть позицію.'],
  ticker:['Рухомий рядок','Повідомлення','Текст рухатиметься внизу кадру.'],
  polls:['Голосування','Опитування','Створіть картку, відкрийте збір відповідей і покажіть результати.'],
  effects:['Ефекти','Разова анімація','Виберіть ефект для репетиції. Під час показу він зникає автоматично.'],
  scenes:['Сцени','Збережені композиції','Перевірте збережену сцену перед заміною всього виходу.'],
  graphics:['Оформлення','Стиль і переходи','Виберіть появу карток. Для повторного перегляду натисніть «Повторити».'],
  output:['Формат виходу','Роздільна здатність','Виберіть формат кадру та узгодьте його з OBS.'],
  obs:['OBS / LUT','Керування OBS','Фільтри обробляють відео всередині OBS.'],
  connect:['Підключення','Адреси та доступ','Підключення OBS, оператора й аудиторії.']
};
const params=new URLSearchParams(location.search);
const recovery=params.get('safe')==='1';
const lite=params.has('lite')||matchMedia('(max-width: 900px), (pointer: coarse)').matches;
let proofSerial=0,previewDelay,lastSample,effectRefresh;
let state, meta, activeTab='slate', events, offset=0, toastTimer, connected=false;
function toast(message, error=false) { $('#toast').textContent=message; $('#toast').className=`toast show${error?' error':''}`; clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),4000); }
async function request(url, data, method) {
  const res=await fetch(url,{method:method || (data === undefined?'GET':'POST'),headers:data===undefined?{}:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)});
  const result=await res.json();
  if(!res.ok) { if(res.status===401 && !url.includes('/auth')) { $('#login').hidden=false; $('#app').hidden=true; events?.close(); } throw new Error(result.error || 'Не вдалося виконати дію'); }
  return result;
}
function receive(message) {
  // HTTP command responses and SSE can arrive in a different order across two operators.
  if(state && message.state.revision < state.revision)return;
  state=message.state;offset=message.now-Date.now();dynamic();
}
async function act(type,data={}) { const message=await request('/api/action',{type,data}); receive(message); return message; }
function empty(title,description,symbol='＋') { return `<div class="empty"><div class="empty-icon">${symbol}</div><strong>${title}</strong><p>${description}</p></div>`; }
function command(type,label,data={},classes='') { return `<button type="button" class="${classes}" data-command="${type}" data-payload="${escape(JSON.stringify(data))}">${label}</button>`; }
function status(yes,text) { return `<div class="status-bar"><span class="dot ${yes?'green':''}"></span>${text}</div>`; }
function remaining() { const t=state.live.timer; return t.status==='running'?Math.max(0,t.endsAt-Date.now()-offset):t.remainingMs; }
function format(ms) { const n=Math.ceil(ms/1000); return `${n>=3600?`${Math.floor(n/3600)}:`:''}${String(Math.floor(n/60)%60).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`; }
const dims=size=>size.replace('x',' × ');
const options=(items,current)=>Object.entries(items).map(([id,label])=>`<option value="${escape(id)}" ${id===current?'selected':''}>${escape(label)}</option>`).join('');
const timeFields=sec=>`<div class="two"><label>Хвилини<input name="minutes" type="number" min="0" max="1440" required value="${Math.floor(sec/60)}"></label><label>Секунди<input name="seconds" type="number" min="0" max="59" required value="${sec%60}"></label></div>`;
function slatePanel(){
  const s=state.live.slate,bg=s.background||'aurora';
  return `<form id="slate-form">
  <label>Фон заставки<select name="background">${options(backgrounds,bg)}</select></label>
  <div id="photo"><label>Завантажити фото · до ${meta.demo?1:5} МБ<input id="asset-upload" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label>
  <label>Бібліотека<select name="asset"><option value="">Виберіть фото</option>${options(Object.fromEntries(meta.assetList.map((a,i)=>[a,'Зображення '+(i+1)])),s.source)}</select></label></div>
  <div id="movie"><label>Посилання HTTPS<input name="url" placeholder="https://…" value="${escape(['youtube','video'].includes(bg)?s.source:'')}" maxlength="2048"></label>
  <label id="youtube-mode">Макет YouTube<select name="youtubeLayout">${options({full:'Тільки відео на весь екран',strip:'Відео та смуга внизу',side:'Відео поруч із текстом'},bg==='youtube'?s.layout||'side':'full')}</select></label>
  <label id="video-mode">Макет відеофону<select name="videoLayout">${options({cover:'Текст і відлік поверх відео',full:'Тільки відео на весь екран'},bg==='video'?s.layout:'cover')}</select></label>
  <label><input type="checkbox" name="loop" ${s.loop===false?'':'checked'}> Зациклити відео</label><p class="hint" id="movie-note"></p></div>
  <label id="shade">Затемнення фону<input type="range" name="shade" min="0" max="95" value="${s.shade??45}"></label>
  <div id="slate-copy" class="two"><label>Заголовок<input name="title" maxlength="120" required value="${escape(s.title)}"></label><label>Підзаголовок<input name="subtitle" maxlength="180" value="${escape(s.subtitle)}"></label></div>
  <label id="slate-count"><input type="checkbox" name="countdown" ${!s.takeId||s.countdown?'checked':''}> Зворотний відлік</label>
  <div id="duration">${timeFields(s.seconds||300)}<div class="chip-row">${[1,3,5,10,15].map(n=>`<button type="button" data-seconds="${n*60}">${n} хв</button>`).join('')}</div></div>
  <button class="primary full" type="submit"></button>
  <p class="hint" id="slate-explain">Заставка закриває інші картки. На нулі вона залишається до натискання «Зняти заставку». Попередні шари знову з’являться.</p></form>`;
}
function timerPanel(){
  const t=state.live.timer;
  return `<form id="timer-form"><label>Підпис<input name="label" maxlength="80" value="${escape(t.label)}"></label>${timeFields(t.durationMs/1000)}
  <div class="chip-row">${[30,60,120,300].map(n=>`<button type="button" data-seconds="${n}">${n<60?n+' с':n/60+' хв'}</button>`).join('')}</div>
  <button type="submit" class="primary full">В ефір · запустити таймер</button></form><div id="timer-controls"></div>`;
}
function effectsPanel(){
  const group=(title,kinds)=>`<optgroup label="${title}">${kinds.map(k=>`<option value="${k}">${effects[k][0]}</option>`).join('')}</optgroup>`;
  return `<form id="effect-form"><label>Ефект<select name="kind">
    ${group('Робота зі слайдом',markers)}
    ${group('Участь аудиторії',['chat','vote','countdown'])}
    ${group('Пояснення та підсумки',['correct','myth','fact','keypoint','applause'])}
    ${group('Святкування та світло',['confetti','pulse','sweep'])}
    </select></label>
    <div id="effect-note" class="note-box"></div>
    <div id="fx-fields"></div>
    <button type="submit" class="primary full">В ефір · відтворити один раз</button></form>`;
}
function effectData(d){
  const result={kind:d.kind};
  if(d.duration)result.duration=Number(d.duration)*1000;
  if(markers.includes(d.kind))Object.assign(result,{x:Number(d.x),y:Number(d.y),size:Number(d.size)});
  if(effects[d.kind][2])Object.assign(result,{label:d.label.trim()||effects[d.kind][2],position:d.position});
  return result;
}
function prepareEffect(){
  const form=$('#effect-form'),kind=form.elements.kind.value,fields=$('#fx-fields');
  const [name,ms,defaultLabel]=effects[kind],marker=markers.includes(kind);
  const off=state.brand.reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const blocked=state.live.slate.visible&&(state.live.slate.layout==='full'||state.live.slate.background==='youtube');
  if(fields.dataset.kind!==kind){
    fields.dataset.kind=kind;
    const range=(label,key,max=100,min=0,initial=50)=>`<label>${label}<input type="range" name="${key}" min="${min}" max="${max}" value="${initial}"></label>`;
    fields.innerHTML=(marker?'<div class="two">'+range('Ліворуч ↔ праворуч','x')+range('Вгору ↕ вниз','y')+'</div>'+range('Розмір','size',200,40,100):'')+
      (defaultLabel?`<label>Текст на екрані<input name="label" maxlength="100" value="${escape(defaultLabel)}"></label>
      <label>Розміщення<select name="position"><option value="top">Угорі</option><option value="middle">По центру</option><option value="bottom">Унизу</option></select></label>`:'')+
      (marker||defaultLabel?`<label>Тривалість у секундах<input type="number" name="duration" min="2" max="20" step="0.5" required value="${ms/1000}"></label>`:'');
  }
  const hint=marker?'Натисніть на потрібне місце у вікні репетиції або скористайтеся повзунками.':defaultLabel?'Введіть свій текст. Це візуальна підказка, вона не запускає збір відповідей.':name+' · '+ms/1000+' с. Для перегляду натисніть «Повторити».';
  $('#effect-note').textContent=off?'Рух вимкнено. Перевірте оформлення та системні налаштування.':blocked?'Зніміть відеозаставку для показу ефекту.':hint;
  takeButton(form).disabled=off||blocked;
  $('#proof-frame').style.pointerEvents=marker?'auto':'';
}
addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==$('#proof-frame').contentWindow||!e.data?.point)return;
  const form=$('#effect-form');
  if(!form||!markers.includes(form.elements.kind.value))return;
  for(const k of ['x','y'])form.elements[k].value=Math.round(e.data.point[k]);
  rehearse();
});
function outputPanel(){
  return `<form id="output-form"><label>Розмір оверлею<select name="size">${options(Object.fromEntries(sizes.map(s=>[s,dims(s)+' · '+(s==='1080x1080'?'1:1':Number(s.split('x')[0])<Number(s.split('x')[1])?'9:16':'16:9')])),state.output||'1920x1080')}</select></label>
  <div class="note-box" id="dimensions"></div><button class="primary full" type="submit">Застосувати формат виходу</button></form>`;
}
function secondsOf(d){
  const n=Number(d.minutes)*60+Number(d.seconds);
  if(!Number.isInteger(n)||n<1||n>86400)throw Error('Задайте тривалість від 1 секунди до 24 годин');
  return n;
}
function slateData(f){
  const d=values(f),kind=d.background;
  const source=mediaSource(kind,kind==='image'?d.asset:d.url);
  if(['image','video','youtube'].includes(kind)&&!source)throw Error(kind==='image'?'Оберіть зображення':'Перевірте посилання HTTPS на '+(kind==='youtube'?'YouTube':'файл MP4 або WebM'));
  const layout=kind==='youtube'?d.youtubeLayout:kind==='video'?d.videoLayout:'cover';
  return {visible:true,title:f.elements.title.value,subtitle:f.elements.subtitle.value,background:kind,layout,source,loop:f.elements.loop.checked,
    shade:Number(d.shade),countdown:!!d.countdown,seconds:d.countdown?secondsOf(d):300};
}

function takeButton(form){
  return form.querySelector('button[type=submit]')||$('#proof-footer button');
}
function nav(tab) {
  $('#proof-footer button')?.remove();
  $('#proof-frame').style.pointerEvents='';
  activeTab=tab;
  $('#nav').innerHTML=Object.entries(tabs).map(([id,[label]])=>`<button data-tab="${id}" class="${id===tab?'active':''}" title="${label}">${icon(id)}<span>${label}</span></button>`).join('');
  $('#breadcrumb').textContent=tabs[tab][0]; $('#page-title').textContent=tabs[tab][0];
  $('#page-description').textContent=tabs[tab][2];
  $('#editor-title').textContent=tabs[tab][1]; $('#editor-subtitle').textContent=''; $('#editor-icon').innerHTML=icon(tab);
  $('.queue-card').hidden=tab!=='question';
  const views={slate:slatePanel,logo:logoPanel,ticker:tickerPanel,output:outputPanel,question:questionPanel,speakers:speakersPanel,timer:timerPanel,graphics:graphicsPanel,polls:pollsPanel,scenes:scenesPanel,effects:effectsPanel,obs:obsPanel,connect:connectPanel};
  $('#editor').innerHTML=views[tab](); bindForms();panelDynamic();summary();
  if(['slate','speakers','timer','logo','ticker','effects'].includes(tab)){
    const form=$('#editor form'),button=takeButton(form);
    button.setAttribute('form',form.id);
    $('#proof-footer').append(button);
  }
  if(tab==='effects')$('#effect-form').elements.kind.value='confetti';
  rehearse();
  const active=$('#nav .active');
  if(innerWidth<=900)$('#nav').scrollLeft=active.offsetLeft-40;
  if(scrollY>100)window.scrollTo(0,0);
}
function questionPanel() { return `<form id="question-form"><input type="hidden" name="id"><label>Ім’я учасника<input name="name" maxlength="80" placeholder="Наприклад, Олена" value=""></label><label>Текст запитання<textarea name="text" required maxlength="600" placeholder="Скопіюйте запитання з чату Google Meet…"></textarea></label><div class="char-count"><span id="char-count">0</span> / 600</div><label>Підпис картки<input name="tag" value="Запитання аудиторії" maxlength="60"></label><div class="form-note"><span class="dot"></span> Збереження додає текст у чергу, без показу</div><button class="primary full" type="submit">Додати в чергу <span>＋</span></button></form><div class="hint">Оператор вибирає запитання, перевіряє текст і натискає «В ефір». Панель не читає чат Meet автоматично.</div>`; }
function speakersPanel() { return `<form id="title-form"><label>Ім’я ведучого<input name="name" required maxlength="80" placeholder="Олександр Бондар"></label><label>Роль або посада<input name="role" maxlength="120" placeholder="Ведучий освітньої сесії"></label><button class="primary full" type="submit">В ефір · титр <span>↗</span></button><div class="buttons"><button type="button" id="save-speaker">Зберегти ведучого</button></div></form><div class="section-label">ВАШІ ВЕДУЧІ</div><div id="speakers-list"></div>`; }
function graphicsPanel() {
  const b=state.brand,l=state.live.logo,t=state.live.ticker;
  return `<form id="brand-form">
  <label>Зразок для репетиції<select name="sample" id="proof-kind"><option value="cards">Запитання й титр</option><option value="slate">Заставка</option><option value="poll">Голосування</option></select></label>
  <label>Стиль графіки<select name="design"><option value="prism">Призма · градієнт</option><option value="signal">Сигнал · прямі лінії</option><option value="soft">Сфера · округлі форми</option></select></label>
  <div class="two"><label>Другий колір<input name="second" type="color" value="${b.second||'#68b9ff'}"></label>
  <label>Шрифт<select name="typeface"><option value="sans">Гротеск</option><option value="serif">Антиква</option><option value="mono">Моно</option></select></label></div>
  <label>Позиція запитань і титрів<select name="anchor"><option value="left">Ліворуч</option><option value="center">По центру</option><option value="right">Праворуч</option></select></label>
  <label>Назва проєкту<input name="name" maxlength="100" value="${escape(b.name)}"></label><div class="two"><label>Акцентний колір<input type="color" name="accent" value="${b.accent}"></label><label>Тема оверлею<select name="theme"><option value="midnight">Темна</option><option value="light">Світла</option><option value="glass">Напівпрозора</option></select></label></div><label>Поява графіки<select name="motion"><option value="wipe">Розкриття по діагоналі</option><option value="lift">Підйом із глибини</option><option value="slide">Плавний рух</option><option value="fade">Розчинення</option><option value="pop">М’який масштаб</option><option value="none">Без анімації</option></select></label><div class="two"><label>Тривалість появи, мс<input name="pace" type="number" min="200" max="1400" value="${b.pace??640}"></label><label>Масштаб<input name="scale" type="number" min="0.7" max="1.3" step="0.05" value="${b.scale}"></label><label>Відступ, px<input name="margin" type="number" min="20" max="160" value="${b.margin}"></label></div><label><input name="reducedMotion" type="checkbox" ${b.reducedMotion?'checked':''}> Зменшити рух і вимкнути ефекти</label><button class="full" type="submit">Застосувати оформлення</button></form>`;}
function logoPanel(){const l=state.live.logo;return `<form id="logo-form"><label>Завантажити PNG, JPG, WebP або GIF<input type="file" id="asset-upload" accept="image/png,image/jpeg,image/webp,image/gif"></label><label>Бібліотека зображень<select name="asset"><option value="">Оберіть зображення</option>${meta.assetList.map(a=>`<option value="${escape(a)}">${escape(a.split('/').pop())}</option>`).join('')}</select></label><div class="two"><label>Кут<select name="position"><option value="top-right">Праворуч угорі</option><option value="top-left">Ліворуч угорі</option></select></label><label>Ширина, px<input type="number" name="width" min="50" max="600" value="${l.width}"></label></div><button class="primary full" type="submit">В ефір · логотип</button></form>`;}
function tickerPanel(){const t=state.live.ticker;return `<form id="ticker-form"><label>Текст<textarea name="text" required maxlength="800">${escape(t.text)}</textarea></label><label>Швидкість<input name="speed" type="range" min="20" max="200" value="${t.speed}"></label><button class="full" type="submit">В ефір · рядок</button></form>`;
}
function pollsPanel() { return `<div class="note-box">Почніть із відповідей у чаті Meet: оператор додає голоси кнопками <strong>＋ / −</strong>. Голосування за окремим посиланням працює в локальній мережі; для віддалених учасників потрібна публічна HTTPS-адреса сервера.</div><div id="poll-current"></div><details><summary>Нове голосування</summary><form id="poll-form"><label>Запитання<input name="question" maxlength="180" required placeholder="Що розберемо наступним?"></label><label>Варіанти — кожен із нового рядка<textarea name="options" required placeholder="Практичний приклад&#10;Поширені помилки&#10;Відповіді на запитання"></textarea></label><button type="submit" class="primary full">Створити голосування</button></form></details><div class="section-label">ЗБЕРЕЖЕНІ ГОЛОСУВАННЯ</div><div id="poll-list"></div>`; }
function scenesPanel() { return `<div class="note-box">Сцена зберігає <strong>поточну композицію графіки</strong> та оформлення. Відеовходами продовжує керувати ATEM. Таймер і голосування не запускаються з пресету.</div><form id="scene-form"><label>Назва композиції<input name="name" maxlength="80" required placeholder="Вступ / Ведучий / Запитання"></label><button class="primary full" type="submit">Зберегти поточну композицію</button></form><div id="scenes-list"></div><div class="section-label">ОСТАННІ КОМАНДИ</div><div id="history-list"></div>`; }
function obsPanel() { return `<div class="note-box"><strong>LUT змінює відео в OBS.</strong> Прозорий Browser Source сам не може перефарбувати камеру під ним. Ця панель керує вже доданими фільтрами через OBS WebSocket 5.</div><form id="obs-form"><div class="two"><label>Порт<input name="port" type="number" value="4455" min="1024" max="65535" required></label><label>Сервер<input value="127.0.0.1" disabled></label></div><label>Пароль OBS WebSocket<input name="password" type="password" autocomplete="off" placeholder="З налаштувань OBS"></label><button class="primary full" type="submit">Підключити OBS</button></form><div id="obs-state" class="hint">${meta.obs.connected?'OBS підключено':'OBS не підключено'}</div><div class="buttons"><button id="load-obs">Оновити джерела</button><button id="disconnect-obs">Відключити</button></div><label style="margin-top:16px">Джерело відео<select id="obs-source"><option value="">Спочатку підключіть OBS</option></select></label><div id="obs-filters"></div><details><summary>Як підготувати LUT</summary><p>В OBS: Tools → WebSocket Server Settings → Enable WebSocket server. Залиште автентифікацію ввімкненою. Сервер цієї програми й OBS мають працювати на одному ноутбуці.</p><p>На відеоджерелі ATEM відкрийте Filters → Effect Filters → Apply LUT та оберіть свій LUT. Потім оновіть джерела в панелі. Можна вмикати фільтр та змінювати його інтенсивність.</p><p>Якщо через ATEM іде і камера, і презентація, LUT на цьому джерелі змінить також слайди. Вимикайте його на час показу презентації. Завантаження LUT у саму камеру чи ATEM тут немає.</p></details>`; }
function connectPanel() { return `<div class="status-bar"><span class="dot green"></span> Сервер синхронізує оверлей наживо</div><div class="section-label">1 / OBS НА ВАШОМУ НОУТБУЦІ</div><div class="note-box">Sources → + → <strong>Browser</strong>. Розмір <strong>${dims(state.output||"1920x1080")}</strong>. Розмістіть вище за ATEM.<code class="code-url">${escape(meta.overlayUrl)}</code><button id="copy-overlay-panel" class="full">Копіювати адресу оверлею</button></div><div class="section-label">2 / НОУТБУК ОПЕРАТОРА</div><div class="note-box">Відкрийте одну з адрес у тій самій мережі:${meta.lan.map(url=>`<code class="code-url">${escape(url)}/control</code>`).join('') || '<p>Мережеву адресу не знайдено. Підключіть ноутбук до локальної мережі.</p>'}Код доступу: <details><summary>Показати код оператора</summary><code class="code-url">${escape(meta.operatorCode)}</code></details></div><div class="section-label">3 / GOOGLE MEET</div><div class="note-box">В OBS натисніть <strong>Start Virtual Camera</strong>. У Meet: камера — <strong>OBS Virtual Camera</strong>, мікрофон — <strong>ATEM / Blackmagic Design</strong>. Віртуальна камера передає тільки відео. Динаміки — за вашою студійною схемою.</div><details><summary>Якщо панель недоступна через мережу</summary><p>Сервер запускається на ноутбуці з OBS. Windows Firewall має дозволяти Node.js у приватній мережі. Ноутбуки мають бути в одній мережі без ізоляції клієнтів. Оверлей у Multiview ATEM не з’являється: він додається вже в OBS.</p><p>Не передавайте аудиторії код оператора або адресу оверлею. Для голосування існує окреме посилання з обмеженим доступом.</p></details>`; }
function dynamic() {
  $('#app').dataset.revision=state.revision;
  const q=state.live.question, showDone=$('#show-done').checked;
  $('#queue-count').textContent=state.queue.filter(q=>!q.done).length;
  $('#question-queue').innerHTML=state.queue.filter(q=>showDone||!q.done).map(q=>`<article class="queue-item ${state.live.question?.id===q.id?'on-air':''} ${q.done?'done':''}"><div class="avatar">${escape(q.name.slice(0,1))}</div><div class="question-body"><strong>${escape(q.name)}</strong><p>${escape(q.text)}</p><div class="question-meta"><span>${escape(q.tag)}</span>${state.live.question?.id===q.id?'<span style="color:var(--accent)">● НА ОВЕРЛЕЇ</span>':''}</div><div class="queue-buttons">${command('question.take','В ефір',{id:q.id},'small-primary')}<button data-proof-q="${q.id}">Перегляд</button><button data-edit-question="${q.id}">Редагувати</button>${command('question.done',q.done?'Повернути':'✓ Опрацьовано',{id:q.id,done:!q.done})}${command('question.delete','Видалити',{id:q.id})}</div></div></article>`).join('') || empty('Дайте аудиторії слово','Додайте запитання з чату. Покажіть його, коли будете готові відповісти.','≋');
  summary();
  if(activeTab==='polls')rehearse();
  panelDynamic();
}
function panelDynamic() {
  if($('#speakers-list')) $('#speakers-list').innerHTML=state.speakers.map(s=>`<div class="saved-row"><div><strong>${escape(s.name)}</strong><p>${escape(s.role)}</p></div><button data-speaker="${s.id}">Обрати</button>${command('speaker.delete','×',{id:s.id})}</div>`).join('') || '<p class="hint">Збережіть ведучих для швидкого показу титрів.</p>';
  if($('#scenes-list')) $('#scenes-list').innerHTML=state.scenes.map(s=>`<div class="saved-row"><div><strong>${escape(s.name)}</strong></div><button data-scene="${s.id}">Перегляд</button>${command('scene.take','В ефір',{id:s.id},'small-primary')}${command('scene.delete','×',{id:s.id})}</div>`).join('') || empty('Поки немає сцен','Покажіть потрібні елементи й збережіть композицію.','▱');
  if($('#history-list')) $('#history-list').innerHTML=state.history.slice(0,8).map(h=>`<div class="saved-row"><div><p>${escape(actionLabel(h.action))}</p></div><span class="subtle">${new Date(h.at).toLocaleTimeString('uk-UA')}</span></div>`).join('');
  if($('#poll-current')) {
    const p=state.polls.find(p=>p.id===state.activePollId),total=p?.options.reduce((n,o)=>n+o.votes,0)||0;
    $('#poll-current').innerHTML=p?`<div class="section-label">${p.status==='open'?'● ПРИЙМАЄМО ВІДПОВІДІ':p.status==='closed'?'ГОЛОСУВАННЯ ЗАКРИТЕ':'ГОТОВЕ ДО ЗАПУСКУ'}</div><h3>${escape(p.question)}</h3>${p.options.map(o=>`<div class="result-row"><div class="result-label"><span>${escape(o.label)}</span><strong>${o.votes}</strong></div><div class="result-track"><div class="result-fill" style="width:${total?o.votes/total*100:0}%"></div></div><div class="buttons">${command('poll.adjust','−',{optionId:o.id,delta:-1})}${command('poll.adjust','＋',{optionId:o.id,delta:1})}</div></div>`).join('')}<p class="hint">Відповідей: ${total}. Результати ${p.reveal?'відкриті':'приховані'} для аудиторії.</p><div class="buttons">${command(p.status==='open'?'poll.close':'poll.open',p.status==='open'?'Завершити збір':'Відкрити збір',{},'primary')}${state.live.pollVisible?'':command('poll.visible','В ефір · картка',{visible:true})}</div><div class="buttons">${command('poll.reveal',p.reveal?'Приховати результати':'Відкрити результати',{reveal:!p.reveal})}<button id="copy-audience">Посилання учасника</button></div>`:empty('Створіть перше голосування','Підготуйте запитання й 2–6 варіантів відповіді.','▥');
    $('#poll-list').innerHTML=state.polls.map(p=>`<div class="saved-row"><div><strong>${escape(p.question)}</strong><p>${p.options.length} варіанти · ${p.options.reduce((n,o)=>n+o.votes,0)} відповідей</p></div>${command('poll.select','Обрати',{id:p.id})}</div>`).join('');
  }
}
function actionLabel(type) { return ({'question.take':'Запитання показано','question.save':'Запитання збережено','question.hide':'Запитання приховано','question.done':'Статус запитання змінено','title.take':'Титр показано','title.hide':'Титр приховано','live.clear':'Усю графіку приховано','scene.take':'Сцену застосовано','brand.set':'Оформлення змінено','effect.fire':'Ефект запущено','poll.adjust':'Голоси змінено вручну'})[type] || ({question:'Запитання',title:'Титр',timer:'Таймер',speaker:'Ведучі',logo:'Зображення',ticker:'Рядок',slate:'Заставка',poll:'Голосування',scene:'Сцена'})[type.split('.')[0]] || type; }
function values(form) { return Object.fromEntries(new FormData(form)); }
function onForm(id,handler) { const form=$(`#${id}`); if(form) form.onsubmit=async e=>{e.preventDefault();const b=takeButton(form);if(b)b.disabled=true;try{await handler(values(form),form);}catch(err){toast(err.message,true);}finally{if(b)b.disabled=false;}}; }
function bindForms() {
  onForm('question-form',async(d,f)=>{ if(!d.id)delete d.id;await act('question.save',d); f.reset(); rehearse(state.queue[0]); f.elements.id.value='';$('#char-count').textContent='0';f.querySelector('button[type=submit]').innerHTML='Додати в чергу <span>＋</span>';toast('Запитання збережено в черзі'); });
  const q=$('#question-form textarea');if(q) q.oninput=()=>$('#char-count').textContent=q.value.length;
  onForm('title-form',async d=>{await act('title.take',d);toast('Титр показано');});
  if($('#save-speaker')) $('#save-speaker').onclick=()=>safe(async()=>{const f=$('#title-form');if(!f.reportValidity())return;await act('speaker.save',values(f));toast('Ведучого збережено');});
  onForm('timer-form',async d=>act('timer.take',{seconds:secondsOf(d),label:d.label}));
  onForm('output-form',async d=>{await act('output.set',d);toast('Формат застосовано. Узгодьте розмір джерела в OBS.');});
  onForm('effect-form',async d=>{await act('effect.fire',effectData(d));toast('Ефект запущено');});
  onForm('brand-form',async(d,f)=>{await act('brand.set',{...d,pace:Number(d.pace),scale:Number(d.scale),margin:Number(d.margin),reducedMotion:f.elements.reducedMotion.checked});toast('Оформлення застосовано');});
  if($('#brand-form')){
    for(const key of ['theme','motion','design','anchor','typeface'])if(state.brand[key])$('#brand-form').elements[key].value=state.brand[key];
  }
  if($('#logo-form')){
    $('#logo-form').elements.asset.value=state.live.logo.asset;
    $('#logo-form').elements.position.value=state.live.logo.position;
  }
  onForm('logo-form',async d=>{if(!d.asset)throw new Error('Спочатку завантажте або оберіть зображення');await act('logo.set',{...d,width:Number(d.width),visible:true});toast('Зображення закріплено');});
  if($('#asset-upload')) $('#asset-upload').onchange=e=>safe(async()=>{ const target=e.target.form;const file=e.target.files[0];if(!file)return;if(file.size>5*1024*1024)throw new Error('Максимум 5 МБ');const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});const result=await request('/api/assets',{data});meta.assetList.push(result.asset);const option=document.createElement('option');option.value=result.asset;option.textContent=file.name;target.elements.asset.append(option);target.elements.asset.value=result.asset;if(target.isConnected)rehearse();toast('Зображення готове до перегляду');});
  onForm('ticker-form',async d=>{await act('ticker.set',{text:d.text,speed:Number(d.speed),visible:true});toast('Рядок показано');});
  onForm('poll-form',async(d,f)=>{await act('poll.create',{question:d.question,options:d.options.split('\n').map(s=>s.trim()).filter(Boolean)});f.reset();f.closest('details').open=false;toast('Голосування створено без показу в ефірі');});
  onForm('scene-form',async(d,f)=>{await act('scene.save',d);f.reset();toast('Композицію збережено');});
  onForm('slate-form',async(d,f)=>{const data=slateData(f);await act('slate.set',data);if(data.background==='youtube'&&f.isConnected)rehearse();toast('Заставка на виході');});
  onForm('obs-form',async(d,f)=>{$('#obs-state').textContent='Підключення до OBS…';let r;try{r=await request('/api/obs/connect',{port:Number(d.port),password:d.password});}catch(error){$('#obs-state').textContent=error.message;throw error;}f.elements.password.value='';meta.obs=r;$('#obs-state').textContent='OBS підключено';await loadObs();toast('OBS підключено');});
  if($('#load-obs')) $('#load-obs').onclick=()=>safe(loadObs);
  if($('#disconnect-obs')) $('#disconnect-obs').onclick=()=>safe(async()=>{await request('/api/obs/disconnect',{});$('#obs-state').textContent='OBS відключено';$('#obs-filters').replaceChildren();});
  if($('#obs-source')) $('#obs-source').onchange=()=>safe(loadFilters);
}
async function loadObs(){const data=await request('/api/obs/inputs');$('#obs-source').innerHTML='<option value="">Оберіть джерело ATEM</option>'+data.inputs.map(i=>`<option value="${escape(i.inputName)}">${escape(i.inputName)}</option>`).join('');}
async function loadFilters(){const source=$('#obs-source').value;if(!source){$('#obs-filters').replaceChildren();return;}const data=await request(`/api/obs/filters?source=${encodeURIComponent(source)}`);$('#obs-filters').innerHTML=data.filters.map(f=>`<div class="filter-row"><div class="filter-top"><label>${escape(f.filterName)}</label><input type="checkbox" data-filter="${escape(f.filterName)}" ${f.filterEnabled?'checked':''} aria-label="Увімкнути ${escape(f.filterName)}"></div><div class="filter-kind">${escape(f.filterKind)}</div>${f.filterKind==='clut_filter'?`<label>Інтенсивність LUT<input type="range" min="0" max="100" value="${Math.round((f.filterSettings.clut_amount??1)*100)}" data-lut="${escape(f.filterName)}"></label>`:''}</div>`).join('') || '<p class="hint">Фільтрів немає. Додайте Apply LUT у самому OBS.</p>';}
async function copy(value){try{if(navigator.clipboard&&isSecureContext)await navigator.clipboard.writeText(value);else{const el=document.createElement('textarea');el.value=value;el.style.cssText='position:fixed;opacity:0';document.body.append(el);el.select();if(!document.execCommand('copy'))throw new Error();el.remove();}toast('Скопійовано');}catch{prompt('Скопіюйте адресу:',value);}}
async function safe(fn){try{await fn();}catch(error){toast(error.message,true);}}
document.addEventListener('click',e=>{
  const tab=e.target.closest('[data-tab]')?.dataset.tab;if(tab){nav(tab);return;}
  const button=e.target.closest('[data-command]');if(button){safe(async()=>{await act(button.dataset.command,JSON.parse(button.dataset.payload));toast(actionLabel(button.dataset.command));});return;}
  const edit=e.target.closest('[data-edit-question]');if(edit){const q=state.queue.find(q=>q.id===edit.dataset.editQuestion);nav('question');const f=$('#question-form');for(const key of ['id','name','text','tag'])f.elements[key].value=q[key];$('#char-count').textContent=q.text.length;f.querySelector('button[type=submit]').innerHTML='Зберегти зміни';f.elements.text.focus();rehearse();return;}
  const seconds=e.target.closest('[data-seconds]');
  if(seconds){const f=seconds.closest('form');f.elements.minutes.value=Math.floor(Number(seconds.dataset.seconds)/60);f.elements.seconds.value=Number(seconds.dataset.seconds)%60;rehearse();}
  if(e.target.dataset.proofQ||e.target.dataset.scene||e.target.dataset.speaker)showRehearsal();
  if(e.target.dataset.proofQ)rehearse(state.queue.find(q=>q.id===e.target.dataset.proofQ));
  if(e.target.dataset.scene)rehearse(state.scenes.find(q=>q.id===e.target.dataset.scene));
  if(e.target.dataset.speaker){
    const speaker=state.speakers.find(s=>s.id===e.target.dataset.speaker);
    for(const k of ['name','role'])$('#title-form').elements[k].value=speaker[k];
    rehearse();
  }
  if(['copy-overlay-panel','copy-overlay'].includes(e.target.id))copy(meta.overlayUrl);
  if(e.target.id==='copy-audience')copy(meta.audienceUrl);
});
document.addEventListener('change',e=>{
  if(e.target.dataset.filter)safe(async()=>{await request('/api/obs/filter',{sourceName:$('#obs-source').value,filterName:e.target.dataset.filter,enabled:e.target.checked});toast('Фільтр OBS оновлено');});
  if(e.target.dataset.lut)safe(async()=>{await request('/api/obs/filter',{sourceName:$('#obs-source').value,filterName:e.target.dataset.lut,amount:Number(e.target.value)/100});toast('Інтенсивність LUT змінено');});
});
$('#clear-live').onclick=()=>safe(async()=>{await act('live.clear');toast('Усю графіку приховано');});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state&&!$('#app').hidden){e.preventDefault();$('#clear-live').click();}});
$('#show-done').onchange=dynamic;
$('#editor').addEventListener('input',draftChanged);
$('#editor').addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target.matches('input')&&$('#proof-footer button')){e.preventDefault();rehearse();showRehearsal();}
});
$('#editor').addEventListener('change',e=>{
  if(e.target.name==='kind')draftChanged();
  if(['background','kind','motion','size','design','sample','youtubeLayout','videoLayout'].includes(e.target.name))showRehearsal();
});
addEventListener('message',e=>{
  if(e.origin===location.origin&&e.source===$('#proof-frame').contentWindow&&e.data?.mediaError)
    $('#proof-status').textContent='Відео не завантажилось. Перевірте адресу й формат файлу.';
});
$('#replay').onclick=()=>rehearse(lastSample);
$('#theme-toggle').onclick=()=>{document.body.classList.toggle('light');localStorage.setItem('space-theme',document.body.classList.contains('light')?'light':'dark');};
if(localStorage.getItem('space-theme')==='light')document.body.classList.add('light');
$('#open-overlay').onclick=()=>window.open(meta.overlayUrl,'_blank','noopener');
$('#logout').onclick=()=>safe(async()=>{await request('/api/logout',{});events?.close();$('#app').hidden=true;$('#login').hidden=false;});
function connection(ok){connected=ok;$('#connection-dot').className=`dot ${ok?'green':''}`;$('#connection-text').textContent=ok?'Сервер підключено':'Відновлення зв’язку…';$('#preview-status').textContent=ok?'Синхронізовано із сервером':'Зв’язок втрачено';$('#app').classList.toggle('disconnected',!ok);}
async function boot(){const data=await request('/api/state');state=data.state;meta=data.meta;offset=data.now-Date.now();$('#login').hidden=true;$('#app').hidden=false;if(recovery){
  $('.monitors').hidden=true;
  $('#recovery').hidden=false;
}else{
  const proofURL=new URL(meta.overlayUrl);
  const flags='&preview=1'+(lite?'&lite=1':'');
  proofURL.searchParams.delete('key');
  proofURL.searchParams.set('proof','1');
  proofURL.search+=flags;
  $('#proof-frame').onload=()=>rehearse();
  $('#proof-frame').src=proofURL.href;
  $('#preview').src=meta.overlayUrl+flags;
}
nav(activeTab);dynamic();fitPreview();events?.close();events=new EventSource('/api/events');events.addEventListener('state',e=>{const d=JSON.parse(e.data);connection(true);receive(d);});events.addEventListener('clock',e=>{offset=Number(e.data)-Date.now();});events.onopen=()=>connection(true);events.onerror=()=>connection(false);}
$('#login-form').onsubmit=async e=>{e.preventDefault();try{await request('/api/auth',{token:values(e.target).token});await boot();}catch(error){$('#login-error').textContent=error.message;}};
const initialToken=new URLSearchParams(location.hash.slice(1)).get('token');
if(initialToken){history.replaceState(null,'',location.pathname);try{await request('/api/auth',{token:initialToken});await boot();}catch(error){$('#login-error').textContent=error.message;}}
else{try{await boot();}catch{/* Login is shown by default. */}}
setInterval(()=>{$('#clock').textContent=new Date().toLocaleTimeString('uk-UA');if(state&&$('#live-clock'))$('#live-clock').textContent=format(state.live.slate.endsAt?Math.max(0,state.live.slate.endsAt-Date.now()-offset):remaining());if(state&&$('#timer-big'))$('#timer-big').textContent=format(remaining());},200);


function monitor(frame,size){
  if(recovery)return;
  const [width,height]=size.split('x').map(Number);
  const ratio=Math.min(1,(lite?480:1280)/Math.max(width,height));
  const w=Math.round(width*ratio),h=Math.round(height*ratio);
  const wrap=frame.parentElement;
  const scale=Math.min(wrap.clientWidth/w,wrap.clientHeight/h);
  Object.assign(frame.style,{width:w+'px',height:h+'px',left:'50%',top:'50%',transformOrigin:'0 0',transform:'scale('+scale+') translate(-50%,-50%)'});
  frame.dataset.size=size;
}
function fitPreview(){
  for(const frame of [$('#preview'),$('#proof-frame')])monitor(frame,frame.dataset.size||'1920x1080');
}
new ResizeObserver(fitPreview).observe($('.monitors'));
function setupDraft(){
  const form=$('#slate-form');
  if(form){
    const field=form.elements,kind=field.background.value;
    const full=(kind==='youtube'&&field.youtubeLayout.value==='full')||(kind==='video'&&field.videoLayout.value==='full');
    const count=!full&&field.countdown.checked;
    $('#youtube-mode').hidden=kind!=='youtube';
    $('#proof-frame').style.pointerEvents=kind==='youtube'||(lite&&kind==='video')?'auto':'';
    $('#video-mode').hidden=kind!=='video';
    $('#slate-copy').hidden=full;
    $('#slate-count').hidden=full;
    field.countdown.disabled=full;
    field.title.disabled=full;
    field.subtitle.disabled=full;
    $('#slate-explain').textContent=full?'Відео без графіки й звуку. Для повернення до попередніх шарів натисніть «Зняти заставку».':
      'Щоб повернути попередні шари, натисніть «Зняти заставку».'+(count?' На нулі заставка залишається на виході.':'');
    field.url.placeholder=kind==='youtube'?'https://youtu.be/…':'https://example.org/video.mp4';
    $('#duration').hidden=!count;
    $('#duration').querySelectorAll('input').forEach(el=>el.disabled=!count);
    $('#photo').hidden=kind!=='image';
    $('#movie').hidden=!['youtube','video'].includes(kind);
    $('#shade').hidden=full||!['image','video'].includes(kind);
    $('#movie-note').textContent=kind==='youtube'?'У репетиції натисніть ▶ у відео. На виході запитуємо автозапуск без звуку. Якість автоматична. Для відліку оберіть смугу або текст поруч. Для цифр поверх відео потрібен прямий MP4 чи WebM.':'Повноекранний фон без звуку. Якість залежить від файлу. Перевірте доступність відео в OBS.';
    takeButton(form).textContent=count?'В ефір · запустити відлік':'В ефір · показати заставку';
  }
  if($('#effect-note'))prepareEffect();
  if($('#dimensions')){
    const [w,h]=$('#output-form').elements.size.value.split('x');
    $('#dimensions').textContent='В OBS відкрийте властивості Browser Source. Установіть Width '+w+' і Height '+h+'. Панель змінює композицію, а розмір джерела та роздільну здатність трансляції задає OBS.';
  }
}
async function rehearse(sample){
  lastSample=sample;
  clearTimeout(previewDelay);
  const serial=++proofSerial;
  const frame=$('#proof-frame'),note=$('#proof-status');
  let brand=structuredClone(state.brand),output=state.output||'1920x1080',poll=null;
  let live={question:null,title:null,timer:{},logo:{},ticker:{},effect:{},slate:{}};
  let label='Зразок · '+tabs[activeTab][0];
  try{
    setupDraft();
    if(recovery)return;
    const form=$('#editor form'),d=form?values(form):{};
    if(activeTab==='slate'){
      live.slate=slateData(form);
      live.slate.endsAt=Date.now()+live.slate.seconds*1000;
      label=backgrounds[d.background]+' · '+(live.slate.layout==='full'?'на весь екран':d.countdown?format(live.slate.seconds*1000):'без відліку');
    }else if(activeTab==='timer'){
      const ms=secondsOf(d)*1000;
      live.timer={visible:true,status:'running',durationMs:ms,endsAt:Date.now()+ms,label:d.label};
    }else if(activeTab==='effects'){
      live.effect={id:String(serial),at:Date.now(),...effectData(values(form))};
      label=effects[d.kind][0]+' · '+effectDuration(live.effect)/1000+' с';
    }else if(activeTab==='logo'){
      if(!d.asset)throw Error('Оберіть зображення для перегляду');
      live.logo={...d,visible:true,width:Number(d.width)};
    }else if(activeTab==='ticker')live.ticker={...d,visible:true,text:d.text||'Ваш інформаційний рядок'};
    else if(activeTab==='speakers')live.title={name:d.name||'Ім’я ведучого',role:d.role};
    else if(activeTab==='question')live.question=sample||{name:d.name||'Учасник',text:d.text||'Введіть текст або оберіть запитання з черги',tag:d.tag};
    else if(activeTab==='polls'){
      const current=state.polls.find(p=>p.id===state.activePollId);
      poll=d.question?{question:d.question,options:d.options.split('\n').filter(Boolean).map(label=>({label,votes:0}))}:current;
      if(!poll)throw Error('Введіть запитання голосування');
    }else if(activeTab==='scenes'&&sample){
      live=structuredClone(sample.live);brand=sample.brand;label=sample.name;
    }else{
      if(activeTab==='output')output=d.size;
      if(activeTab==='graphics'){
        brand={...brand,...d,scale:Number(d.scale),pace:Number(d.pace),margin:Number(d.margin),reducedMotion:!!d.reducedMotion};
        if(!form.checkValidity())throw Error('Перевірте параметри оформлення');
      }
      if(d.sample==='slate')live.slate={visible:true,title:'Невдовзі починаємо',subtitle:'Дякуємо, що ви з нами',countdown:true,seconds:300,endsAt:Date.now()+300000,background:'waves'};
      else if(d.sample==='poll')poll={question:'Який формат обираєте?',options:[{label:'Інтерв’ю',votes:36},{label:'Майстер-клас',votes:64}],reveal:true};
      else if(['graphics','output'].includes(activeTab)){
        live.question={name:'Марія',text:'Як створити власний стиль трансляції?',tag:'Запитання'};
        live.title={name:'Андрій Коваль',role:'Ведучий'};
      }else label=activeTab==='scenes'?'Оберіть сцену для перегляду':'Налаштування · без графіки';
    }
    if(meta.demo){
      if(live.logo.asset)live.logo.asset=await request('/api/proof-image',{asset:live.logo.asset});
      if(live.slate.background==='image')live.slate.source=await request('/api/proof-image',{asset:live.slate.source});
    }
  }catch(error){label=error.message;live={timer:{},logo:{},ticker:{},effect:{},slate:{}}}
  if(serial!==proofSerial)return;
  monitor(frame,output);
  note.textContent=label;
  frame.contentWindow.postMessage({brand,live,output,poll},location.origin);
}
function showRehearsal(){
  $('.rehearsal').scrollIntoView({block:'nearest'});
}
function draftChanged(){
  setupDraft();
  clearTimeout(previewDelay);
  previewDelay=setTimeout(()=>rehearse(),230);
}
function summary(){
  const {slate:s,question:q,title,timer,logo,ticker,pollVisible}=state.live;
  if(recovery)$('#recovery-status').textContent=s.visible?'Заставка активна. Натисніть «Зняти заставку» у списку шарів.':'Заставка вимкнена. Можна повернутися до перегляду.';
  const hidden=s.visible&&(['question','speakers','timer','ticker','polls'].includes(activeTab)||((s.background==='youtube'||s.layout==='full')&&['effects','logo'].includes(activeTab)));
  $('#output-note').classList.toggle('blocked',hidden);
  const layers=[
    q&&['Запитання · '+q.name,'question.hide',{}],
    title&&['Титр · '+title.name,'title.hide',{}],
    timer.visible&&['Таймер','timer.visible',{visible:false}],
    logo.visible&&['Логотип','logo.set',{...logo,visible:false}],
    ticker.visible&&['Рядок','ticker.set',{...ticker,visible:false}],
    pollVisible&&['Голосування','poll.visible',{visible:false}]
  ].filter(Boolean);
  const visible=s.visible?[['Заставка','slate.hide',{}],...layers.filter(l=>l[1]==='logo.set'&&s.background!=='youtube'&&s.layout!=='full')]:layers;
  if($('#effect-form'))prepareEffect();
  const fx=state.live.effect;
  const until=fx.at+effectDuration(fx)-Date.now()-offset;
  const playing=until>0 && !state.brand.reducedMotion && !matchMedia('(prefers-reduced-motion: reduce)').matches && !(s.visible&&(s.background==='youtube'||s.layout==='full'));
  clearTimeout(effectRefresh);
  if(playing){
    visible.push(['Ефект · '+effects[fx.kind][0],'effect.fire',{kind:'none'}]);
    effectRefresh=setTimeout(summary,until+30);
  }
  const n=visible.length;
  $('#layer-count').textContent=n+' '+(n===1?'шар':n>1&&n<5?'шари':'шарів');
  $('#live-label').textContent=(meta.demo?'ДЕМО · ':'')+(n?'НА ВИХОДІ':'ВИХІД ПОРОЖНІЙ');
  $('.program').classList.toggle('has-layers',n>0);
  $('#resolution').textContent=dims(state.output||'1920x1080');
  monitor($('#preview'),state.output||'1920x1080');
  $('#output-note').textContent=hidden?'Заставка перекриває цей елемент. Спочатку зніміть її з виходу.':meta.demo?'Другий монітор показує демовихід. Ваші зміни видно тільки у цьому браузері.':'Вихід показує графіку для OBS. Статус трансляції перевіряйте у програмі, яка веде ефір.';
  $('#live-summary').innerHTML=visible.map(([name,type,data])=>`<div class="live-row"><span>${escape(name)} ${type==='slate.hide'&&s.countdown?'<b id="live-clock"></b>':''}</span>${command(type,type==='slate.hide'?'Зняти заставку':'Зняти',data)}</div>`).join('')||'<div class="note-box">Оверлей прозорий. Підготуйте елемент і натисніть «В ефір».</div>';
  if(s.visible&&layers.length>n-1)$('#live-summary').insertAdjacentHTML('beforeend','<div class="note-box">За заставкою · '+layers.filter(l=>!visible.includes(l)).map(l=>escape(l[0])).join(', ')+'</div>');
  if($('#timer-controls'))$('#timer-controls').innerHTML=timer.visible?'<div class="buttons"><span id="timer-big"></span>'+command(timer.status==='running'?'timer.pause':'timer.start',timer.status==='running'?'Пауза':'Продовжити')+'</div>':'';
  if($('#live-clock'))$('#live-clock').textContent=format(s.endsAt?Math.max(0,s.endsAt-Date.now()-offset):remaining());
}
