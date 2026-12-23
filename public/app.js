import {createLibrary} from './library.js';
import {createStudio} from './studio.js';
import { tr, language } from './locale.js';
import { expireLayers, presetBox, sizes, backgrounds, mediaSource, effects, markers, effectDuration } from './formats.js';
const $ = s => document.querySelector(s);
const escape = value => String(value ?? '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[s]);
const paths = { question:'M5 5h14v10H9l-4 4V5zm4 4h6m-6 3h4', speakers:'M16 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m10-13a3 3 0 1 1-6 0 3 3 0 0 1 6 0m4 6a4 4 0 0 1 4 4v3', timer:'M12 8v5l3 2M9 2h6m3 3 2 2M21 13a9 9 0 1 1-18 0 9 9 0 0 1 18 0', graphics:'M3 4h18v16H3V4zm0 11 5-5 5 5 4-3 4 4M15 8h.01', polls:'M4 20V11h4v9m3 0V4h4v16m3 0v-6h4v6', scenes:'M3 4h18v12H3zM7 20h10m-5-4v4', effects:'m12 2 2.8 6.2L22 11l-7.2 2.8L12 21l-2.8-7.2L2 11l7.2-2.8L12 2z', obs:'M4 4h16v12H4zM8 20h8m-4-4v4m-4-9 3 3 5-6', connect:'M8 8 4 12l4 4m8-8 4 4-4 4m-3-11-2 22' };
const icon = id => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[id]}"></path></svg>`;
Object.assign(paths,{slate:'M3 5h18v14H3z M10 9l5 3-5 3z',logo:paths.graphics,ticker:'M2 7h20v10H2z M6 12h12',output:'M2 4h20v14H2z M8 21h8'});
Object.assign(paths,{quick:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',canvas:paths.graphics,monitor:paths.obs,projects:"M3 5h7l2 3h9v12H3z",atem:"M2 6h20v12H2z M6 10v4m4-4v4m4-4v4m4-4v4"});
const en=language==='en';
const tabs={
  quick:['Quick Control',en?'Control surface':'Пульт оператора',en?'Tap to fire. Configure to assign controls.':'Натисніть, щоб запустити. Для зміни призначень виберіть «Налаштувати».'],
  projects:[en?'Projects':'Проєкти',en?'Library':'Бібліотека',en?'One active project for all operators':'Один активний проєкт для всіх операторів'],
  clip:[en?'Clip':'Відео','',''],
  canvas:[en?'Editor & media':'Редактор і медіа',en?'Layers':'Шари',en?'Edit in Preview. Take the layout when ready.':'Редагуйте макет у репетиції. Виведіть його в ефір, коли будете готові.'],
  monitor:[en?'Video return':'Моніторинг','OBS · WebRTC',en?'Operator monitors only':'Відео лише на моніторах оператора'],
  slate:[tr("Заставка"),tr("Заставка з відліком"),tr("Задайте час і фон. Перевірте репетицію та запустіть відлік в ефірі.")],
  question:[tr("Запитання"),tr("Нове запитання"),tr("Додайте текст у чергу. Для показу натисніть «В ефір» у черзі.")],
  speakers:[tr("Титри"),tr("Ім’я та роль"),tr("Введіть дані або виберіть збереженого ведучого.")],
  timer:[tr("Кутовий таймер"),tr("Таймер поверх відео"),tr("Для відповідей і вправ. Повноекранний відлік є в розділі «Заставка».")],
  logo:[tr("Зображення"),tr("Логотипи, QR-коди та фото"),tr("Підготуйте шар у репетиції. Зміни потраплять на вихід лише після підтвердження.")],
  ticker:[tr("Рухомий рядок"),tr("Повідомлення"),tr("Текст рухатиметься внизу кадру.")],
  polls:[tr("Голосування"),tr("Опитування"),tr("Створіть картку, відкрийте збір відповідей і покажіть результати.")],
  effects:[tr("Ефекти"),tr("Разова анімація"),tr("Виберіть ефект для репетиції. Під час показу він зникає автоматично.")],
  scenes:[tr("Сцени"),tr("Збережені композиції"),tr("Перевірте збережену сцену перед заміною всього виходу.")],
  graphics:[tr("Оформлення"),tr("Стиль і переходи"),tr("Виберіть появу карток. Для повторного перегляду натисніть «Повторити».")],
  output:[tr("Формат виходу"),tr("Роздільна здатність"),tr("Виберіть формат кадру та узгодьте його з OBS.")],
  obs:['OBS / LUT',tr("Керування OBS"),tr("Фільтри обробляють відео всередині OBS.")],
  connect:[tr("Підключення"),tr("Адреси та доступ"),tr("Підключення OBS, оператора й аудиторії.")]
};
const params=new URLSearchParams(location.search);
const remote=params.has('remote');
const recovery=params.get('safe')==='1';
const lite=params.has('lite')||matchMedia('(max-width: 900px), (pointer: coarse)').matches;
let proofSerial=0,previewDelay,lastSample,effectRefresh;
let state, meta, activeTab=remote?'quick':params.get('panel')==='atem'?'connect':Object.hasOwn(tabs,params.get('panel'))?params.get('panel'):'slate', events, offset=0, toastTimer, connected=false;
function toast(message, error=false) {
  const dialog=$('dialog[open]');
  if(error&&dialog){
    const node=dialog.querySelector('.dialog-error')||dialog.appendChild(document.createElement('p'));
    node.className='dialog-error';node.textContent=message;node.scrollIntoView({block:'nearest'});return;
  }
  $('#toast').textContent=message; $('#toast').className=`toast show${error?' error':''}`; clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),4000); }
