import {demoRequest,DemoEvents} from './demo-transport.js';
const $ = s => document.querySelector(s);
const escape = value => String(value ?? '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[s]);
const paths = { question:'M5 5h14v10H9l-4 4V5zm4 4h6m-6 3h4', speakers:'M16 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m10-13a3 3 0 1 1-6 0 3 3 0 0 1 6 0m4 6a4 4 0 0 1 4 4v3', timer:'M12 8v5l3 2M9 2h6m3 3 2 2M21 13a9 9 0 1 1-18 0 9 9 0 0 1 18 0', graphics:'M3 4h18v16H3V4zm0 11 5-5 5 5 4-3 4 4M15 8h.01', polls:'M4 20V11h4v9m3 0V4h4v16m3 0v-6h4v6', scenes:'M3 4h18v12H3zM7 20h10m-5-4v4', effects:'m12 2 2.8 6.2L22 11l-7.2 2.8L12 21l-2.8-7.2L2 11l7.2-2.8L12 2z', obs:'M4 4h16v12H4zM8 20h8m-4-4v4m-4-9 3 3 5-6', connect:'M8 8 4 12l4 4m8-8 4 4-4 4m-3-11-2 22' };
const icon = id => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[id]}"></path></svg>`;
const tabs = {
  question: ['Студія', 'Нове запитання', 'Підготуйте текст перед виходом в ефір'],
  speakers: ['Ведучі та титри', 'Люди вашого ефіру', 'Ім’я та роль поверх студійного відео'],
  timer: ['Таймери', 'Час для взаємодії', 'Відлік працює у вашому браузері'],
  graphics: ['Графіка', 'Візуальний стиль', 'Логотип, рядок і оформлення оверлею'],
  polls: ['Голосування', 'Почуйте аудиторію', 'Варіанти відповідей та живі результати'],
  scenes: ['Сцени', 'Збережені композиції', 'Поверніть оформлення одним натисканням'],
  effects: ['Анімації та ефекти', 'Акцент на моменті', 'Короткі візуальні ефекти та заставка'],
  obs: ['OBS / LUT', 'Керування OBS', 'Фільтри обробляють відео всередині OBS'],
  connect: ['Підключення', 'Усе на своїх місцях', 'Адреси для OBS, оператора та аудиторії']
};
let state, meta, activeTab='question', events, offset=0, toastTimer, connected=false;
function toast(message, error=false) { $('#toast').textContent=message; $('#toast').className=`toast show${error?' error':''}`; clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),4000); }
async function request(url,data,method){return demoRequest(url,data,method);}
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
function fitPreview() { const wrap=$('#preview-wrap'); $('#preview').style.transform=`scale(${wrap.clientWidth/1920})`; }
new ResizeObserver(fitPreview).observe($('#preview-wrap'));
function nav(tab) {
  activeTab=tab;
  $('#nav').innerHTML=Object.entries(tabs).map(([id,[label]])=>`<button data-tab="${id}" class="${id===tab?'active':''}" title="${label}">${icon(id)}<span>${label}</span></button>`).join('');
  $('#breadcrumb').textContent=tabs[tab][0]; $('#page-title').textContent=tab==='question'?'Ваша студія':tabs[tab][0];
  $('#page-description').textContent=tab==='question'?'Влучне запитання. Вчасний титр. Живий ефір.':tabs[tab][2];
  $('#editor-title').textContent=tabs[tab][1]; $('#editor-subtitle').textContent=tabs[tab][2]; $('#editor-icon').innerHTML=icon(tab);
  const views={question:questionPanel,speakers:speakersPanel,timer:timerPanel,graphics:graphicsPanel,polls:pollsPanel,scenes:scenesPanel,effects:effectsPanel,obs:obsPanel,connect:connectPanel};
  $('#editor').innerHTML=views[tab](); bindForms(); panelDynamic();
}
function questionPanel() { return `<form id="question-form"><input type="hidden" name="id"><label>Ім’я учасника<input name="name" maxlength="80" placeholder="Наприклад, Олена" value=""></label><label>Текст запитання<textarea name="text" required maxlength="600" placeholder="Введіть пробне запитання…"></textarea></label><div class="char-count"><span id="char-count">0</span> / 600</div><label>Підпис картки<input name="tag" value="Запитання аудиторії" maxlength="60"></label><div class="form-note"><span class="dot"></span> Збереження додає текст у чергу, без показу</div><button class="primary full" type="submit">Додати в чергу <span>＋</span></button></form><div class="hint">Оператор вибирає запитання, перевіряє текст і натискає «Показати». Панель не імпортує чат автоматично.</div>`; }
function speakersPanel() { return `<form id="title-form"><label>Ім’я ведучого<input name="name" required maxlength="80" placeholder="Ім’я Прізвище"></label><label>Роль або посада<input name="role" maxlength="120" placeholder="Ведучий трансляції"></label><button class="primary full" type="submit">Показати титр <span>↗</span></button><div class="buttons"><button type="button" id="save-speaker">Зберегти ведучого</button>${command('title.hide','Приховати')}</div></form><div class="section-label">ВАШІ ВЕДУЧІ</div><div id="speakers-list"></div>`; }
function timerPanel() { return `<div class="timer-big" id="timer-big">${format(remaining())}</div><div class="chip-row">${[30,60,120,300,600].map(n=>`<button data-seconds="${n}">${n<60?`${n} с`:`${n/60} хв`}</button>`).join('')}</div><form id="timer-form"><label>Підпис таймера<input name="label" value="${escape(state.live.timer.label)}" maxlength="80"></label><div class="two"><label>Хвилини<input type="number" name="minutes" min="0" max="1440" value="${Math.floor(state.live.timer.durationMs/60000)}" required></label><label>Секунди<input type="number" name="seconds" min="0" max="59" value="${Math.floor(state.live.timer.durationMs/1000)%60}" required></label></div><button class="full" type="submit">Підготувати й показати таймер</button></form><div class="buttons">${command('timer.start','▶ Старт',{},'primary')}${command('timer.pause','Ⅱ Пауза')}${command('timer.reset','↺ Скинути')}</div><div class="buttons">${command('timer.visible','Показати',{visible:true})}${command('timer.visible','Приховати',{visible:false})}</div><p class="hint">На нулі таймер зупиняється без звуку. Для заставки увімкніть відлік у розділі «Анімації та ефекти».</p>`; }
function graphicsPanel() {
  const b=state.brand,l=state.live.logo,t=state.live.ticker;
  return `<form id="brand-form">
  <div class="proof"><div><strong>Репетиція · поза ефіром</strong><button type="button" id="replay">↻ Повторити</button></div>
  <iframe title="Репетиція графіки" id="proof-frame"></iframe>
  <select id="proof-kind" aria-label="Зразок графіки"><option value="cards">Запитання й титр</option><option value="slate">Заставка з відліком</option><option value="poll">Результати голосування</option></select></div>
  <label>Стиль графіки<select name="design"><option value="prism">Призма · градієнт</option><option value="signal">Сигнал · прямі лінії</option><option value="soft">Сфера · округлі форми</option></select></label>
  <div class="two"><label>Другий колір<input name="second" type="color" value="${b.second||'#68b9ff'}"></label>
  <label>Шрифт<select name="typeface"><option value="sans">Гротеск</option><option value="serif">Антиква</option><option value="mono">Моно</option></select></label></div>
  <label>Позиція запитань і титрів<select name="anchor"><option value="left">Ліворуч</option><option value="center">По центру</option><option value="right">Праворуч</option></select></label>
  <label>Фон заставки<select name="backdrop"><option value="waves">Шовкові хвилі</option><option value="orbit">Орбіти</option><option value="plain">Статичний градієнт</option></select></label>
  <label>Назва проєкту<input name="name" maxlength="100" value="${escape(b.name)}"></label><div class="two"><label>Акцентний колір<input type="color" name="accent" value="${b.accent}"></label><label>Тема оверлею<select name="theme"><option value="midnight">Темна</option><option value="light">Світла</option><option value="glass">Напівпрозора</option></select></label></div><label>Поява графіки<select name="motion"><option value="wipe">Розкриття по діагоналі</option><option value="lift">Підйом із глибини</option><option value="slide">Плавний рух</option><option value="fade">Розчинення</option><option value="pop">М’який масштаб</option><option value="none">Без анімації</option></select></label><div class="two"><label>Тривалість появи, мс<input name="pace" type="number" min="200" max="1400" value="${b.pace??640}"></label><label>Масштаб<input name="scale" type="number" min="0.7" max="1.3" step="0.05" value="${b.scale}"></label><label>Відступ, px<input name="margin" type="number" min="20" max="160" value="${b.margin}"></label></div><label><input name="reducedMotion" type="checkbox" ${b.reducedMotion?'checked':''}> Зменшити рух і вимкнути ефекти</label><button class="full" type="submit">Застосувати оформлення</button></form><div class="section-label">ЗАКРІПЛЕНЕ ЗОБРАЖЕННЯ / ЛОГОТИП</div><form id="logo-form"><label>Завантажити PNG, JPG, WebP або GIF<input type="file" id="asset-upload" accept="image/png,image/jpeg,image/webp,image/gif"></label><label>Бібліотека зображень<select name="asset"><option value="">Оберіть зображення</option>${meta.assetList.map(a=>`<option value="${escape(a)}">${escape(a.split('/').pop())}</option>`).join('')}</select></label><div class="two"><label>Кут<select name="position"><option value="top-right">Праворуч угорі</option><option value="top-left">Ліворуч угорі</option></select></label><label>Ширина, px<input type="number" name="width" min="50" max="600" value="${l.width}"></label></div><button class="primary full" type="submit">Закріпити на відео</button><div class="buttons">${command('logo.set','Приховати зображення',{...l,visible:false})}</div></form><div class="section-label">ІНФОРМАЦІЙНИЙ РЯДОК</div><form id="ticker-form"><label>Текст<textarea name="text" maxlength="800">${escape(t.text)}</textarea></label><label>Швидкість<input name="speed" type="range" min="20" max="200" value="${t.speed}"></label><button class="full" type="submit">Показати рядок</button><div class="buttons">${command('ticker.set','Приховати рядок',{...t,visible:false})}</div></form>`;
}
function pollsPanel() { return `<div class="note-box">Додайте пробні голоси кнопками <strong>＋ / −</strong> або відкрийте форму відповіді в новій вкладці. Це демонстрація: дані не передаються іншим пристроям чи віддаленій аудиторії.</div><div id="poll-current"></div><details><summary>Нове голосування</summary><form id="poll-form"><label>Запитання<input name="question" maxlength="180" required placeholder="Що розберемо наступним?"></label><label>Варіанти — кожен із нового рядка<textarea name="options" required placeholder="Практичний приклад&#10;Поширені помилки&#10;Відповіді на запитання"></textarea></label><button type="submit" class="primary full">Створити голосування</button></form></details><div class="section-label">ЗБЕРЕЖЕНІ ГОЛОСУВАННЯ</div><div id="poll-list"></div>`; }
function scenesPanel() { return `<div class="note-box">Сцена зберігає <strong>поточну композицію графіки</strong> та оформлення. Ці композиції змінюють лише оверлей. Таймер і голосування не запускаються з пресету.</div><form id="scene-form"><label>Назва композиції<input name="name" maxlength="80" required placeholder="Вступ / Ведучий / Запитання"></label><button class="primary full" type="submit">Зберегти поточну композицію</button></form><div id="scenes-list"></div><div class="section-label">ОСТАННІ КОМАНДИ</div><div id="history-list"></div>`; }
function effectsPanel() { const s=state.live.slate; return `<div class="effect-grid"><button data-command="effect.fire" data-payload='{"kind":"confetti"}'><span>✧</span>Конфеті</button><button data-command="effect.fire" data-payload='{"kind":"pulse"}'><span>▣</span>М’яка рамка</button><button data-command="effect.fire" data-payload='{"kind":"sweep"}'><span>╱</span>Світловий прохід</button><button data-command="effect.fire" data-payload='{"kind":"none"}'><span>○</span>Прибрати ефект</button></div><p class="hint">Ефекти короткі, без стробоскопа. Режим зменшеного руху вимикає їх. Це графіка поверх відео, а не обробка камер.</p><div class="section-label">ПОВНОЕКРАННА ЗАСТАВКА</div><form id="slate-form"><label>Заголовок<input name="title" required maxlength="120" value="${escape(s.title)}"></label><label>Підзаголовок<textarea name="subtitle" maxlength="180">${escape(s.subtitle)}</textarea></label><label><input type="checkbox" name="countdown" ${s.countdown?'checked':''}> Показати відлік із розділу «Таймери»</label><button class="primary full" type="submit">Показати заставку</button><div class="buttons">${command('slate.set','Приховати заставку',{...s,visible:false})}</div></form><p class="hint">Заставка перекриває відео та тимчасово приховує запитання, титри, голосування й рядок. Звук вона не вимикає.</p>`; }
function obsPanel(){return '<div class="note-box"><strong>OBS / LUT — локальна інтеграція.</strong><p>На GitHub Pages можна перевірити графіку та інтерфейс. Реальне керування фільтрами потребує запущеного Node.js-сервера на комп’ютері з OBS.</p></div><a class="demo-download" href="https://github.com/deafinicio/Obs-weboverlay#readme" target="_blank" rel="noopener">Інструкція локального запуску ↗</a>';}
function connectPanel(){return '<div class="note-box"><strong>Демо працює в цьому браузері.</strong><p>Панель та відкритий поруч оверлей обмінюються даними між вкладками. На іншому пристрої або в іншому браузері буде окремий набір даних.</p><p>Відкрийте оверлей кнопкою під попереднім переглядом. Для пробного голосування відкрийте форму відповіді в розділі «Голосування».</p><p>Для робочого Browser Source, керування через LAN і підключення до OBS завантажте локальну версію.</p></div><a class="demo-download" href="https://github.com/deafinicio/Obs-weboverlay/archive/refs/heads/main.zip">Завантажити повну версію ↗</a>';}
function dynamic() {
  $('#app').dataset.revision=state.revision;
  const q=state.live.question, showDone=$('#show-done').checked;
  $('#queue-count').textContent=state.queue.filter(q=>!q.done).length;
  $('#question-queue').innerHTML=state.queue.filter(q=>showDone||!q.done).map(q=>`<article class="queue-item ${state.live.question?.id===q.id?'on-air':''} ${q.done?'done':''}"><div class="avatar">${escape(q.name.slice(0,1))}</div><div class="question-body"><strong>${escape(q.name)}</strong><p>${escape(q.text)}</p><div class="question-meta"><span>${escape(q.tag)}</span>${state.live.question?.id===q.id?'<span style="color:var(--accent)">● НА ОВЕРЛЕЇ</span>':''}</div><div class="queue-buttons">${command('question.take','↗ Показати',{id:q.id},'small-primary')}<button data-edit-question="${q.id}">Редагувати</button>${command('question.done',q.done?'Повернути':'✓ Опрацьовано',{id:q.id,done:!q.done})}${command('question.delete','Видалити',{id:q.id})}</div></div></article>`).join('') || empty('Дайте аудиторії слово','Додайте запитання з чату. Покажіть його, коли будете готові відповісти.','≋');
  const live=state.live;
  const items=[q&&['Запитання · '+q.name,'question.hide',{}],live.title&&['Титр · '+live.title.name,'title.hide',{}],live.timer.visible&&['Таймер','timer.visible',{visible:false}],live.logo.visible&&['Закріплена графіка','logo.set',{...live.logo,visible:false}],live.ticker.visible&&['Інформаційний рядок','ticker.set',{...live.ticker,visible:false}],live.pollVisible&&['Голосування','poll.visible',{visible:false}],live.slate.visible&&['Заставка','slate.set',{...live.slate,visible:false}]].filter(Boolean);
  $('#layer-count').textContent=`${items.length} ${items.length===1?'шар':items.length>=2&&items.length<=4?'шари':'шарів'}`;
  $('#live-dot').style.background=items.length?'var(--accent)':'var(--muted)';
  $('#live-summary').innerHTML=items.map(([label,type,data])=>`<div class="live-row"><i class="dot"></i><span>${escape(label)}</span>${command(type,'×',data)}</div>`).join('') || '<div class="hint" style="padding:0 18px">Графіку приховано. Оберіть елемент для показу.</div>';
  $('.preview-placeholder').style.opacity=items.length?'0':'1';
  panelDynamic();
}
function panelDynamic() {
  if($('#speakers-list')) $('#speakers-list').innerHTML=state.speakers.map(s=>`<div class="saved-row"><div><strong>${escape(s.name)}</strong><p>${escape(s.role)}</p></div>${command('title.take','Показати',s,'small-primary')}${command('speaker.delete','×',{id:s.id})}</div>`).join('') || '<p class="hint">Збережіть ведучих для швидкого показу титрів.</p>';
  if($('#scenes-list')) $('#scenes-list').innerHTML=state.scenes.map(s=>`<div class="saved-row"><div><strong>${escape(s.name)}</strong></div>${command('scene.take','В ефір',{id:s.id},'small-primary')}${command('scene.delete','×',{id:s.id})}</div>`).join('') || empty('Поки немає сцен','Покажіть потрібні елементи й збережіть композицію.','▱');
  if($('#history-list')) $('#history-list').innerHTML=state.history.slice(0,8).map(h=>`<div class="saved-row"><div><p>${escape(actionLabel(h.action))}</p></div><span class="subtle">${new Date(h.at).toLocaleTimeString('uk-UA')}</span></div>`).join('');
  if($('#poll-current')) {
    const p=state.polls.find(p=>p.id===state.activePollId),total=p?.options.reduce((n,o)=>n+o.votes,0)||0;
    $('#poll-current').innerHTML=p?`<div class="section-label">${p.status==='open'?'● ПРИЙМАЄМО ВІДПОВІДІ':p.status==='closed'?'ГОЛОСУВАННЯ ЗАКРИТЕ':'ГОТОВЕ ДО ЗАПУСКУ'}</div><h3>${escape(p.question)}</h3>${p.options.map(o=>`<div class="result-row"><div class="result-label"><span>${escape(o.label)}</span><strong>${o.votes}</strong></div><div class="result-track"><div class="result-fill" style="width:${total?o.votes/total*100:0}%"></div></div><div class="buttons">${command('poll.adjust','−',{optionId:o.id,delta:-1})}${command('poll.adjust','＋',{optionId:o.id,delta:1})}</div></div>`).join('')}<p class="hint">Відповідей: ${total}. Результати ${p.reveal?'відкриті':'приховані'} для аудиторії.</p><div class="buttons">${command(p.status==='open'?'poll.close':'poll.open',p.status==='open'?'Завершити збір':'Відкрити збір',{},'primary')}${command('poll.visible',state.live.pollVisible?'Приховати картку':'Показати картку',{visible:!state.live.pollVisible})}</div><div class="buttons">${command('poll.reveal',p.reveal?'Приховати результати':'Відкрити результати',{reveal:!p.reveal})}<button id="copy-audience">Відкрити форму відповіді</button></div>`:empty('Створіть перше голосування','Підготуйте запитання й 2–6 варіантів відповіді.','▥');
    $('#poll-list').innerHTML=state.polls.map(p=>`<div class="saved-row"><div><strong>${escape(p.question)}</strong><p>${p.options.length} варіанти · ${p.options.reduce((n,o)=>n+o.votes,0)} відповідей</p></div>${command('poll.select','Обрати',{id:p.id})}</div>`).join('');
  }
}
function actionLabel(type) { return ({'question.take':'Запитання показано','question.save':'Запитання збережено','question.hide':'Запитання приховано','question.done':'Статус запитання змінено','title.take':'Титр показано','title.hide':'Титр приховано','live.clear':'Усю графіку приховано','scene.take':'Сцену застосовано','brand.set':'Оформлення змінено','effect.fire':'Ефект запущено','poll.adjust':'Голоси змінено вручну'})[type] || ({question:'Запитання',title:'Титр',timer:'Таймер',speaker:'Ведучі',logo:'Зображення',ticker:'Рядок',slate:'Заставка',poll:'Голосування',scene:'Сцена'})[type.split('.')[0]] || type; }
function values(form) { return Object.fromEntries(new FormData(form)); }
function onForm(id,handler) { const form=$(`#${id}`); if(form) form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('button[type=submit]');if(b)b.disabled=true;try{await handler(values(form),form);}catch(err){toast(err.message,true);}finally{if(b)b.disabled=false;}}; }
function bindForms() {
  onForm('question-form',async(d,f)=>{ if(!d.id)delete d.id;await act('question.save',d); f.reset(); f.elements.id.value='';$('#char-count').textContent='0';f.querySelector('button[type=submit]').innerHTML='Додати в чергу <span>＋</span>';toast('Запитання збережено в черзі'); });
  const q=$('#question-form textarea');if(q) q.oninput=()=>$('#char-count').textContent=q.value.length;
  onForm('title-form',async d=>{await act('title.take',d);toast('Титр показано');});
  if($('#save-speaker')) $('#save-speaker').onclick=()=>safe(async()=>{const f=$('#title-form');if(!f.reportValidity())return;await act('speaker.save',values(f));toast('Ведучого збережено');});
  onForm('timer-form',async d=>{await act('timer.set',{seconds:Number(d.minutes)*60+Number(d.seconds),label:d.label});toast('Таймер підготовлено');});
  onForm('brand-form',async(d,f)=>{await act('brand.set',{...d,pace:Number(d.pace),scale:Number(d.scale),margin:Number(d.margin),reducedMotion:f.elements.reducedMotion.checked});toast('Оформлення застосовано');});
  if($('#brand-form')) {bindProof($('#brand-form'));$('#brand-form').elements.theme.value=state.brand.theme;$('#brand-form').elements.motion.value=state.brand.motion;$('#logo-form').elements.asset.value=state.live.logo.asset;$('#logo-form').elements.position.value=state.live.logo.position;}
  onForm('logo-form',async d=>{if(!d.asset)throw new Error('Спочатку завантажте або оберіть зображення');await act('logo.set',{...d,width:Number(d.width),visible:true});toast('Зображення закріплено');});
  if($('#asset-upload')) $('#asset-upload').onchange=e=>safe(async()=>{ const file=e.target.files[0];if(!file)return;if(file.size>5*1024*1024)throw new Error('Максимум 5 МБ');const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});const result=await request('/api/assets',{data});meta.assetList.push(result.asset);const option=document.createElement('option');option.value=result.asset;option.textContent=file.name;$('#logo-form').elements.asset.append(option);$('#logo-form').elements.asset.value=result.asset;toast('Зображення завантажено. Натисніть «Закріпити», щоб показати.');});
  onForm('ticker-form',async d=>{await act('ticker.set',{text:d.text,speed:Number(d.speed),visible:true});toast('Рядок показано');});
  onForm('poll-form',async(d,f)=>{await act('poll.create',{question:d.question,options:d.options.split('\n').map(s=>s.trim()).filter(Boolean)});f.reset();f.closest('details').open=false;toast('Голосування створено без показу в ефірі');});
  onForm('scene-form',async(d,f)=>{await act('scene.save',d);f.reset();toast('Композицію збережено');});
  onForm('slate-form',async(d,f)=>{await act('slate.set',{...d,countdown:f.elements.countdown.checked,visible:true});toast('Заставку показано');});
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
  const tab=e.target.closest('[data-tab]')?.dataset.tab||e.target.closest('[data-quick]')?.dataset.quick;if(tab){nav(tab);return;}
  const button=e.target.closest('[data-command]');if(button){safe(async()=>{await act(button.dataset.command,JSON.parse(button.dataset.payload));toast(actionLabel(button.dataset.command));});return;}
  const edit=e.target.closest('[data-edit-question]');if(edit){const q=state.queue.find(q=>q.id===edit.dataset.editQuestion);nav('question');const f=$('#question-form');for(const key of ['id','name','text','tag'])f.elements[key].value=q[key];$('#char-count').textContent=q.text.length;f.querySelector('button[type=submit]').innerHTML='Зберегти зміни';f.elements.text.focus();return;}
  const seconds=e.target.closest('[data-seconds]');if(seconds)safe(async()=>{await act('timer.set',{seconds:Number(seconds.dataset.seconds),label:$('#timer-form').elements.label.value});const f=$('#timer-form');f.elements.minutes.value=Math.floor(Number(seconds.dataset.seconds)/60);f.elements.seconds.value=Number(seconds.dataset.seconds)%60;});
  if(['copy-overlay-panel','copy-overlay'].includes(e.target.id))copy(meta.overlayUrl);
  if(e.target.id==='copy-audience')window.open(meta.audienceUrl,'_blank','noopener');
});
document.addEventListener('change',e=>{
  if(e.target.dataset.filter)safe(async()=>{await request('/api/obs/filter',{sourceName:$('#obs-source').value,filterName:e.target.dataset.filter,enabled:e.target.checked});toast('Фільтр OBS оновлено');});
  if(e.target.dataset.lut)safe(async()=>{await request('/api/obs/filter',{sourceName:$('#obs-source').value,filterName:e.target.dataset.lut,amount:Number(e.target.value)/100});toast('Інтенсивність LUT змінено');});
});
$('#clear-live').onclick=()=>safe(async()=>{await act('live.clear');toast('Усю графіку приховано');});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&state&&!$('#app').hidden){e.preventDefault();$('#clear-live').click();}});
$('#show-done').onchange=dynamic;
$('#help-button').onclick=()=>nav('connect');
$('#theme-toggle').onclick=()=>{document.body.classList.toggle('light');localStorage.setItem('space-theme',document.body.classList.contains('light')?'light':'dark');};
if(localStorage.getItem('space-theme')==='light')document.body.classList.add('light');
$('#open-overlay').onclick=()=>window.open(meta.overlayUrl,'_blank','noopener');
$('#logout').onclick=()=>safe(async()=>{await request('/api/logout',{});events?.close();$('#app').hidden=true;$('#login').hidden=false;});
function connection(ok){connected=ok;$('#connection-dot').className=`dot ${ok?'green':''}`;$('#connection-text').textContent=ok?'Демо у браузері':'Відновлення зв’язку…';$('#preview-status').textContent=ok?'Демо синхронізовано між вкладками':'Зв’язок втрачено';$('#app').classList.toggle('disconnected',!ok);}
async function boot(){const data=await request('/api/state');state=data.state;meta=data.meta;offset=data.now-Date.now();$('#login').hidden=true;$('#app').hidden=false;$('#preview').src=meta.overlayUrl+'&preview=1';nav(activeTab);dynamic();fitPreview();events?.close();events=new DemoEvents('/api/events');events.addEventListener('state',e=>{const d=JSON.parse(e.data);connection(true);receive(d);});events.addEventListener('clock',e=>{offset=Number(e.data)-Date.now();});events.onopen=()=>connection(true);events.onerror=()=>connection(false);}
$('#login-form').onsubmit=async e=>{e.preventDefault();try{await request('/api/auth',{token:values(e.target).token});await boot();}catch(error){$('#login-error').textContent=error.message;}};
$('#demo-reset').onclick=async()=>{if(confirm('Скинути збережені дані демоверсії?')){await request('/api/demo/reset',{});location.reload();}};
const initialToken=new URLSearchParams(location.hash.slice(1)).get('token');
if(initialToken){history.replaceState(null,'',location.pathname);try{await request('/api/auth',{token:initialToken});await boot();}catch(error){$('#login-error').textContent=error.message;}}
else{try{await boot();}catch{/* Login is shown by default. */}}
setInterval(()=>{$('#clock').textContent=new Date().toLocaleTimeString('uk-UA');if(state&&$('#timer-big'))$('#timer-big').textContent=format(remaining());},200);

function bindProof(form){
  for(const field of ['design','anchor','typeface','backdrop'])if(state.brand[field])form.elements[field].value=state.brand[field];
  const frame=$('#proof-frame'), url=new URL(meta.overlayUrl,location.href);
  url.search='?proof=1&preview=1';
  function replay(){
    if(!form.checkValidity())return;
    const brand=values(form);
    for(const k of ['scale','margin','pace'])brand[k]=Number(brand[k]);
    brand.reducedMotion=form.elements.reducedMotion.checked;
    frame.contentWindow?.postMessage({brand,kind:$('#proof-kind').value},location.origin);
  }
  frame.onload=replay;
  frame.src=url.href;
  $('#replay').onclick=replay;
  let debounce;
  form.addEventListener('input',()=>{clearTimeout(debounce);debounce=setTimeout(()=>{if(form.isConnected)replay()},220)});
}
