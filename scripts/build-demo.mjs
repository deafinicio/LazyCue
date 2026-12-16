import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const output=path.join(root,'docs');fs.mkdirSync(output,{recursive:true});
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
// Keep iframe documents and all their modules on the same release, even with a warm cache.
const hash=createHash('sha256');
for(const file of ['scripts/build-demo.mjs','scripts/demo-transport.js','lib/state.mjs',
  ...fs.readdirSync(path.join(root,'public')).sort().map(name=>'public/'+name)])hash.update(read(file));
const release=hash.digest('hex').slice(0,12);
const write=(name,content)=>fs.writeFileSync(path.join(output,name),content.replaceAll('__RELEASE__',release));
function replaceSection(source,start,end,replacement){const a=source.indexOf(start),b=source.indexOf(end,a);if(a<0||b<0)throw new Error(`Build marker missing: ${start}`);return source.slice(0,a)+replacement+'\n'+source.slice(b);}
const neutral = s => s.replaceAll('Цифровий освітній простір','Overlay Studio').replaceAll('Освітній простір','Overlay Studio').replaceAll('Освітній','Overlay').replaceAll('Олександр Бондар','Ім’я Прізвище').replaceAll('Ведучий освітньої сесії','Ведучий трансляції').replaceAll('Назва простору','Назва каналу');
for(const name of fs.readdirSync(path.join(root,'public'))){
  if(!/\.(html|css|js|svg)$/.test(name))continue;
  let source=neutral(read('public/'+name));
  source=source.replaceAll('Відео ATEM додається безпосередньо в OBS','Попередній перегляд графіки без відеоджерел').replaceAll('Відеовходами продовжує керувати ATEM.','Ці композиції змінюють лише оверлей.').replaceAll('Графіку приховано. Відео ATEM продовжує йти в Meet.','Графіку приховано. Оберіть елемент для показу.');
  if(name.endsWith('.html'))source=source.replace(/((?:src|href)=['"])\/(?!\/)/g,'$1./').replace('href="./control"','href="./"');
  if(name.endsWith('.css'))source=source.replace(/url\(['"]\/shared\.css['"]\)/g,"url('./shared.css')");
  if(name.endsWith('.html'))source=source.replace(/(src|href)="(\.\/[^"]+\.(?:js|css))"/g,'$1="$2?v=__RELEASE__"');
  if(name.endsWith('.js'))source=source.replaceAll("from './formats.js'","from './formats.js?v=__RELEASE__'");
  if(name==='index.html'){
    source=source.replace('<main>','<main><div class="demo-banner"><div><strong>Інтерактивна демоверсія</strong><p>Графіка й відповіді зберігаються лише у вашому браузері. Доступ до OBS та керування між комп’ютерами — у локальній версії.</p></div><button id="demo-reset">Скинути демо</button></div>');
    source=source.replace('ЛОКАЛЬНО','ДЕМО').replace('Копіювати URL OBS','Адреса демооверлею');
    source=source.replace('</head>','<link rel="stylesheet" href="./demo.css"></head>');
  }
  if(name==='app.js'){
    source="import {demoRequest,DemoEvents} from './demo-transport.js?v=__RELEASE__';\n"+source;
    source=replaceSection(source,'async function request(','function receive(',"async function request(url,data,method){return demoRequest(url,data,method);}");
    source=replaceSection(source,'function obsPanel()','function connectPanel()',`function obsPanel(){return '<div class="note-box"><strong>OBS / LUT — локальна інтеграція.</strong><p>На GitHub Pages можна перевірити графіку та інтерфейс. Реальне керування фільтрами потребує запущеного Node.js-сервера на комп’ютері з OBS.</p></div><a class="demo-download" href="https://github.com/deafinicio/Obs-weboverlay#readme" target="_blank" rel="noopener">Інструкція локального запуску ↗</a>';}`);
    source=replaceSection(source,'function connectPanel()','function dynamic()',`function connectPanel(){return '<div class="note-box"><strong>Демо працює в цьому браузері.</strong><p>Панель та відкритий поруч оверлей обмінюються даними між вкладками. На іншому пристрої або в іншому браузері буде окремий набір даних.</p><p>Відкрийте оверлей кнопкою під попереднім переглядом. Для пробного голосування відкрийте форму відповіді в розділі «Голосування».</p><p>Для робочого Browser Source, керування через LAN і підключення до OBS завантажте локальну версію.</p></div><a class="demo-download" href="https://github.com/deafinicio/Obs-weboverlay/archive/refs/heads/main.zip">Завантажити повну версію ↗</a>';}`);
    source=source.replaceAll('new EventSource(', 'new DemoEvents(');
    source=source.replace("ok?'Сервер підключено'", "ok?'Демо у браузері'").replace("ok?'Синхронізовано із сервером'", "ok?'Демо синхронізовано між вкладками'");
    source=source.replace('Відлік синхронізований із сервером','Відлік працює у вашому браузері');
    source=source.replace('Почніть із відповідей у чаті Meet: оператор додає голоси кнопками <strong>＋ / −</strong>. Голосування за окремим посиланням працює в локальній мережі; для віддалених учасників потрібна публічна HTTPS-адреса сервера.','Додайте пробні голоси кнопками <strong>＋ / −</strong> або відкрийте форму відповіді в новій вкладці. Це демонстрація: дані не передаються іншим пристроям чи віддаленій аудиторії.');
    source=source.replace("if(e.target.id==='copy-audience')copy(meta.audienceUrl);", "if(e.target.id==='copy-audience')window.open(meta.audienceUrl,'_blank','noopener');").replaceAll('Посилання учасника','Відкрити форму відповіді');
    source=source.replace('Скопіюйте запитання з чату Google Meet…','Введіть пробне запитання…').replace('Панель не читає чат Meet автоматично.','Панель не імпортує чат автоматично.');
    source=source.replace("const initialToken=", "$('#demo-reset').onclick=async()=>{if(confirm('Скинути збережені дані демоверсії?')){await request('/api/demo/reset',{});location.reload();}};\nconst initialToken=");
  }
  if(name==='overlay.js')source="import {DemoEvents} from './demo-transport.js?v=__RELEASE__';\n"+source.replaceAll('new EventSource(', 'new DemoEvents(');
  if(name==='vote.js')source="import {demoFetch as fetch} from './demo-transport.js?v=__RELEASE__';\n"+source;
  if(name==='vote.html')source=source.replace('Ваш голос','Ваш голос').replace('<main class="vote-page">','<main class="vote-page"><div class="demo-vote-notice">ДЕМО · відповіді видно лише у вкладках цього браузера</div>');
  write(name,source);
}
write('demo-state.js',neutral(read('lib/state.mjs')).replace('../public/formats.js','./formats.js?v=__RELEASE__').replace("import { randomUUID } from 'node:crypto';","const randomUUID = () => crypto.randomUUID();"));
write('demo-transport.js',read('scripts/demo-transport.js').replaceAll('.html?key=demo','.html?key=demo&v=__RELEASE__').replace('./demo-state.js','./demo-state.js?v=__RELEASE__'));
write('demo.css',`.demo-banner{display:flex;gap:18px;align-items:center;justify-content:space-between;border:1px solid #a9ef6933;background:#a9ef6909;padding:14px 18px;border-radius:10px;margin-bottom:24px}.demo-banner strong{font-size:12px;color:var(--accent)}.demo-banner p{font-size:11px;line-height:1.6;color:var(--muted);margin-top:4px;max-width:720px}.demo-banner button{font-size:11px;white-space:nowrap}.demo-download{display:block;font-size:12px;color:var(--accent);margin-top:18px}#logout{display:none}.demo-vote-notice{font-size:11px;color:var(--accent);border:1px solid var(--border);padding:12px;border-radius:9px;margin-bottom:24px}@media(max-width:650px){.demo-banner{align-items:start;flex-direction:column}}`);
// vote.html uses its regular style sheet, so include the demo notice style there too.
write('vote.css',read('public/vote.css')+'\n.demo-vote-notice{font-size:11px;color:var(--accent);border:1px solid var(--border);padding:12px;border-radius:9px;margin-bottom:24px}\n');
write('.nojekyll','');
fs.writeFileSync(path.join(root,'.nojekyll'),'');
fs.writeFileSync(path.join(root,'index.html'),'<!doctype html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url=./docs/"><title>OBS Web Overlay Studio — Demo</title></head><body><p><a href="./docs/">Відкрити демоверсію OBS Web Overlay Studio</a></p></body></html>\n');
console.log('Built static demo in docs/ (also accessible through the root index.html).');