async function request(url, data, method) {
  const res=await fetch(url,{method:method || (data === undefined?'GET':'POST'),headers:data===undefined?{}:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)});
  const result=await res.json();
  if(!res.ok) { if(res.status===401 && !url.includes('/auth')) { $('#login').hidden=false; $('#app').hidden=true; events?.close(); } throw new Error(tr(result.error) || tr("Не вдалося виконати дію")); }
  return result;
}
function receive(message) {
  // HTTP command responses and SSE can arrive in a different order across two operators.
  if(state && message.state.revision < state.revision)return;
  const updateImages=activeTab==='logo' && JSON.stringify(state?.live.images)!==JSON.stringify(message.state.live.images);
  const switched=state?.projectId!==message.state.projectId;
  state=message.state;offset=message.now-Date.now();if(switched){studio.syncProject();nav('projects')}dynamic();
  if(updateImages && $('#logo-form'))rehearse();
}
async function act(type,data={}) { const message=await request('/api/action',{type,data}); receive(message); return message; }
function empty(title,description,symbol='＋') { return `<div class="empty"><div class="empty-icon">${symbol}</div><strong>${title}</strong><p>${description}</p></div>`; }
function command(type,label,data={},classes='') { return `<button type="button" class="${classes}" data-command="${type}" data-payload="${escape(JSON.stringify(data))}">${label}</button>`; }
function status(yes,text) { return `<div class="status-bar"><span class="dot ${yes?'green':''}"></span>${text}</div>`; }
function remaining() { const t=state.live.timer; return t.status==='running'?Math.max(0,t.endsAt-Date.now()-offset):t.remainingMs; }
function format(ms) { const n=Math.ceil(ms/1000); return `${n>=3600?`${Math.floor(n/3600)}:`:''}${String(Math.floor(n/60)%60).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`; }
const dims=size=>size.replace('x',' × ');
const options=(items,current)=>Object.entries(items).map(([id,label])=>`<option value="${escape(id)}" ${id===current?'selected':''}>${escape(label)}</option>`).join('');
const timeFields=sec=>`<div class="two"><label>${tr("Хвилини")}<input name="minutes" type="number" min="0" max="1440" required value="${Math.floor(sec/60)}"></label><label>${tr("Секунди")}<input name="seconds" type="number" min="0" max="59" required value="${sec%60}"></label></div>`;
function slatePanel(){
  const s=state.live.slate.clip?{}:state.live.slate,bg=s.background||'aurora';
  return `<form id="slate-form">
  <label>${tr("Фон заставки")}<select name="background">${options(backgrounds,bg)}</select></label>
  <div id="photo"><label>${tr("Завантажити фото · до")} ${meta.demo?1:5} ${tr("МБ")}<input id="asset-upload" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label>
  <label>${tr("Бібліотека")}<select name="asset"><option value="">${tr("Виберіть фото")}</option>${options(Object.fromEntries(meta.assetList.map((a,i)=>[a,library.title(a)])),s.source)}</select></label></div>
  <div id="movie"><label>${tr("Посилання HTTPS")}<input name="url" placeholder="https://…" value="${escape(['youtube','video'].includes(bg)?s.source:'')}" maxlength="2048"></label>
  <label id="youtube-mode">${tr("Макет YouTube")}<select name="youtubeLayout">${options({full:tr("Тільки відео на весь екран"),strip:tr("Відео та смуга внизу"),side:tr("Відео поруч із текстом")},bg==='youtube'?s.layout||'side':'full')}</select></label>
  <label id="video-mode">${tr("Макет відеофону")}<select name="videoLayout">${options({cover:tr("Текст і відлік поверх відео"),full:tr("Тільки відео на весь екран")},bg==='video'?s.layout:'cover')}</select></label>
  <label><input type="checkbox" name="loop" ${s.loop===false?'':'checked'}> ${tr("Зациклити відео")}</label><p class="hint" id="movie-note"></p></div>
  <label id="shade">${tr("Затемнення фону")}<input type="range" name="shade" min="0" max="95" value="${s.shade??45}"></label>
  <div id="slate-copy" class="two"><label>${tr("Заголовок")}<input name="title" maxlength="120" required value="${escape(s.takeId?s.title:tr(s.title||"Невдовзі розпочинаємо"))}"></label><label>${tr("Підзаголовок")}<input name="subtitle" maxlength="180" value="${escape(s.takeId?s.subtitle:tr(s.subtitle||"Дякуємо, що ви з нами"))}"></label></div>
  <label id="slate-count"><input type="checkbox" name="countdown" ${!s.takeId||s.countdown?'checked':''}> ${tr("Зворотний відлік")}</label>
  <div id="duration">${timeFields(s.seconds||300)}<div class="chip-row">${[1,3,5,10,15].map(n=>`<button type="button" data-seconds="${n*60}">${n} ${tr("хв")}</button>`).join('')}</div></div>
  <div id="final-options">
  <label>${en?'After countdown':'Після відліку'}<select name="after"><option value="">${en?'No clip':'Без ролика'}</option>${options(Object.fromEntries(library.playable().map(r=>[r.asset,r.name+'.'+r.ext])),s.after?.source)}</select></label>
  <label id="after-sound"><input type="checkbox" name="afterSound" ${s.after?.audio?'checked':''}> ${en?'Clip audio on OBS output':'Звук ролика на виході OBS'}</label>
  <label><input type="checkbox" name="autoHide" ${s.autoHide?'checked':''}> ${tr('Зняти з ефіру на нулі')}</label>
  <label><input type="checkbox" name="buildUp" ${s.buildUp?'checked':''}> ${tr('Нагнітання')}</label>
  <div class="two" id="build-fields">
  <label>${tr('Останні секунди')}<input name="buildSeconds" type="number" min="1" max="86400" required value="${s.buildSeconds||10}"></label>
  <label>${tr('Стиль')}<select name="buildStyle">${options({pulse:tr('Пульсація'),glow:tr('Сяйво'),both:tr('Пульсація й сяйво')},s.buildStyle||'pulse')}</select></label></div>
  </div><button class="primary full" type="submit"></button>
  <p class="hint" id="slate-explain">${tr("Заставка закриває інші картки. На нулі вона залишається до натискання «Зняти заставку». Попередні шари знову з’являться.")}</p></form>`;
}
function timerPanel(){
  const t=state.live.timer;
  return `<form id="timer-form"><label>${tr("Підпис")}<input name="label" maxlength="80" value="${escape(t.defaultLabel?tr(t.label):t.label)}"></label>${timeFields(t.durationMs/1000)}
  <div class="chip-row">${[30,60,120,300].map(n=>`<button type="button" data-seconds="${n}">${n<60?n+` ${tr("с")}`:n/60+` ${tr("хв")}`}</button>`).join('')}</div>
  <label><input type="checkbox" name="autoHide" ${t.autoHide?'checked':''}> ${tr('Зняти з ефіру на нулі')}</label>
  <button type="submit" class="primary full">${tr("В ефір · запустити таймер")}</button></form><div id="timer-controls"></div>`;
}
function effectsPanel(){
  const group=(title,kinds)=>`<optgroup label="${title}">${kinds.map(k=>`<option value="${k}">${effects[k][0]}</option>`).join('')}</optgroup>`;
  return `<form id="effect-form"><label>${tr("Ефект")}<select name="kind">
    ${group(tr("Робота зі слайдом"),markers)}
    ${group(tr("Участь аудиторії"),['chat','vote','countdown'])}
    ${group(tr("Пояснення та підсумки"),['correct','myth','fact','keypoint','applause'])}
    ${group(tr("Святкування та світло"),['confetti','pulse','sweep'])}
    </select></label>
    <div id="effect-note" class="note-box"></div>
    <div id="fx-fields"></div>
    <button type="submit" class="primary full">${tr("В ефір · відтворити один раз")}</button></form>`;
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
    fields.innerHTML=(marker?'<div class="two">'+range(tr("Ліворуч ↔ праворуч"),'x')+range(tr("Вгору ↕ вниз"),'y')+'</div>'+range(tr("Розмір"),'size',200,40,100):'')+
      (defaultLabel?`<label>${tr("Текст на екрані")}<input name="label" maxlength="100" value="${escape(defaultLabel)}"></label>
      <label>${tr("Розміщення")}<select name="position"><option value="top">${tr("Угорі")}</option><option value="middle">${tr("По центру")}</option><option value="bottom">${tr("Унизу")}</option></select></label>`:'')+
      (marker||defaultLabel?`<label>${tr("Тривалість у секундах")}<input type="number" name="duration" min="2" max="20" step="0.5" required value="${ms/1000}"></label>`:'');
  }
  const hint=marker?tr("Натисніть на потрібне місце у вікні репетиції або скористайтеся повзунками."):defaultLabel?tr("Введіть свій текст. Це візуальна підказка, вона не запускає збір відповідей."):name+' · '+ms/1000+` ${tr("с. Для перегляду натисніть «Повторити».")}`;
  $('#effect-note').textContent=off?tr("Рух вимкнено. Перевірте оформлення та системні налаштування."):blocked?tr("Зніміть відеозаставку для показу ефекту."):hint;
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
  return `<form id="output-form"><label>${tr("Розмір оверлею")}<select name="size">${options(Object.fromEntries(sizes.map(s=>[s,dims(s)+' · '+(s==='1080x1080'?'1:1':Number(s.split('x')[0])<Number(s.split('x')[1])?'9:16':'16:9')])),state.output||'1920x1080')}</select></label>
  <div class="note-box" id="dimensions"></div><button class="primary full" type="submit">${tr("Застосувати формат виходу")}</button></form>`;
}
function secondsOf(d){
  const n=Number(d.minutes)*60+Number(d.seconds);
  if(!Number.isInteger(n)||n<1||n>86400)throw Error(tr("Задайте тривалість від 1 секунди до 24 годин"));
  return n;
}
function slateData(f){
  const d=values(f),kind=d.background;
  const source=mediaSource(kind,kind==='image'?d.asset:d.url);
  if(['image','video','youtube'].includes(kind)&&!source)throw Error(kind==='image'?tr("Оберіть зображення"):`${tr("Перевірте посилання HTTPS на")} `+(kind==='youtube'?'YouTube':tr("файл MP4 або WebM")));
  const layout=kind==='youtube'?d.youtubeLayout:kind==='video'?d.videoLayout:'cover';
  return {visible:true,title:f.elements.title.value,subtitle:f.elements.subtitle.value,background:kind,layout,source,loop:f.elements.loop.checked,
    after:d.countdown&&d.after?library.clip(d.after,d.afterSound):undefined,autoHide:!!d.autoHide,buildUp:!!d.buildUp,buildSeconds:Number(d.buildSeconds||10),buildStyle:d.buildStyle||'pulse',
    shade:Number(d.shade),countdown:!!d.countdown,seconds:d.countdown?secondsOf(d):300};
}

