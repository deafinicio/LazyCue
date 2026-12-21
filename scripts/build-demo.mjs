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

for(const name of fs.readdirSync(path.join(root,'public'))){
  if(!/\.(html|css|js|svg)$/.test(name))continue;
  let source=read('public/'+name);
  if(name.endsWith('.html'))source=source.replace(/((?:src|href)=['"])\/(?!\/)/g,'$1./').replace('href="./control"','href="./"');
  if(name.endsWith('.css'))source=source.replace(/url\(['"]\/shared\.css['"]\)/g,"url('./shared.css')");
  if(name.endsWith('.html'))source=source.replace(/(src|href)="(\.\/[^"]+\.(?:js|css))"/g,'$1="$2?v=__RELEASE__"');
  if(name.endsWith('.js'))source=source.replaceAll("from './desk.js'","from './desk.js?v=__RELEASE__'").replaceAll("from './library.js'" ,"from './library.js?v=__RELEASE__'").replaceAll("from './studio.js'","from './studio.js?v=__RELEASE__'").replaceAll("from './locale.js'","from './locale.js?v=__RELEASE__'").replaceAll("from './formats.js'","from './formats.js?v=__RELEASE__'");
  if(name==='index.html'){
    source=source.replace('<title>','<title>Demo · ').replace('<main>','<main><div class="demo-banner"><div><strong>Інтерактивна демоверсія</strong><p>Графіка й відповіді зберігаються лише у вашому браузері. Доступ до OBS та керування між комп’ютерами — у локальній версії.</p><a class="demo-install" href="https://github.com/deafinicio/LazyCue/releases/latest" target="_blank" rel="noopener">Завантажити для Windows ↗</a></div><button id="demo-reset">Скинути демо</button></div>');
    source=source.replace('ЛОКАЛЬНО','ДЕМО').replace('Копіювати URL OBS','Адреса демооверлею');
    source=source.replace('</head>','<meta property="og:site_name" content="LazyCue"><meta property="og:title" content="LazyCue — Live graphics for OBS Studio and ATEM control"><meta property="og:description" content="Try countdowns, lower thirds, live polls and audience Q&amp;A in your browser. No account required."><meta property="og:image" content="https://deafinicio.github.io/LazyCue/banner.png"><meta property="og:type" content="website"><link rel="stylesheet" href="./demo.css?v=__RELEASE__"></head>');
  }
  if(name==='app.js'){
    source="import {demoRequest,DemoEvents} from './demo-transport.js?v=__RELEASE__';\n"+source;
    source=replaceSection(source,'async function request(','function receive(',"async function request(url,data,method){return demoRequest(url,data,method);}");
    source=replaceSection(source,'function obsPanel()','function connectPanel()',"function obsPanel(){return `<div class=\"note-box\"><strong>${tr(\"OBS / LUT — локальна інтеграція.\")}</strong><p>${tr(\"На GitHub Pages можна перевірити графіку та інтерфейс. Реальне керування фільтрами потребує запущеного Node.js-сервера на комп’ютері з OBS.\")}</p></div><a class=\"demo-download\" href=\"https://github.com/deafinicio/LazyCue#readme\" target=\"_blank\" rel=\"noopener\">${tr(\"Інструкція локального запуску ↗\")}</a>`;}");
    source=replaceSection(source,'function connectPanel()','function dynamic()',"function connectPanel(){return `<div class=\"note-box\"><strong>${tr(\"Демо працює в цьому браузері.\")}</strong><p>${tr(\"Панель та відкритий поруч оверлей обмінюються даними між вкладками. На іншому пристрої або в іншому браузері буде окремий набір даних.\")}</p><p>${tr(\"Відкрийте оверлей кнопкою під попереднім переглядом. Для пробного голосування відкрийте форму відповіді в розділі «Голосування».\")}</p><p>${tr(\"Для робочого Browser Source, керування через LAN і підключення до OBS завантажте локальну версію.\")}</p></div><a class=\"demo-download\" href=\"https://github.com/deafinicio/LazyCue/releases/latest\">${tr(\"Завантажити для Windows ↗\")}</a>`;}");
    source=source.replaceAll('new EventSource(', 'new DemoEvents(');
    source=source.replace('Сервер підключено','Демо у браузері').replace('Синхронізовано із сервером','Демо синхронізовано між вкладками');

    source=source.replace("if(e.target.id==='copy-audience')copy(meta.audienceUrl);", "if(e.target.id==='copy-audience')window.open(meta.audienceUrl,'_blank','noopener');").replaceAll('Посилання учасника','Відкрити форму відповіді');
    source=source.replace('const initialToken=',"$('#demo-reset').onclick=async()=>{if(confirm(tr(\"Скинути збережені дані демоверсії?\"))){await request('/api/demo/reset',{});location.reload();}};\nconst initialToken=");
  }
  if(name==='overlay.js')source="import {DemoEvents} from './demo-transport.js?v=__RELEASE__';\n"+source.replaceAll('new EventSource(', 'new DemoEvents(');
  if(name==='vote.js')source="import {demoFetch as fetch} from './demo-transport.js?v=__RELEASE__';\n"+source;
  if(name==='vote.html')source=source.replace('<main class="vote-page">','<main class="vote-page"><div class="demo-vote-notice">ДЕМО · відповіді видно лише у вкладках цього браузера</div>');
  write(name,source);
}
write('demo-state.js',read('lib/state.mjs').replace('../public/formats.js','./formats.js?v=__RELEASE__').replace("import { randomUUID } from 'node:crypto';","const randomUUID = () => crypto.randomUUID();"));
write('demo-transport.js',read('scripts/demo-transport.js').replaceAll("from './formats.js'","from './formats.js?v=__RELEASE__'").replaceAll("from './locale.js'","from './locale.js?v=__RELEASE__'").replaceAll('.html?key=demo','.html?key=demo&v=__RELEASE__').replace('./demo-state.js','./demo-state.js?v=__RELEASE__'));
write('demo.css',`.demo-banner{display:flex;gap:18px;align-items:center;justify-content:space-between;border:1px solid #a9ef6933;background:#a9ef6909;padding:14px 18px;border-radius:10px;margin-bottom:24px}.demo-banner strong{font-size:12px;color:var(--accent)}.demo-banner p{font-size:11px;line-height:1.6;color:var(--muted);margin-top:4px;max-width:720px}.demo-install{display:inline-block;margin-top:8px;font-size:12px;font-weight:600;color:var(--accent)}.demo-install:hover{text-decoration:underline}.demo-banner button{font-size:11px;white-space:nowrap}.demo-download{display:block;font-size:12px;color:var(--accent);margin-top:18px}#logout{display:none}.demo-vote-notice{font-size:11px;color:var(--accent);border:1px solid var(--border);padding:12px;border-radius:9px;margin-bottom:24px}@media(max-width:650px){.demo-banner{align-items:start;flex-direction:column}}`);
// vote.html uses its regular style sheet, so include the demo notice style there too.
write('vote.css',read('public/vote.css')+'\n.demo-vote-notice{font-size:11px;color:var(--accent);border:1px solid var(--border);padding:12px;border-radius:9px;margin-bottom:24px}\n');
fs.copyFileSync(path.join(root,'brand/banner.png'),path.join(output,'banner.png'));
write('.nojekyll','');
fs.writeFileSync(path.join(root,'.nojekyll'),'');
fs.writeFileSync(path.join(root,'index.html'),'<!doctype html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="1;url=./docs/"><script>location.replace("./docs/"+location.search+location.hash)</script><title>LazyCue — Demo</title></head><body><p><a href="./docs/">Відкрити демоверсію LazyCue</a></p></body></html>\n');
console.log('Built static demo in docs/ (also accessible through the root index.html).');