function takeButton(form){
  return form.querySelector('button[type=submit]')||$('#proof-footer button');
}
function clipPanel(){
  return `<form id="clip-form"><strong id="clip-title">${escape(library.title(library.current()))}</strong>
   <label><input type="checkbox" name="sound"> ${en?'Enable audio on OBS output':'Увімкнути звук на виході OBS'}</label>
   <p class="hint">${en?'Plays once over the full frame. To start automatically, select it under Starting screen → After countdown.':'Один показ на весь екран. Для автоматичного запуску виберіть ролик у «Заставка → Після відліку».'}</p>
   <button type="submit">${en?'Play on output':'В ефір · відео'}</button></form>`;
}
const drafts=new Map();
let draftKey;
function nav(tab) {
  if(remote)tab='quick';
  if(draftKey&&$('#editor form'))drafts.set(draftKey,[...$('#editor form').elements].filter(x=>x.name&&x.type!=='file').map(x=>[x.name,x.type==='checkbox'?x.checked:x.value]));
  draftKey=['slate','timer','speakers','effects'].includes(tab)?(state.projectId||'main')+'/'+tab:'';

  if(tab==='clip'&&!library.current())tab='canvas';
  const editing=['canvas','logo','clip'].includes(tab);
  const section=editing?'canvas':tab;
  $('#proof-footer button')?.remove();
  $('#proof-frame').style.pointerEvents='';
  activeTab=tab;
  for(const column of document.querySelectorAll('.desk>section'))column.scrollTop=0;
  $('#reset-image').hidden=tab!=='logo';
  $('#nav').innerHTML=Object.entries(tabs).filter(([id])=>!['logo','clip'].includes(id)).map(([id,[label]])=>`<button aria-label="${label}" data-tab="${id}" class="${id===section?'active':''}" title="${label}">${icon(id)}<span>${label}</span></button>`).join('');
  if(meta.embedded){
    const heading=document.createElement('strong');
    heading.className='settings-heading';
    heading.textContent=en?'Settings':'Налаштування';
    $('#nav [data-tab=output]').before(heading);
  }
  $('#breadcrumb').textContent=tabs[section][0]; $('#page-title').textContent=tabs[tab][0];
  $('#page-description').textContent=tabs[tab][2];
  $('#editor-title').textContent=tabs[tab][1]; $('#editor-subtitle').textContent=''; $('#editor-icon').innerHTML=icon(tab);
  $('.queue-card').hidden=tab!=='question';
  const views={stats:()=>"",audio:()=>"",record:()=>"",pip:()=>"",...studio.views,clip:clipPanel,slate:slatePanel,logo:logoPanel,ticker:tickerPanel,output:outputPanel,question:questionPanel,speakers:speakersPanel,timer:timerPanel,graphics:graphicsPanel,polls:pollsPanel,scenes:scenesPanel,effects:effectsPanel,obs:obsPanel,connect:connectPanel};
  $('#editor').innerHTML=views[tab](); studio.enter(tab);if(editing)library.mount(tab);bindForms();panelDynamic();summary();
  if(['clip','slate','speakers','timer','logo','ticker','effects'].includes(tab)){
    const form=$('#editor form'),button=takeButton(form);
    button.classList.add('primary');button.setAttribute('form',form.getAttribute('id'));
    $('#proof-footer').append(button);
  }
  if(tab==='effects')$('#effect-form').elements.kind.value='confetti';
  for(const [key,v] of drafts.get(draftKey)||[]){
    const input=$('#editor form').elements.namedItem(key);
    if(input)if(input.type==='checkbox')input.checked=v;else input.value=v;
  }
  // Persist draft switches per project without taking the draft to air.
  if(['timer','slate'].includes(tab)){
    for(const field of document.querySelectorAll('#editor form input[type=checkbox][name]')){
      const key='lazycue.switch/'+draftKey+'/'+field.name;
      if(!drafts.has(draftKey)&&localStorage[key]!=null)field.checked=localStorage[key]==='1';
      field.addEventListener('change',()=>localStorage[key]=+field.checked);
    }
  }
  if(drafts.has(draftKey))$('#editor form').dispatchEvent(new Event('change',{bubbles:true}));
  rehearse();
  const active=$('#nav .active');
  if(innerWidth<=900)$('#nav').scrollLeft=active.offsetLeft-40;
  if(scrollY>100)window.scrollTo(0,0);
}
function questionPanel() { return `<form id="question-form"><input type="hidden" name="id"><label>${tr("Ім’я учасника")}<input name="name" maxlength="80" placeholder="${tr("Наприклад, Олена")}" value=""></label><label>${tr("Текст запитання")}<textarea name="text" required maxlength="600" placeholder="${tr("Вставте запитання з чату…")}"></textarea></label><div class="char-count"><span id="char-count">0</span> / 600</div><label>${tr("Підпис картки")}<input name="tag" value="${tr("Запитання аудиторії")}" maxlength="60"></label><div class="form-note"><span class="dot"></span> ${tr("Збереження додає текст у чергу, без показу")}</div><button class="primary full" type="submit">${tr("Додати в чергу")} <span>＋</span></button></form><div class="hint">${tr("Оператор вибирає запитання, перевіряє текст і натискає «В ефір». Панель не імпортує чат автоматично.")}</div>`; }
function speakersPanel() { return `<form id="title-form"><label>${tr("Ім’я ведучого")}<input name="name" required maxlength="80" placeholder="${tr("Ім’я Прізвище")}"></label><label>${tr("Роль або посада")}<input name="role" maxlength="120" placeholder="${tr("Ведучий трансляції")}"></label><button class="primary full" type="submit">${tr("В ефір · титр")} <span>↗</span></button><div class="buttons"><button type="button" id="save-speaker">${tr("Зберегти ведучого")}</button></div></form><div class="section-label">${tr("ВАШІ ВЕДУЧІ")}</div><div id="speakers-list"></div>`; }
function graphicsPanel() {
  const b=state.brand,l=state.live.logo,t=state.live.ticker;
  return `<form id="brand-form">
  <label>${tr("Зразок для репетиції")}<select name="sample" id="proof-kind"><option value="cards">${tr("Запитання й титр")}</option><option value="slate">${tr("Заставка")}</option><option value="poll">${tr("Голосування")}</option></select></label>
  <label>${tr("Стиль графіки")}<select name="design"><option value="prism">${tr("Призма · градієнт")}</option><option value="signal">${tr("Сигнал · прямі лінії")}</option><option value="soft">${tr("Сфера · округлі форми")}</option></select></label>
  <div class="two"><label>${tr("Другий колір")}<input name="second" type="color" value="${b.second||'#68b9ff'}"></label>
  <label>${tr("Шрифт")}<select name="typeface"><option value="sans">${tr("Гротеск")}</option><option value="serif">${tr("Антиква")}</option><option value="mono">${tr("Моно")}</option></select></label></div>
  <label>${tr("Позиція запитань і титрів")}<select name="anchor"><option value="left">${tr("Ліворуч")}</option><option value="center">${tr("По центру")}</option><option value="right">${tr("Праворуч")}</option></select></label>
  <label>${tr("Назва проєкту")}<input name="name" maxlength="100" value="${escape(b.name)}"></label><div class="two"><label>${tr("Акцентний колір")}<input type="color" name="accent" value="${b.accent}"></label><label>${tr("Тема оверлею")}<select name="theme"><option value="midnight">${tr("Темна")}</option><option value="light">${tr("Світла")}</option><option value="glass">${tr("Напівпрозора")}</option></select></label></div><label>${tr('Поява та зникнення')}<select name="motion"><option value="wipe">${tr("Розкриття по діагоналі")}</option><option value="lift">${tr("Підйом із глибини")}</option><option value="slide">${tr("Плавний рух")}</option><option value="fade">${tr("Розчинення")}</option><option value="pop">${tr("М’який масштаб")}</option><option value="blur">Blur</option><option value="iris">Iris</option><option value="split">Split</option><option value="elastic">Elastic</option><option value="flip">3D Flip</option><option value="glitch">Glitch</option><option value="none">${tr("Без анімації")}</option></select></label><div class="two"><label>${tr('Тривалість переходу, мс')}<input name="pace" type="number" min="200" max="1400" value="${b.pace??640}"></label><label>${tr("Масштаб")}<input name="scale" type="number" min="0.7" max="1.3" step="0.05" value="${b.scale}"></label><label>${tr("Відступ, px")}<input name="margin" type="number" min="20" max="160" value="${b.margin}"></label></div><label><input name="reducedMotion" type="checkbox" ${b.reducedMotion?'checked':''}> ${tr("Зменшити рух і вимкнути ефекти")}</label><button class="primary full" type="submit">${tr("Застосувати оформлення")}</button></form>`;}
function logoPanel(){
  const positions={'top-right':tr('Праворуч угорі'),'top-left':tr('Ліворуч угорі'),'bottom-left':tr('Ліворуч унизу'),'bottom-right':tr('Праворуч унизу'),left:tr('Велике ліворуч'),right:tr('Велике праворуч'),center:tr('По центру'),custom:tr('Вручну')};
  return `<form id="logo-form">
    <div class="buttons"><button type="button" id="new-image">＋ ${tr('Нове зображення')}</button><span class="hint" id="image-mode"></span></div>
    <input type="hidden" name="id">
    <label>${tr("Завантажити PNG, JPG, WebP або GIF")}<input type="file" id="asset-upload" accept="image/png,image/jpeg,image/webp,image/gif"></label>
    <label>${tr("Бібліотека зображень")}<select name="asset" required><option value="">${tr("Оберіть зображення")}</option>${meta.assetList.map((a,i)=>`<option value="${escape(a)}">${escape(library.title(a))}</option>`).join('')}</select></label>
    <label>${tr('Розміщення')}<select name="position">${options(positions,'top-right')}</select></label>
    <div class="image-fields">${['x','y','width','height','angle'].map((key,i)=>`<label>${['X %','Y %',tr('Ширина')+' %',tr('Висота')+' %',tr('Поворот')+' °'][i]}<input type="number" step="any" min="${[0,0,2,2,-180][i]}" max="${[100,100,150,150,180][i]}" required name="${key}"></label>`).join('')}</div>
    <label><input type="checkbox" name="lock" checked> ${tr('Зберігати пропорції')}</label>
    <p class="hint">${tr('Перетягуйте зображення в репетиції. Кут змінює масштаб, верхній круг обертає. Для QR-кодів зберігайте пропорції.')}</p>
    <button class="primary" type="submit">${tr('В ефір · зображення')}</button>
  </form>`;
}
function imageData(d){
  return {id:d.id,asset:d.asset,x:+d.x,y:+d.y,width:+d.width,height:+d.height,angle:+d.angle,fit:d.lock?'contain':'fill'};
}
function setBox(box,position='custom'){
  const els=$('#logo-form').elements;
  for(const key of ['x','y','width','height','angle'])els[key].value=box[key];
  els.lock.checked=box.fit!=='fill';
  els.position.value=position;
}
function editImage(image){
  const f=$('#logo-form'), els=f.elements;
  els.id.value=image?.id||'';
  els.asset.value=image?.asset||'';
  if(image&&!els.asset.value){
    els.asset.add(new Option(tr('Зображення'),image.asset));els.asset.value=image.asset;
  }
  setBox(image||presetBox(),image?'custom':'top-right');
  $('#image-mode').textContent=image?tr('Редагування шару'):tr('Новий шар');
  takeButton(f).textContent=image?tr('Оновити в ефірі'):tr('В ефір · зображення');
}
function bindImages(){
  const f=$('#logo-form');
  if(!f)return;
  editImage();
  $('#proof-frame').style.pointerEvents='auto';
  $('#new-image').onclick=()=>{editImage();rehearse()};
  f.elements.position.onchange=e=>{
    if(e.target.value!=='custom')setBox(presetBox(e.target.value),e.target.value);
    rehearse();
  };
  f.addEventListener('input',e=>{
    if(['width','height','angle','x','y','lock'].includes(e.target.name))f.elements.position.value='custom';
  });
  onForm('logo-form',async d=>{
    const result=await act('image.take',imageData(d));
    if(f.isConnected){
      const list=result.state.live.images;
      editImage(d.id?list.find(i=>i.id===d.id):list.at(-1));
      rehearse();
    }
    toast(tr('Зображення закріплено'));
  });
}
addEventListener('message',e=>{
  if(e.origin!==location.origin||e.source!==$('#proof-frame').contentWindow||!$('#logo-form'))return;
  if(e.data?.box){
    clearTimeout(previewDelay);
    setBox(e.data.box);
  }
});
function tickerPanel(){
  const t=state.live.ticker;
  return `<form id="ticker-form">
    <label>${tr('Текст')}<textarea name="text" required maxlength="800">${escape(t.defaultText?tr(t.text):t.text)}</textarea></label>
    <label>${tr('Швидкість')}<input name="speed" type="range" min="20" max="200" value="${t.speed}"></label>
    <button class="primary full" type="submit">${tr('В ефір · рядок')}</button>
    <label>${tr('Назва шаблону')}<input name="preset" maxlength="80"></label>
    <button type="button" id="save-ticker">${tr('Зберегти шаблон')}</button>
    </form><div class="section-label">${tr('Мої рядки')}</div><div id="ticker-list"></div>`;
}
function renderTickers(){
  const list=$('#ticker-list');
  if(!list)return;
  list.innerHTML=(state.tickers||[]).map(t=>`<div class="ticker-preset">
    <strong>${escape(t.name)}</strong><p>${escape(t.text)}</p>
    <div class="buttons"><button type="button" data-ticker="${t.id}">${tr('Перегляд')}</button>
    ${command('ticker.take',tr('В ефір'),{id:t.id},'primary')}
    ${command('ticker.delete',tr('Видалити'),{id:t.id})}</div></div>`).join('')||`<p class="hint">${tr('Збережіть текст і швидкість для наступних ефірів.')}</p>`;
}

function pollsPanel() { return `<div class="note-box">${meta.demo?`${tr("Додайте пробні голоси кнопками")} <strong>＋ / −</strong> ${tr("або відкрийте форму відповіді в новій вкладці. Це демонстрація: дані не передаються іншим пристроям чи віддаленій аудиторії.")}`:`${tr("Оператор може додавати голоси з чату кнопками")} <strong>＋ / −</strong>${tr(". Голосування за окремим посиланням працює в локальній мережі; для віддалених учасників потрібна публічна HTTPS-адреса сервера.")}`}</div><div id="poll-current"></div><details><summary>${tr("Нове голосування")}</summary><form id="poll-form"><label>${tr("Запитання")}<input name="question" maxlength="180" required placeholder="${tr("Що розберемо наступним?")}"></label><label>${tr("Варіанти — кожен із нового рядка")}<textarea name="options" required placeholder="${tr("Практичний приклад&#10;Поширені помилки&#10;Відповіді на запитання")}"></textarea></label><button type="submit" class="primary full">${tr("Створити голосування")}</button></form></details><div class="section-label">${tr("ЗБЕРЕЖЕНІ ГОЛОСУВАННЯ")}</div><div id="poll-list"></div>`; }
function scenesPanel() { return `<div class="note-box">${tr("Сцена зберігає")} <strong>${tr("поточну композицію графіки")}</strong> ${tr("та оформлення. Сцена не перемикає відеоджерела. Таймер і голосування не запускаються з пресету.")}</div><form id="scene-form"><label>${tr("Назва композиції")}<input name="name" maxlength="80" required placeholder="${tr("Вступ / Ведучий / Запитання")}"></label><button class="primary full" type="submit">${tr("Зберегти поточну композицію")}</button></form><div id="scenes-list"></div><div class="section-label">${tr("ОСТАННІ КОМАНДИ")}</div><div id="history-list"></div>`; }
function obsPanel() { return `<div class="note-box"><strong>${tr("LUT змінює відео в OBS.")}</strong> ${tr("Прозорий Browser Source сам не може перефарбувати камеру під ним. Ця панель керує вже доданими фільтрами через OBS WebSocket 5.")}</div><div class="buttons"><button id="load-obs">${tr("Оновити джерела")}</button></div><label style="margin-top:16px">${tr("Джерело відео")}<select id="obs-source"><option value="">${tr("Спочатку підключіть OBS")}</option></select></label><div id="obs-filters"></div><details><summary>${tr("Як підготувати LUT")}</summary><p>${tr("В OBS: Tools → WebSocket Server Settings → Enable WebSocket server. Залиште автентифікацію ввімкненою. Сервер цієї програми й OBS мають працювати на одному комп’ютері.")}</p><p>${tr("На потрібному джерелі відкрийте Filters → Effect Filters → Apply LUT та оберіть свій LUT. Потім оновіть джерела в панелі. Можна вмикати фільтр та змінювати його інтенсивність.")}</p><p>${tr("Фільтр діє на все зображення вибраного джерела.")}</p></details>`; }
function connectPanel() {
  const controls= `<div id="obs-controls"><form id="obs-form"><div class="two"><label>${tr("Порт")}<input name="port" type="number" value="${meta.connections?.obs.port||4455}" min="1024" max="65535" required></label><label>${tr("Сервер")}<input value="127.0.0.1" disabled></label></div><label>${tr("Пароль OBS WebSocket")}<input name="password" type="password" autocomplete="off" placeholder="${tr("З налаштувань OBS")}"></label><label><input type="checkbox" name="reconnect" ${meta.connections?.obs.reconnect?'checked':''}>${en?'Reconnect during session':'Відновлювати зв’язок протягом сесії'}</label><button class="primary full" type="submit">${tr("Підключити OBS")}</button></form><div id="obs-state" class="hint">${meta.obs.connected?tr("OBS підключено"):tr("OBS не підключено")}</div><div class="buttons"><button id="disconnect-obs">${tr("Відключити")}</button></div></div>`;
  if(meta.embedded)return controls;
  if(meta.desktop)return controls+'<div class="note-box">'+(en?'Select LazyCue Virtual Camera 3 Alpha in Meet. Use Operator / phone on the studio PC to enable LAN control.':'У Meet вибери LazyCue Virtual Camera 3 Alpha. Для мережевого доступу натисни «Оператор / телефон» на студійному ПК.')+'</div>';
  return controls+`<div class="status-bar"><span class="dot green"></span> ${tr("Сервер синхронізує оверлей наживо")}</div><div class="section-label">1 / OBS STUDIO</div><div class="note-box">Sources → + → <strong>Browser</strong>${tr(". Розмір")} <strong>${dims(state.output||"1920x1080")}</strong>${tr(". Розмістіть вище за відеоджерела.")}<code class="code-url">${escape(meta.overlayUrl)}</code><button id="copy-overlay-panel" class="full">${tr("Копіювати адресу оверлею")}</button></div><div class="section-label">${tr("2 / ПАНЕЛЬ ОПЕРАТОРА")}</div><div class="note-box">${tr("Відкрийте одну з адрес у тій самій мережі:")}${meta.lan.map(url=>`<code class="code-url">${escape(url)}/control</code>`).join('') || `<p>${tr("Мережеву адресу не знайдено. Підключіть пристрій до локальної мережі.")}</p>`}${tr("Код доступу:")} <details><summary>${tr("Показати код оператора")}</summary><code class="code-url">${escape(meta.operatorCode)}</code></details></div><div class="section-label">${tr("3 / ВІДЕОКОНФЕРЕНЦІЇ")}</div><div class="note-box">${tr("В OBS натисніть")} <strong>Start Virtual Camera</strong>${tr(". У застосунку для відеозустрічей виберіть")} <strong>OBS Virtual Camera</strong>${tr(". Звук налаштуйте окремо.")}</div><details><summary>${tr("Якщо панель недоступна через мережу")}</summary><p>${tr("Сервер запускається на комп’ютері з OBS. Windows Firewall має дозволяти Node.js у приватній мережі. Пристрої мають бути в одній мережі без ізоляції клієнтів.")}</p><p>${tr("Не передавайте аудиторії код оператора або адресу оверлею. Для голосування існує окреме посилання з обмеженим доступом.")}</p></details>`; }
function dynamic() {
  $('#app').dataset.revision=state.revision;
  const q=state.live.question, showDone=$('#show-done').checked;
  $('#queue-count').textContent=state.queue.filter(q=>!q.done).length;
  $('#question-queue').innerHTML=state.queue.filter(q=>showDone||!q.done).map(q=>`<article class="queue-item ${state.live.question?.id===q.id?'on-air':''} ${q.done?'done':''}"><div class="avatar">${escape(q.name.slice(0,1))}</div><div class="question-body"><strong>${escape(q.name)}</strong><p>${escape(q.text)}</p><div class="question-meta"><span>${escape(q.tag)}</span>${state.live.question?.id===q.id?`<span style="color:var(--accent)">${tr("● НА ОВЕРЛЕЇ")}</span>`:''}</div><div class="queue-buttons">${command('question.take',tr("В ефір"),{id:q.id},'small-primary')}<button data-proof-q="${q.id}">${tr("Перегляд")}</button><button data-edit-question="${q.id}">${tr("Редагувати")}</button>${command('question.done',q.done?tr("Повернути"):tr("✓ Опрацьовано"),{id:q.id,done:!q.done})}${command('question.delete',tr("Видалити"),{id:q.id})}</div></div></article>`).join('') || empty(tr("Дайте аудиторії слово"),tr("Додайте запитання з чату. Покажіть його, коли будете готові відповісти."),'≋');
  summary();
  if(activeTab==='polls')rehearse();
  panelDynamic();
}
function panelDynamic() {
  studio.refresh();
  renderTickers();
  if($('#speakers-list')) $('#speakers-list').innerHTML=state.speakers.map(s=>`<div class="saved-row"><div><strong>${escape(s.name)}</strong><p>${escape(s.role)}</p></div><button data-speaker="${s.id}">${tr("Обрати")}</button>${command('speaker.delete','×',{id:s.id})}</div>`).join('') || `<p class="hint">${tr("Збережіть ведучих для швидкого показу титрів.")}</p>`;
  if($('#scenes-list')) $('#scenes-list').innerHTML=state.scenes.map(s=>`<div class="saved-row"><div><strong>${escape(s.name)}</strong></div><button data-scene="${s.id}">${tr("Перегляд")}</button>${command('scene.take',tr("В ефір"),{id:s.id},'small-primary')}${command('scene.delete','×',{id:s.id})}</div>`).join('') || empty(tr("Поки немає сцен"),tr("Покажіть потрібні елементи й збережіть композицію."),'▱');
  if($('#history-list')) $('#history-list').innerHTML=state.history.slice(0,8).map(h=>`<div class="saved-row"><div><p>${escape(actionLabel(h.action))}</p></div><span class="subtle">${new Date(h.at).toLocaleTimeString(language==='en'?'en-GB':'uk-UA')}</span></div>`).join('');
  if($('#poll-current')) {
    const p=state.polls.find(p=>p.id===state.activePollId),total=p?.options.reduce((n,o)=>n+o.votes,0)||0;
    $('#poll-current').innerHTML=p?`<div class="section-label">${p.status==='open'?tr("● ПРИЙМАЄМО ВІДПОВІДІ"):p.status==='closed'?tr("ГОЛОСУВАННЯ ЗАКРИТЕ"):tr("ГОТОВЕ ДО ЗАПУСКУ")}</div><h3>${escape(p.question)}</h3>${p.options.map(o=>`<div class="result-row"><div class="result-label"><span>${escape(o.label)}</span><strong>${o.votes}</strong></div><div class="result-track"><div class="result-fill" style="width:${total?o.votes/total*100:0}%"></div></div><div class="buttons">${command('poll.adjust','−',{optionId:o.id,delta:-1})}${command('poll.adjust','＋',{optionId:o.id,delta:1})}</div></div>`).join('')}<p class="hint">${tr("Відповідей:")} ${total}${tr(". Результати")} ${p.reveal?tr("відкриті"):tr("приховані")} ${tr("для аудиторії.")}</p><div class="buttons">${command(p.status==='open'?'poll.close':'poll.open',p.status==='open'?tr("Завершити збір"):tr("Відкрити збір"),{},'primary')}${state.live.pollVisible?'':command('poll.visible',tr("В ефір · картка"),{visible:true},'primary')}</div><div class="buttons">${command('poll.reveal',p.reveal?tr("Приховати результати"):tr("Відкрити результати"),{reveal:!p.reveal})}<button id="copy-audience">${tr("Посилання учасника")}</button></div>`:empty(tr("Створіть перше голосування"),tr("Підготуйте запитання й 2–6 варіантів відповіді."),'▥');
    $('#poll-list').innerHTML=state.polls.map(p=>`<div class="saved-row"><div><strong>${escape(p.question)}</strong><p>${p.options.length} ${tr("варіанти ·")} ${p.options.reduce((n,o)=>n+o.votes,0)} ${tr("відповідей")}</p></div>${command('poll.select',tr("Обрати"),{id:p.id})}</div>`).join('');
  }
}
function actionLabel(type) { return ({'clip.take':en?'Clip':'Ролик','image.take':tr('Зображення закріплено'),'image.hide':tr('Зображення знято'),'ticker.take':tr('Рядок показано'),'ticker.hide':tr('Рядок знято'),'ticker.delete':tr('Шаблон видалено'),'timer.visible':tr('Таймер знято'),'question.take':tr("Запитання показано"),'question.save':tr("Запитання збережено"),'question.hide':tr("Запитання приховано"),'question.done':tr("Статус запитання змінено"),'title.take':tr("Титр показано"),'title.hide':tr("Титр приховано"),'live.clear':tr("Усю графіку приховано"),'scene.take':tr("Сцену застосовано"),'brand.set':tr("Оформлення змінено"),'effect.fire':tr("Ефект запущено"),'poll.adjust':tr("Голоси змінено вручну")})[type] || ({question:tr("Запитання"),title:tr("Титр"),timer:tr("Таймер"),speaker:tr("Ведучі"),logo:tr("Зображення"),ticker:tr("Рядок"),slate:tr("Заставка"),poll:tr("Голосування"),scene:tr("Сцена")})[type.split('.')[0]] || type; }
function values(form) { return Object.fromEntries(new FormData(form)); }
function onForm(id,handler) { const form=$(`#${id}`); if(form) form.onsubmit=async e=>{e.preventDefault();const b=takeButton(form);if(b)b.disabled=true;try{await handler(values(form),form);}catch(err){toast(tr(err.message),true);}finally{if(b)b.disabled=false;}}; }
function bindForms() {
  onForm('clip-form',d=>act('clip.take',library.clip(library.current(),d.sound)));
  onForm('question-form',async(d,f)=>{ if(!d.id)delete d.id;if(!d.name.trim())d.name=tr("Учасник");await act('question.save',d); f.reset(); rehearse(state.queue[0]); f.elements.id.value='';$('#char-count').textContent='0';f.querySelector('button[type=submit]').innerHTML=`${tr("Додати в чергу")} <span>＋</span>`;toast(tr("Запитання збережено в черзі")); });
  const q=$('#question-form textarea');if(q) q.oninput=()=>$('#char-count').textContent=q.value.length;
  onForm('title-form',async d=>{await act('title.take',d);toast(tr("Титр показано"));});
  if($('#save-speaker')) $('#save-speaker').onclick=()=>safe(async()=>{const f=$('#title-form');if(!f.reportValidity())return;await act('speaker.save',values(f));toast(tr("Ведучого збережено"));});
  onForm('timer-form',async d=>act('timer.take',{seconds:secondsOf(d),autoHide:!!d.autoHide,label:d.label.trim()||tr('Час на відповідь')}));
  onForm('output-form',async d=>{await act('output.set',d);toast(meta.desktop?(en?"Graphics canvas updated":"Формат графіки застосовано"):tr("Формат застосовано. Узгодьте розмір джерела в OBS."));});
  onForm('effect-form',async d=>{await act('effect.fire',effectData(d));toast(tr("Ефект запущено"));});
  onForm('brand-form',async(d,f)=>{await act('brand.set',{...d,pace:Number(d.pace),scale:Number(d.scale),margin:Number(d.margin),reducedMotion:f.elements.reducedMotion.checked});toast(tr("Оформлення застосовано"));});
  if($('#brand-form')){
    for(const key of ['theme','motion','design','anchor','typeface'])if(state.brand[key])$('#brand-form').elements[key].value=state.brand[key];
  }
  bindImages();
  if($('#save-ticker'))$('#save-ticker').onclick=()=>safe(async()=>{
    const d=values($('#ticker-form'));
    await act('ticker.save',{name:d.preset,text:d.text,speed:Number(d.speed)});
    toast(tr('Шаблон збережено'));
  });
  if($('#asset-upload')) $('#asset-upload').onchange=e=>safe(async()=>{
    const target=e.target.form,file=e.target.files[0];if(!file)return;
    const asset=await library.upload(file);
    if(target.isConnected){target.elements.asset.value=asset;rehearse()}
    toast(tr("Зображення готове до перегляду"));
  });
  onForm('ticker-form',async d=>{await act('ticker.set',{text:d.text,speed:Number(d.speed),visible:true});toast(tr("Рядок показано"));});
  onForm('poll-form',async(d,f)=>{await act('poll.create',{question:d.question,options:d.options.split('\n').map(s=>s.trim()).filter(Boolean)});f.reset();f.closest('details').open=false;toast(tr("Голосування створено без показу в ефірі"));});
  onForm('scene-form',async(d,f)=>{await act('scene.save',d);f.reset();toast(tr("Композицію збережено"));});
  onForm('slate-form',async(d,f)=>{const data=slateData(f);await act('slate.set',data);if(data.background==='youtube'&&f.isConnected)rehearse();toast(tr("Заставка на виході"));});
  onForm('obs-form',async(d,f)=>{
    const output=$('#obs-state');
    output.textContent=tr("Підключення до OBS…");
    try{
      await f.pendingChanges?.();
      if(!f.isConnected)return;
      const result=await request('/api/obs/connect',{
        port:Number(d.port),password:d.password,rememberPassword:!!d.rememberPassword,reconnect:!!d.reconnect
      });
      f.elements.password.value='';
      meta.obs=result;
      meta.passwordSaved=result.passwordSaved;
      output.textContent=tr("OBS підключено");
      if($('#obs-source'))await loadObs();
      toast(tr("OBS підключено"));
    }catch(error){
      output.textContent=error.message;
      throw error;
    }
  });
  if($('#load-obs')) $('#load-obs').onclick=()=>safe(loadObs);
  if($('#disconnect-obs')) $('#disconnect-obs').onclick=()=>safe(async()=>{const output=$('#obs-state');await request('/api/obs/disconnect',{});output.textContent=tr("OBS відключено");meta.obs.connected=false;$('#obs-filters')?.replaceChildren();});
  if($('#obs-source')) $('#obs-source').onchange=()=>safe(loadFilters);
}
async function loadObs(){const data=await request('/api/obs/inputs');$('#obs-source').innerHTML=`<option value="">${tr("Оберіть джерело")}</option>`+data.inputs.map(i=>`<option value="${escape(i.inputName)}">${escape(i.inputName)}</option>`).join('');}
async function loadFilters(){const source=$('#obs-source').value;if(!source){$('#obs-filters').replaceChildren();return;}const data=await request(`/api/obs/filters?source=${encodeURIComponent(source)}`);$('#obs-filters').innerHTML=data.filters.map(f=>`<div class="filter-row"><div class="filter-top"><label>${escape(f.filterName)}</label><input type="checkbox" data-filter="${escape(f.filterName)}" ${f.filterEnabled?'checked':''} aria-label="${tr("Увімкнути")} ${escape(f.filterName)}"></div><div class="filter-kind">${escape(f.filterKind)}</div>${f.filterKind==='clut_filter'?`<label>${tr("Інтенсивність LUT")}<input type="range" min="0" max="100" value="${Math.round((f.filterSettings.clut_amount??1)*100)}" data-lut="${escape(f.filterName)}"></label>`:''}</div>`).join('') || `<p class="hint">${tr("Фільтрів немає. Додайте Apply LUT у самому OBS.")}</p>`;}
function askText(title,value='',maxLength=160,readOnly=false){
  return new Promise(resolve=>{
    const dialog=document.createElement('dialog');
    dialog.className='text-dialog';
    const form=document.createElement('form');
    form.method='dialog';
    const label=document.createElement('label');
    label.textContent=title;
    const field=document.createElement('input');
    field.id='name-input';field.value=value;field.maxLength=maxLength;
    field.readOnly=readOnly;field.required=!readOnly;field.autocomplete='off';
    label.append(field);
    const cancel=document.createElement('button');
    cancel.type='button';cancel.textContent=readOnly?(en?'Close':'Закрити'):(en?'Cancel':'Скасувати');
    cancel.onclick=()=>dialog.close();
    const save=document.createElement('button');
    save.className='primary';save.value='save';save.textContent=en?'Save':'Зберегти';
    save.hidden=readOnly;
    field.oninput=()=>save.disabled=!field.value.trim();
    field.oninput();
    form.append(label,cancel,save);dialog.append(form);document.body.append(dialog);
    dialog.onclose=()=>{
      dialog.remove();
      resolve(dialog.returnValue==='save'?field.value.trim():null);
    };
    dialog.showModal();field.focus();field.select();
  });
}
async function copy(value){try{if(navigator.clipboard&&isSecureContext)await navigator.clipboard.writeText(value);else{const el=document.createElement('textarea');el.value=value;el.style.cssText='position:fixed;opacity:0';document.body.append(el);el.select();if(!document.execCommand('copy'))throw new Error();el.remove();}toast(tr("Скопійовано"));}catch{await askText(tr("Скопіюйте адресу:"),value,value.length,true);}}
async function safe(fn){try{await fn();}catch(error){toast(tr(error.message),true);}}
document.addEventListener('click',e=>{
  const tab=e.target.closest('[data-tab]')?.dataset.tab;if(tab){nav(tab);return;}
  if(e.target.dataset.ticker){
    const t=state.tickers.find(t=>t.id===e.target.dataset.ticker);
    if(t){const f=$('#ticker-form').elements;f.text.value=t.text;f.preset.value=t.name;f.speed.value=t.speed;rehearse();showRehearsal();}
    return;
  }
  if(e.target.dataset.image){
    const item=state.live.images.find(i=>i.id===e.target.dataset.image);
    if(item){nav('logo');editImage(item);rehearse();showRehearsal();}
    return;
  }
  const button=e.target.closest('[data-command]');if(button){safe(async()=>{await act(button.dataset.command,JSON.parse(button.dataset.payload));toast(actionLabel(button.dataset.command));});return;}
  const edit=e.target.closest('[data-edit-question]');if(edit){const q=state.queue.find(q=>q.id===edit.dataset.editQuestion);nav('question');const f=$('#question-form');for(const key of ['id','name','text','tag'])f.elements[key].value=q[key];$('#char-count').textContent=q.text.length;f.querySelector('button[type=submit]').innerHTML=tr("Зберегти зміни");f.elements.text.focus();rehearse();return;}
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
  if(e.target.dataset.filter)safe(async()=>{await request('/api/obs/filter',{sourceName:$('#obs-source').value,filterName:e.target.dataset.filter,enabled:e.target.checked});toast(tr("Фільтр OBS оновлено"));});
  if(e.target.dataset.lut)safe(async()=>{await request('/api/obs/filter',{sourceName:$('#obs-source').value,filterName:e.target.dataset.lut,amount:Number(e.target.value)/100});toast(tr("Інтенсивність LUT змінено"));});
});
$('#clear-live').onclick=()=>safe(async()=>{await act('live.clear');toast(tr("Усю графіку приховано"));});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('dialog[open]')&&!document.fullscreenElement&&!e.target.closest('input,textarea,select')&&state&&!$('#app').hidden){e.preventDefault();$('#clear-live').click();}});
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
    $('#proof-status').textContent=tr("Відео не завантажилось. Перевірте адресу й формат файлу.");
});
$('#reset-image').onclick=()=>{setBox(presetBox(),'top-right');rehearse();};
$('#replay').onclick=()=>rehearse(lastSample);
$('#theme-toggle').onclick=()=>{document.body.classList.toggle('light');localStorage.setItem('space-theme',document.body.classList.contains('light')?'light':'dark');};
if(localStorage.getItem('space-theme')==='light')document.body.classList.add('light');
$('#open-overlay').onclick=()=>window.open(meta.overlayUrl,'_blank','noopener');
$('#logout').onclick=()=>safe(async()=>{studio.shutdown();await request('/api/logout',{});events?.close();$('#app').hidden=true;$('#login').hidden=false;});
function connection(ok){connected=ok;$('#connection-dot').className=`dot ${ok?'green':''}`;$('#connection-text').textContent=ok&&meta?.embedded?(en?'Local studio':'Локальна студія'):ok?tr("Сервер підключено"):tr("Відновлення зв’язку…");$('#preview-status').textContent=ok&&meta?.desktop?'LazyCue Studio 3 Alpha · Program':ok?tr("Синхронізовано із сервером"):tr("Зв’язок втрачено");$('#app').classList.toggle('disconnected',!ok);}
async function boot(){const data=await request('/api/state');state=data.state;meta=data.meta;
if(meta.desktop){
  if(meta.embedded){
    document.body.classList.add('embedded');
    if(activeTab==='monitor')activeTab='output';
    delete tabs.monitor;
    delete tabs.connect;
    Object.assign(paths,{stats:'M3 3v18h18 M6 15l4-6 4 4 6-9',audio:'M3 10h4l5-5v14l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',record:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18 M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6',pip:'M2 4h20v16H2z M11 11h8v6h-8z'});
    const item=(uk,eng)=>[en?eng:uk,en?eng:uk,''];
    Object.assign(tabs,{output:item('Відео','Video'),audio:item('Аудіо','Audio'),record:item('Запис і трансляція','Record & stream'),pip:item('Кадр у кадрі','Picture in picture'),connect:item('Підключення','Connections'),stats:item('Статистика','Statistics')});
  }else tabs.monitor[1]='LazyCue Studio 3 Alpha';
  tabs.connect[2]=en?'Equipment and LAN':'Обладнання та мережа';
  if(activeTab==='obs')activeTab='connect';
  delete tabs.obs;
  tabs.output[2]=en?'Graphics layout inside the 16:9 camera frame.':'Макет графіки всередині кадру камери 16:9.';
  $('#about').textContent='LazyCue Studio · 3.0.0-alpha.4';
}
library.update(meta.library||[]);
for(const field of ['overlayUrl','audienceUrl']){
  const url=new URL(meta[field]);url.searchParams.set('lang',language);meta[field]=url.href;
}
offset=data.now-Date.now();$('#login').hidden=true;$('#app').hidden=false;if(remote){$('.monitors').hidden=true}else if(recovery){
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
  if(!meta.embedded)$('#preview').src=meta.overlayUrl+flags;
}
studio.syncProject();nav(activeTab);dynamic();fitPreview();events?.close();events=new EventSource('/api/events');events.addEventListener('signal',studio.onSignal);events.addEventListener('library',()=>safe(library.refresh));events.addEventListener('state',e=>{const d=JSON.parse(e.data);connection(true);receive(d);});events.addEventListener('clock',e=>{offset=Number(e.data)-Date.now();});events.onopen=()=>connection(true);events.onerror=()=>connection(false);}
$('#login-form').onsubmit=async e=>{e.preventDefault();try{await request('/api/auth',{token:values(e.target).token});await boot();}catch(error){$('#login-error').textContent=error.message;}};
const studio=createStudio({askText,upload:f=>library.upload(f),$,esc:escape,act,request,safe,toast,nav,read:()=>({state,meta}),redraw:()=>rehearse(lastSample),english:en,fit:fitPreview});
const library=createLibrary({askText,$,en,esc:escape,request,read:()=>meta,nav,safe,toast,studio,proof:()=>rehearse()});
studio.pin(layers=>{
 const f=$('#editor form'),d=f?values(f):{};
 if(f&&!f.reportValidity())throw Error(en?'Check the form':'Перевірте поля');
 if(activeTab==='canvas'&&!layers.length)throw Error(en?'Empty layout':'Порожній макет');
 const [type,data]=({
  clip:()=>['clip.take',library.clip(library.current(),d.sound)],
  canvas:()=>['design.take',{layers:structuredClone(layers)}],
  timer:()=>['timer.take',{label:d.label,seconds:secondsOf(d),autoHide:!!d.autoHide}],
  ticker:()=>['ticker.set',{text:d.text,speed:+d.speed,visible:true}],
  speakers:()=>['title.take',d],
  logo:()=>['image.take',{...imageData(d),id:''}],
  effects:()=>['effect.fire',effectData(d)],
  slate:()=>['slate.set',slateData(f)]
 })[activeTab]();
 return {type,data,label:((type==="clip.take"&&library.title(data.source))||data.name||data.title||data.label||data.text||tabs[activeTab][0]).slice(0,48)};
});
const initialToken=new URLSearchParams(location.hash.slice(1)).get('token');
if(initialToken){history.replaceState(null,'',location.pathname+location.search);try{await request('/api/auth',{token:initialToken});await boot();}catch(error){$('#login-error').textContent=error.message;}}
else{try{await boot();}catch{try{if((await request('/api/access?client=lazycue')).easy){await request('/api/auth',{local:true});await boot()}}catch{}}}
setInterval(()=>{$('#clock').textContent=new Date().toLocaleTimeString(language==='en'?'en-GB':'uk-UA');if(state&&$('#live-clock'))$('#live-clock').textContent=format(state.live.slate.endsAt?Math.max(0,state.live.slate.endsAt-Date.now()-offset):remaining());if(state&&$('#timer-big'))$('#timer-big').textContent=format(remaining());},200);


function monitor(frame,size){
  if(recovery||remote)return;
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
for(const box of document.querySelectorAll('.preview-wrap'))new ResizeObserver(fitPreview).observe(box);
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
    $('#final-options').hidden=!count;
    const building=count&&field.buildUp.checked;
    $('#build-fields').hidden=!building;
    field.buildSeconds.disabled=!building;
    field.buildStyle.disabled=!building;
    field.autoHide.disabled=field.buildUp.disabled=!count;
    field.title.disabled=full;
    field.subtitle.disabled=full;
    $('#slate-explain').textContent=full?tr("Відео без графіки й звуку. Для повернення до попередніх шарів натисніть «Зняти заставку»."):
      tr("Щоб повернути попередні шари, натисніть «Зняти заставку».")+(count?' '+(field.autoHide.checked?tr('На нулі заставка зникне автоматично.'):tr("На нулі заставка залишається на виході.")):'');
    const playingNext=count&&!!field.after.value;
    $('#after-sound').hidden=!playingNext;
    field.autoHide.closest('label').hidden=playingNext;
    if(playingNext)$('#slate-explain').textContent=en?'At zero the clip plays once, then the previous layers return.':'На нулі ролик відтвориться один раз, потім повернуться попередні шари.';
    field.url.placeholder=kind==='youtube'?'https://youtu.be/…':'https://example.org/video.mp4';
    $('#duration').hidden=!count;
    $('#duration').querySelectorAll('input').forEach(el=>el.disabled=!count);
    $('#photo').hidden=kind!=='image';
    $('#movie').hidden=!['youtube','video'].includes(kind);
    $('#shade').hidden=full||!['image','video'].includes(kind);
    $('#movie-note').textContent=kind==='youtube'?tr("У репетиції натисніть ▶ у відео. На виході запитуємо автозапуск без звуку. Якість автоматична. Для відліку оберіть смугу або текст поруч. Для цифр поверх відео потрібен прямий MP4 чи WebM."):tr("Повноекранний фон без звуку. Якість залежить від файлу. Перевірте доступність відео в OBS.");
    takeButton(form).textContent=count?tr("В ефір · запустити відлік"):tr("В ефір · показати заставку");
  }
  if($('#effect-note'))prepareEffect();
  if($('#dimensions')){
    const [w,h]=$('#output-form').elements.size.value.split('x');
    $('#dimensions').textContent=`${tr("В OBS відкрийте властивості Browser Source. Установіть Width")} `+w+` ${tr("і Height")} `+h+tr(". Панель змінює композицію, а розмір джерела та роздільну здатність трансляції задає OBS.");
  }
}
async function rehearse(sample){
  lastSample=sample;
  clearTimeout(previewDelay);
  const serial=++proofSerial;
  const frame=$('#proof-frame'),note=$('#proof-status');
  let brand=structuredClone(state.brand),output=state.output||'1920x1080',poll=null;
  let live={question:null,title:null,timer:{},logo:{},ticker:{},effect:{},slate:{}};
  let label=`${tr("Зразок ·")} `+tabs[activeTab][0];
  try{
    setupDraft();
    if(recovery||remote)return;
    const form=$('#editor form'),d=form?values(form):{};
    if(activeTab==='clip'){
      const clip=library.clip(library.current(),false);
      live.slate={...clip,clip:true,visible:true,background:'video',layout:'full',loop:false,takeId:serial};
      label=library.title(clip.source);
    }else if(activeTab==='canvas')label=en?'Draft · saved locally':'Чернетка · збережено локально';
    else if(activeTab==='slate'){
      live.slate=slateData(form);
      live.slate.endsAt=Date.now()+live.slate.seconds*1000;
      label=backgrounds[d.background]+' · '+(live.slate.layout==='full'?tr("на весь екран"):d.countdown?format(live.slate.seconds*1000):tr("без відліку"));
    }else if(activeTab==='timer'){
      const ms=secondsOf(d)*1000;
      live.timer={visible:true,status:'running',durationMs:ms,endsAt:Date.now()+ms,autoHide:!!d.autoHide,label:d.label};
    }else if(activeTab==='effects'){
      live.effect={id:String(serial),at:Date.now(),...effectData(values(form))};
      label=effects[d.kind][0]+' · '+effectDuration(live.effect)/1000+` ${tr("с")}`;
    }else if(activeTab==='logo'){
      live.images=(state.live.images||[]).filter(i=>i.id!==d.id).map(i=>({...i}));
      if(d.asset&&form.checkValidity())live.images.push({...imageData(d),id:'draft'});
      else label=tr('Оберіть зображення для перегляду');
    }else if(activeTab==='ticker')live.ticker={...d,visible:true,text:d.text||tr("Ваш інформаційний рядок")};
    else if(activeTab==='speakers')live.title={name:d.name||tr("Ім’я ведучого"),role:d.role};
    else if(activeTab==='question')live.question=sample||{name:d.name||tr("Учасник"),text:d.text||tr("Введіть текст або оберіть запитання з черги"),tag:d.tag};
    else if(activeTab==='polls'){
      const current=state.polls.find(p=>p.id===state.activePollId);
      poll=d.question?{question:d.question,options:d.options.split('\n').filter(Boolean).map(label=>({label,votes:0}))}:current;
      if(!poll)throw Error(tr("Введіть запитання голосування"));
    }else if(activeTab==='scenes'&&sample){
      live=structuredClone(sample.live);brand=sample.brand;label=sample.name;
    }else{
      if(activeTab==='output')output=d.size;
      if(activeTab==='graphics'){
        brand={...brand,...d,scale:Number(d.scale),pace:Number(d.pace),margin:Number(d.margin),reducedMotion:!!d.reducedMotion};
        if(!form.checkValidity())throw Error(tr("Перевірте параметри оформлення"));
      }
      if(d.sample==='slate')live.slate={visible:true,title:tr("Невдовзі починаємо"),subtitle:tr("Дякуємо, що ви з нами"),countdown:true,seconds:300,endsAt:Date.now()+300000,background:'waves'};
      else if(d.sample==='poll')poll={question:tr("Який формат обираєте?"),options:[{label:tr("Інтерв’ю"),votes:36},{label:tr("Майстер-клас"),votes:64}],reveal:true};
      else if(['graphics','output'].includes(activeTab)){
        live.question={name:tr("Марія"),text:tr("Як створити власний стиль трансляції?"),tag:tr("Запитання")};
        live.title={name:tr("Андрій Коваль"),role:tr("Ведучий")};
      }else label=activeTab==='scenes'?tr("Оберіть сцену для перегляду"):tr("Налаштування · без графіки");
    }
    if(meta.demo){
      for(const l of live.design||[])if(l.asset)l.asset=await request('/api/proof-image',{asset:l.asset});
      for(const image of live.images||[])image.asset=await request('/api/proof-image',{asset:image.asset});
      if(live.logo.asset)live.logo.asset=await request('/api/proof-image',{asset:live.logo.asset});
      if(live.slate.after)live.slate.after.source=await request('/api/proof-image',{asset:live.slate.after.source});
      if(live.slate.background==='image'||live.slate.clip)live.slate.source=await request('/api/proof-image',{asset:live.slate.source});
    }
  }catch(error){label=error.message;live={timer:{},logo:{},ticker:{},effect:{},slate:{}}}
  if(serial!==proofSerial)return;
  monitor(frame,output);
  note.textContent=label;
  const pos=studio.placement();
  if(pos)brand.placements={...brand.placements,[pos.id]:pos};
  frame.contentWindow.postMessage({brand,live,output,poll},location.origin);
}
function showRehearsal(){
  $('.rehearsal').scrollIntoView({block:'nearest'});
}
function draftChanged(){
  if(['canvas','quick','monitor','projects','atem'].includes(activeTab))return;
  setupDraft();
  clearTimeout(previewDelay);
  previewDelay=setTimeout(()=>rehearse(),230);
}
setInterval(()=>{if(state&&expireLayers(state.live,Date.now()+offset))summary()},100);
function summary(){
  const {slate:s,question:q,title,timer,logo,ticker,pollVisible}=state.live;
  if(recovery)$('#recovery-status').textContent=s.visible?tr("Заставка активна. Натисніть «Зняти заставку» у списку шарів."):tr("Заставка вимкнена. Можна повернутися до перегляду.");
  const hidden=s.visible&&(['question','speakers','timer','ticker','polls'].includes(activeTab)||((s.background==='youtube'||s.layout==='full')&&['effects','logo'].includes(activeTab)));
  $('#output-note').classList.toggle('blocked',hidden);
  const images=state.live.images||[];
  const editId=$('#logo-form')?.elements.id.value;
  if(editId&&!images.some(i=>i.id===editId)){
    editImage();rehearse();
  }
  const layers=[
    state.live.design?.length&&[en?'Layout':'Макет','design.hide',{}],
    ...images.map((image,index)=>[tr('Зображення')+' '+(index+1),'image.hide',{id:image.id}]),
    q&&[`${tr("Запитання ·")} `+q.name,'question.hide',{}],
    title&&[`${tr("Титр ·")} `+title.name,'title.hide',{}],
    timer.visible&&[tr("Таймер"),'timer.visible',{visible:false}],
    logo.visible&&[tr("Логотип"),'logo.set',{...logo,visible:false}],
    ticker.visible&&[tr('Рухомий рядок'),'ticker.hide',{}],
    pollVisible&&[tr("Голосування"),'poll.visible',{visible:false}]
  ].filter(Boolean);
  const visible=s.visible?[[s.clip?(en?'Clip':'Ролик'):tr("Заставка"),'slate.hide',{}],...layers.filter(l=>['logo.set','image.hide'].includes(l[1])&&s.background!=='youtube'&&s.layout!=='full')]:layers;
  if($('#effect-form'))prepareEffect();
  const fx=state.live.effect;
  const until=fx.at+effectDuration(fx)-Date.now()-offset;
  const playing=!!effects[fx.kind]&&until>0 && !state.brand.reducedMotion && !matchMedia('(prefers-reduced-motion: reduce)').matches && !(s.visible&&(s.background==='youtube'||s.layout==='full'));
  clearTimeout(effectRefresh);
  if(playing){
    visible.push([`${tr("Ефект ·")} `+effects[fx.kind][0],'effect.fire',{kind:'none'}]);
    effectRefresh=setTimeout(summary,until+30);
  }
  const n=visible.length;
  $('#layer-count').textContent=n+' '+(n===1?tr("шар"):n>1&&n<5?tr("шари"):tr("шарів"));
  $('#live-label').textContent=meta.desktop?'PROGRAM':(meta.demo?`${tr("ДЕМО ·")} `:'')+(n?tr("НА ВИХОДІ"):tr("ВИХІД ПОРОЖНІЙ"));
  $('.program').classList.toggle('has-layers',n>0);
  $('#resolution').textContent=meta.desktop?(document.body.dataset.studioOutput||'1920 × 1080'):dims(state.output||'1920x1080');
  monitor($('#preview'),state.output||'1920x1080');
  $('#output-note').textContent=hidden?tr("Заставка перекриває цей елемент. Спочатку зніміть її з виходу."):meta.desktop?(en?'Program shows the composed image. Choose the microphone separately in Meet.':'Program показує готовий кадр. У Meet вибери мікрофон окремо.'):meta.demo?tr("Другий монітор показує демовихід. Ваші зміни видно тільки у цьому браузері."):tr("Вихід показує графіку для OBS. Статус трансляції перевіряйте у програмі, яка веде ефір.");
  const row=([name,type,data])=>`<div class="live-row">
    <span>${escape(name)} ${type==='slate.hide'&&(s.countdown||s.clip)?'<b id="live-clock"></b>':''}</span>
    ${type==='image.hide'?`<button class="edit-layer" data-image="${data.id}">${tr('Редагувати')}</button>`:''}
    ${command(type,type==='slate.hide'&&!s.clip?tr('Зняти заставку'):tr('Зняти'),data)}</div>`;
  const covered=layers.filter(l=>!visible.includes(l));
  $('#live-summary').innerHTML=(visible.map(row).join('')||`<div class="note-box">${tr("Оверлей прозорий. Підготуйте елемент і натисніть «В ефір».")}</div>`)
    +(covered.length?`<div class="section-label">${tr('За заставкою')}</div>`+covered.map(row).join(''):'');
  if($('#timer-controls'))$('#timer-controls').innerHTML=timer.visible?'<div class="buttons"><span id="timer-big"></span>'+command(timer.status==='running'?'timer.pause':'timer.start',timer.status==='running'?tr("Пауза"):tr("Продовжити"))+'</div>':'';
  if($('#live-clock'))$('#live-clock').textContent=format(s.endsAt?Math.max(0,s.endsAt-Date.now()-offset):remaining());
}
