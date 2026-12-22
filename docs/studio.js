import {production} from './desk.js?v=53d1c44d167a';
import {effects,mountAssets,initialPads,artLayer} from './formats.js?v=53d1c44d167a';
export function createStudio({askText,upload,$,esc,act,request,safe,toast,nav,read,redraw,english,fit}){
 const t=(uk,en)=>english?en:uk;
 const labels={'video.take':t('Відеосцена','Video scene'),'obs.audio':'OBS · Audio',multi:'Multi Action',preset:t('Пресет','Preset'),rode:'RØDE',
 'clip.take':t('Ролик','Clip'),
 'atem':'ATEM','image.hide':t('Зняти зображення','Hide image'),'timer.reset':t('Скинути таймер','Reset timer'),
 'poll.select':t('Обрати голосування','Select poll'),'poll.open':t('Відкрити голосування','Open voting'),'poll.close':t('Закрити голосування','Close voting'),'poll.reveal':t('Результати','Results'),
 'slate.set':t('Заставка','Countdown'),'slate.hide':t('Зняти заставку','Hide slate'),
 'timer.take':t('Таймер','Timer'),'timer.visible':t('Зняти таймер','Hide timer'),
 'timer.pause':t('Пауза','Pause timer'),'timer.start':t('Продовжити','Resume timer'),
 'ticker.set':t('Рядок','Ticker'),'ticker.hide':t('Зняти рядок','Hide ticker'),
 'title.hide':t('Зняти титр','Hide title'),'question.hide':t('Зняти запитання','Hide question'),
 'effect.fire':t('Ефект','Effect'),'poll.visible':t('Голосування','Poll'),
 'design.hide':t('Зняти макет','Hide layout'),'design.take':t('Макет','Layout'),
 'live.clear':t('Зняти все','Clear all'),'title.take':t('Титр','Title'),'scene.take':t('Сцена','Scene'),
 'question.take':t('Запитання','Question'),'ticker.take':t('Рядок','Ticker'),'image.take':t('Зображення','Image')};
 const pads=()=>read().state.pads??initialPads();
 const btn=(id,title,cls='')=>`<button type="button" id="${id}" class="${cls}">${title}</button>`;
 const choices=(items,current)=>items.map(([v,label])=>`<option value="${esc(v)}" ${String(v)===String(current)?'selected':''}>${esc(label)}</option>`).join('');
 const uid=()=>crypto.getRandomValues(new Uint32Array(3)).join('-');
 const bar=document.createElement('div');
 bar.className='studio-tools';
 $('.page-heading').after(bar);
 bar.innerHTML=btn('pin-pad','＋ Quick Control')+btn('expand-proof','⛶ '+t('Репетиція','Preview'))+btn('expand-out','⛶ Program')+btn('desk-mode','◫ '+t('Панелі','Panels'));
 function expand(el){if(document.fullscreenElement)document.exitFullscreen();else safe(()=>el.requestFullscreen())}
 $('#expand-proof').onclick=()=>expand($('.rehearsal'));
 $('#expand-out').onclick=()=>expand($('.program'));
 const modes=['both','preview','output','hidden'];
 function mode(m){
  document.body.dataset.panels=m;
  $('#desk-mode').textContent='◫ '+[t('Обидва','Both'),'Preview','Program',t('Приховані','Hidden')][modes.indexOf(m)];
  requestAnimationFrame(fit);
 }
 mode(modes.includes(localStorage.studioPanels)?localStorage.studioPanels:'both');
 $('#desk-mode').onclick=()=>mode(localStorage[document.body.dataset.workspace==='quick'?'quickPanels':'studioPanels']=modes[(modes.indexOf(document.body.dataset.panels)+1)%4]);
 let editing=false,selection=-1,learn=false,midi,held=new Set(),binding=false;
 const fire=i=>safe(async()=>{
  const pad=pads()[i];if(!pad||$('#app').hidden)return;
  if(desk.danger(pad)&&!confirm(t('Запустити дію зі зміною ефіру?','Run this on-air action?')))return;
  await act('deck.fire',{index:i,deckVersion:read().state.deckVersion??null});
  if(remote)navigator.vibrate?.(20);else toast('✓ '+(pad.label||caption(pad)));if(pad.type==='multi')desk.poll();
 });
 const split=document.createElement('input');
 split.type='range';split.min=32;split.max=68;split.value=+localStorage.olSplit||50;
 split.title=t('Ширина панелей','Panel width');split.setAttribute('aria-label',split.title);
 split.oninput=()=>{localStorage.olSplit=split.value;document.body.style.setProperty('--split',split.value+'fr');document.body.style.setProperty('--right',(100-split.value)+'fr');requestAnimationFrame(fit)};
 const widthLabel=document.createElement('label');widthLabel.append('↔',split);bar.append(widthLabel);split.oninput();
 const height=document.createElement('input');
 height.type='range';height.min=15;height.max=55;height.value=localStorage.lcHeight||30;
 height.title=t('Висота моніторів','Monitor height');height.setAttribute('aria-label',height.title);
 height.oninput=()=>{localStorage.lcHeight=height.value;document.body.style.setProperty('--screen',height.value+'dvh')};
 const sizeLabel=document.createElement('label');
 sizeLabel.append('↕',height);
 bar.append(sizeLabel,$('#clear-live'));height.oninput();
 const layouts=['full','icons','off'];
 const toggle=$('#nav-mode');
 function setMenu(value){
   const i=layouts.indexOf(value);
   document.body.dataset.menu=layouts[i]||'full';
   toggle.title=[t('Залишити лише іконки','Show icons only'),t('Сховати меню','Hide menu'),t('Показати меню','Show menu')][i]||'Menu';
   toggle.setAttribute('aria-label',toggle.title);
   toggle.textContent=['☰','«','»'][i]||'☰';
   requestAnimationFrame(fit);
 }
 setMenu(localStorage.lcMenu||'full');
 toggle.onclick=()=>setMenu(localStorage.lcMenu=layouts[(layouts.indexOf(document.body.dataset.menu)+1)%3]);
 $('#about').title='LazyCue 1.8.0 · '+t('Автор','Developed by')+' @deafinicio';
 const caption=p=>p.label||(p.type==='preset'?desk.resolve(p).label:null)||(p.type==='effect.fire'?effects[p.data.kind]?.[0]:null)||labels[p.type];
 function deck(){
  return `<div class="studio-tools deck-tools">${btn('configure','⚙ '+t('Налаштувати','Configure'))}${btn('keys','⌨ '+t('Гарячі клавіші','Hotkeys'))}${btn('more-pad','＋ '+t('Кнопка','Button'))}${btn('pad-window','↗ '+t('Окреме вікно','Pop out'))}${btn('pad-full','⛶')}${btn('new-multi','＋ Multi')}${btn('desk-settings','⚙ ATEM / RØDE')}<select id="pad-size" aria-label="Size"><option>S</option><option>M</option><option>L</option></select><select id="columns" aria-label="Columns">${choices([2,3,4,5,6].map(n=>[n,n+' ×']),localStorage.cols||4)}</select></div><div id="key-list" hidden></div><div id="pad-grid"></div><div id="pad-settings"></div>`;
 }
 function refresh(){
  if(!$('#pad-grid'))return;
  $('#pad-grid').classList.toggle('reorder',editing);
  const list=$('#key-list');
  if(!list.hidden)list.innerHTML=`<p class="hint">${t('Працюють у активній вкладці поза полями вводу. Esc знімає всю графіку. Оберіть кнопку, щоб змінити прив’язку.','Focus the studio outside text fields. Esc clears graphics. Select any button to change its binding.')}</p>`+pads().map((p,i)=>`<button data-assign="${i}"><span>${i+1} · ${esc(caption(p))}</span><kbd>${esc(p.key||t('Призначити','Assign'))}</kbd><small>${esc(p.midi||'')}</small></button>`).join('');
  const l=read().state.live;
  $('#pad-grid').style.setProperty('--cols',+localStorage.cols||4);
  const markup=pads().map((button,i)=>{
   const p=desk.resolve(button);
   const active=({'clip.take':l.slate.visible&&l.slate.clip&&l.slate.source===p.data.source,'timer.take':l.timer.visible&&l.timer.durationMs===p.data.seconds*1000,'slate.set':l.slate.visible&&l.slate.title===p.data.title&&l.slate.seconds===p.data.seconds&&l.slate.after?.source===p.data.after?.source,'poll.select':read().state.activePollId===p.data.id,'ticker.take':l.ticker.visible&&read().state.tickers.some(x=>x.id===p.data.id&&x.text===l.ticker.text),'title.take':l.title&&l.title.name===p.data.name,'ticker.set':l.ticker.visible&&l.ticker.text===p.data.text,'question.take':l.question?.id===p.data.id&&!!l.question,'poll.visible':l.pollVisible&&p.data.visible,'design.take':p.type==='design.take'&&l.design?.length&&JSON.stringify(l.design)===JSON.stringify(p.data.layers)})[p.type];
   return `<button data-pad="${i}" style="--key:${button.color}" class="${button.wide?'wide':''} ${active?'active':''}"><small>${editing?'✎ ':''}${String(i+1).padStart(2,'0')} ${active?'●':''}</small><b>${esc(caption(button))}</b><small>${esc([button.key,button.midi].filter(Boolean).join(' · '))}</small></button>`
  }).join('');
  // Keep focus and physical switcher feedback across unrelated state updates.
  const grid = $('#pad-grid');
  if (grid.lastMarkup !== markup) {
    grid.innerHTML = markup;
    grid.lastMarkup = markup;
  }
 }
 function editPad(index,custom){
  selection=index;binding=learn=false;
  const orig=custom||pads()[index]||initialPads()[2];
  const s=read().state;
  const options=[orig,...(read().meta.demo?[]:[{type:'multi',label:'Multi Action',data:{steps:[]}}]),...desk.options(),...initialPads().filter(p=>p.type!=='effect.fire'),
  ...Object.entries(effects).map(([kind,[label]])=>({type:'effect.fire',label,data:{kind}})),
  ...['timer.reset','poll.open','poll.close'].map(type=>({type,data:{}})),
  ...[true,false].map(reveal=>({type:'poll.reveal',label:reveal?t('Показати результати','Reveal results'):t('Сховати результати','Hide results'),data:{reveal}})),
  ...s.polls.map(p=>({type:'poll.select',label:p.question.slice(0,50),data:{id:p.id}})),
  ...s.live.images.map((x,i)=>({type:'image.hide',label:t('Зняти фото ','Hide image ')+(i+1),data:{id:x.id}})),
  {type:'timer.pause',data:{}},{type:'timer.start',data:{}},{type:'poll.visible',label:t('Зняти голосування','Hide poll'),data:{visible:false}},
  ...read().meta.library.filter(r=>r.duration).map(r=>({type:'clip.take',label:r.name.slice(0,48),data:{source:r.asset,duration:r.duration}})),
  ...(s.videoCatalog||[]).map(x=>({type:'video.take',label:x.name,data:{id:x.id}})),
  ...s.scenes.map(x=>({type:'scene.take',label:x.name,data:{id:x.id}})),
  ...s.queue.map(x=>({type:'question.take',label:x.text.slice(0,50),data:{id:x.id}})),
  ...s.tickers.map(x=>({type:'ticker.take',label:x.name,data:{id:x.id}})),
  ...s.speakers.map(x=>({type:'title.take',label:x.name,data:x}))];
  const panel=$('#pad-settings');
  const existing=index<pads().length;
  const signature=JSON.stringify(pads());
  function unchanged(){if(signature!==JSON.stringify(pads()))throw Error(t('Пульт змінив інший оператор. Виберіть кнопку знову.','Another operator changed the deck. Select the pad again.'))}
  const groups=new Map();
  options.forEach((o,i)=>{
   if(i&&o.type===orig.type&&JSON.stringify(o.data)===JSON.stringify(orig.data))return;
   const key=i===0?t('Поточна дія','Current action'):labels[o.type];
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push([i,caption(o)]);
  });
  panel.innerHTML=`<strong>Quick Control / ${index+1}</strong><div class="two"><label>${t('Команда','Action')}<select id="pad-action">${[...groups].map(([label,items])=>`<optgroup label="${esc(label)}">${choices(items,0)}</optgroup>`).join('')}</select></label><label>${t('Напис','Label')}<input id="pad-label" maxlength="50" value="${esc((orig.label||'').slice(0,50))}"></label>
  <label>${t('Колір','Color')}<input type="color" id="pad-color" value="${orig.color}"></label><label><input type="checkbox" id="pad-wide" ${orig.wide?'checked':''}> ${t('Подвійна ширина','Double width')}</label></div>
  <div id="pad-extra"></div><div class="section-label">⌨ ${t('Гарячі клавіші та MIDI','Hotkeys and MIDI')}</div>
  <div class="studio-tools">${btn('pad-key' ,'') }${btn('pad-midi','') }${btn('pad-unbind',t('Очистити прив’язки','Unbind'))}${btn('pad-save',t('Зберегти','Save'),'primary') }${btn('pad-cancel',t('Скасувати','Cancel'))}${existing?`<label>${t('Позиція','Position')}<select id="pad-position">${choices(pads().map((p,i)=>[i,i+1]),index)}</select></label>${btn('pad-copy',t('Дублювати','Duplicate'))}${btn('pad-delete',t('Видалити','Delete'),'danger')}`:''}</div>`;
  $('#pad-key').textContent=orig.key||t('Призначити клавішу','Learn shortcut');
  $('#pad-midi').textContent=orig.midi||'MIDI Learn';
  $('#pad-key').dataset.key=orig.key;$('#pad-midi').dataset.key=orig.midi;
  let readSteps;
  const extra=()=>{
   const o=options[$('#pad-action').value],d=o.data;
   readSteps=null;
   if(['multi','rode','obs.audio','atem'].includes(o.type)){readSteps=desk.build(o,options,caption);return}
   $('#pad-extra').onclick=$('#pad-extra').oninput=null;
   $('#pad-extra').innerHTML=['timer.take','slate.set'].includes(o.type)?`<label>${t('Секунди','Seconds')}<input id="pad-sec" type="number" min="1" max="86400" value="${esc(d.seconds||60)}"></label>`:o.type==='ticker.set'?`<label>${t('Текст','Text')}<textarea id="pad-text" maxlength="800">${esc(d.text)}</textarea></label>`:'';
  };extra();
  $('#pad-action').onchange=e=>{$('#pad-label').value=caption(options[e.target.value]).slice(0,50);extra()};
  if(existing)$('#pad-copy').onclick=()=>add({...orig,key:'',midi:''});
  $('#pad-key').onclick=e=>{learn=false;binding=true;e.target.textContent=t('Натисніть комбінацію…','Press shortcut…')};
  $('#pad-midi').onclick=()=>safe(async()=>{await enableMidi();learn=true;$('#pad-midi').textContent='…'});
  $('#pad-unbind').onclick=()=>{learn=binding=false;for(const id of ['#pad-key','#pad-midi']){$(id).dataset.key='';$(id).textContent=id==='#pad-key'?'⌨':'MIDI Learn'}};
  const done=()=>{selection=-1;learn=binding=false;panel.replaceChildren();refresh()};
  $('#pad-cancel').onclick=done;
  if($('#pad-delete'))$('#pad-delete').onclick=()=>safe(async()=>{if(confirm(t('Видалити кнопку? Наступні номери зсунуться.','Delete button? Later pad numbers will shift.'))){unchanged();await act('deck.remove',{index});done()}});
  $('#pad-save').onclick=()=>safe(async()=>{
   unchanged();
   const {type,data}=copy(options[$('#pad-action').value]);
   if(readSteps){
     for(const input of document.querySelectorAll('#pad-extra input'))if(!input.reportValidity())return;
     Object.assign(data,readSteps());
   }
   if($('#pad-sec')){if(!$('#pad-sec').reportValidity())return;data.seconds=+$('#pad-sec').value}
   if($('#pad-text'))data.text=$('#pad-text').value;
   const to=existing?+$('#pad-position').value:index;
   await act('deck.save',{index,to,type,data,label:$('#pad-label').value,color:$('#pad-color').value,wide:$('#pad-wide').checked,key:$('#pad-key').dataset.key,midi:$('#pad-midi').dataset.key});done();
  });
  panel.scrollIntoView({block:'nearest'});
 }
 function add(item){
  if(pads().length>=32)return toast(t('Максимум 32 кнопки','32 buttons maximum'),true);
  if(!$('#pad-grid'))nav('quick');
  if(!$('#key-list').hidden)$('#keys').click();
  editPad(pads().length,{...initialPads()[0],...item});
 }
 function mountDeck(){
  if(read().meta.embedded)$('#pad-window').hidden=true;
  $('#new-multi').onclick=()=>add({type:'multi',label:'Multi Action',data:{steps:[]}});
  $('#desk-settings').title=t('Назви каналів та клавіші','Channel names and shortcuts');
  $('#keys').onclick=()=>{if(selection>=0)$('#pad-cancel').click();editing=false;$('#configure').textContent='⚙ '+t('Налаштувати','Configure');$('#configure').classList.remove('primary');const list=$('#key-list');list.hidden=!list.hidden;$('#pad-grid').hidden=!list.hidden;$('#keys').classList.toggle('primary',!list.hidden);refresh()};
  $('#key-list').onclick=e=>{const row=e.target.closest('[data-assign]');if(row)editPad(+row.dataset.assign)};
  $('#configure').onclick=e=>{if(!$('#key-list').hidden)$('#keys').click();if(selection>=0){$('#pad-cancel').click();if(!editing)return}editing=!editing;e.target.classList.toggle('primary',editing);e.target.textContent=editing?'✓ '+t('Готово','Done'):'⚙ '+t('Налаштувати','Configure');refresh()};
  $('#more-pad').onclick=()=>add(initialPads()[2]);
  $('#pad-full').onclick=()=>expand($('.desk'));
  $('#pad-window').onclick=()=>{const u=new URL(location.href);u.searchParams.set('panel','quick');u.searchParams.set('solo','1');window.open(u,'_blank','noopener')};
  $('#columns').onchange=e=>{localStorage.cols=e.target.value;refresh()};

  $('#pad-grid').onclick=e=>{const p=e.target.closest('[data-pad]');if(p)(editing||selection>=0?editPad:fire)(+p.dataset.pad)};
  refresh();
 }
 const find=(field,value)=>{if(!read().state||$('#app').hidden)return -1;return pads().findIndex(p=>p[field]===value)};
 document.addEventListener('keydown',e=>{
  if($('dialog[open]')||e.repeat||e.isComposing||['Control','Shift','Alt','Meta'].includes(e.key)||e.target.closest('input,textarea,select,[contenteditable]'))return;
  if(e.key==='Escape'){if(selection>=0||editing){e.preventDefault();e.stopImmediatePropagation();$('#pad-cancel')?.click()}return}
  const k=(e.ctrlKey?'Ctrl+':'')+(e.altKey?'Alt+':'')+(e.shiftKey?'Shift+':'')+(e.metaKey?'Meta+':'')+e.code;
  if(binding&&$('#pad-key')){e.preventDefault();binding=false;$('#pad-key').textContent=$('#pad-key').dataset.key=k;return}
  if($('#drawing')&&e.ctrlKey&&['KeyZ','KeyY'].includes(e.code)){e.preventDefault();historyMove(e.code==='KeyZ'?-1:1);return}
  if(selection>=0||editing||$('#key-list')?.hidden===false)return;
  if(!read().state||$('#app').hidden)return;
  if(desk.hotkey(k)){e.preventDefault();return}
  const i=find('key',k);if(i>=0){e.preventDefault();fire(i)}
 },true);
 async function enableMidi(){
  if(!navigator.requestMIDIAccess)throw Error(t('MIDI потребує localhost або HTTPS та сумісного браузера','MIDI needs localhost or HTTPS and a compatible browser'));
  midi??=await navigator.requestMIDIAccess({sysex:false});
  const connect=()=>{for(const input of midi.inputs.values())input.onmidimessage=({data:[s,n,v]})=>{
   const cmd=s>>4;if(![8,9,11].includes(cmd))return;
   const id=(cmd===11?'CC':'Note')+' '+((s&15)+1)+' / '+n;
   if(!v||cmd===8){held.delete(id);return}
   if(held.has(id))return;held.add(id);
   if(learn&&$('#pad-midi')){learn=false;$('#pad-midi').textContent=$('#pad-midi').dataset.key=id;return}
   const i=find('midi',id);if(i>=0&&selection<0&&!editing&&!$('dialog[open]'))fire(i);
  }};
  midi.onstatechange=event=>{if(event.port?.state==='disconnected')held.clear();connect()};connect();if($('#midi-enable'))$('#midi-enable').textContent='MIDI ✓';
 }


 // The draft remains local until Take. History stores snapshots at gesture boundaries.
 let layers=[],selected=0,undo=[],redo=[],snap=localStorage.snap!=='0',guides=localStorage.guides!=='0';
 try{layers=JSON.parse(localStorage['ol-art']||'[]')}catch{}
 const copy=structuredClone;
 function save(){
  try{localStorage[artKey]=JSON.stringify(layers)}catch{toast(t('Не вдалося зберегти','Save failed'),true)}
 }
 function before(){undo.push(copy(layers));if(undo.length>60)undo.shift();redo=[]}
 function historyMove(dir){
  const [from,to]=dir<0?[undo,redo]:[redo,undo];
  if(!from.length)return;
  to.push(layers);layers=from.pop();draw();
 }
 function addLayer(kind,asset){
  if(layers.length>=32)throw Error('32 layers');
  before();selected=layers.length;
  layers.push({kind,value:kind==='text'?t('Ваш текст','Your text'):'',asset:kind==='image'?asset||read().meta.assetList[0]||'':'',x:50,y:50,w:kind==='text'?55:28,h:kind==='text'?16:35,angle:0,size:6,radius:3,opacity:100,border:0,ink:'#ffffff',fill:kind==='text'?'#192029':'#a9ef69',end:'#3b9075',bg:kind!=='image',gradient:false,shadow:false,font:kind==='text'&&asset?asset:'system-ui',loop:'none',locked:false,group:''});
  draw();
 }
 const kindLabel={text:t('Текст','Text'),box:t('Фігура','Shape'),image:t('Зображення','Image')};
 function editor(){
  return `<div class="studio-tools">${Object.entries(kindLabel).map(([k,v])=>btn('add-'+k,'＋ '+v)).join('')}${btn('undo-art','↶') }${btn('redo-art','↷')}${btn('load-art',t('З виходу','From output'))}</div>
  <div class="studio-tools"><label><input type="checkbox" id="guides" ${guides?'checked':''}>Safe areas</label><label><input type="checkbox" id="snap" ${snap?'checked':''}>${t('Прив’язка','Snap')}</label></div>
  <div id="art-list"></div><div id="properties"></div>`;
 }
 let painted=0;
 async function paint(){
  const board=$('#drawing');if(!board)return;
  const generation=++painted;
  const list=copy(layers);
  if(read().meta.demo)for(const l of list)if(l.asset)l.asset=await request('/api/proof-image',{asset:l.asset});
  if(generation!==painted)return;
  board.classList.toggle('guides',guides);
  board.innerHTML=list.map(artLayer).join('');mountAssets(board,list);
  const target=board.children[selected];
  if(target){
   target.classList.add('chosen');
   if(!layers[selected].locked)target.insertAdjacentHTML('beforeend','<i data-grip="size"></i><i data-grip="rotate">↻</i>');
  }
 }
 function draw(){
  save();if(!$('#drawing'))return;
  selected=Math.min(Math.max(0,selected),Math.max(0,layers.length-1));
  const l=layers[selected];
  $('#art-list').innerHTML=layers.map((x,i)=>`<button class="${i===selected?'primary':''}" data-select="${i}">${x.locked?'▣ ':''}${i+1} · ${esc(x.value.slice(0,20)||kindLabel[x.kind])}</button>`).reverse().join('');
  $('#take-design').disabled=!l;
  $('#undo-art').disabled=!undo.length;$('#redo-art').disabled=!redo.length;
  const p=$('#properties');
  const media=read().meta.mediaList||[];
  p.innerHTML=l?`<div class="studio-tools">${btn('lock-art',l.locked?t('Розблокувати','Unlock'):t('Блокувати','Lock'))}${btn('raise-art','↑') }${btn('lower-art','↓') }${btn('clone-art','＋1') }${btn('remove-art',t('Видалити','Delete'))}</div>
  <fieldset ${l.locked?'disabled':''}>
  ${l.kind==='text'?`<textarea data-field="value" maxlength="500">${esc(l.value)}</textarea><select data-field="font">${choices(['system-ui','Georgia','monospace','Arial','Verdana','Impact',...media.filter(a=>a.endsWith('.woff2'))].map(v=>[v,v.startsWith('/')?'WOFF2 '+v.slice(-12):v]),l.font)}</select>`:''}
  ${l.kind==='text'&&!read().meta.demo?'<label>WOFF2<input type="file" id="art-upload" accept=".woff2"></label>':''}
  ${l.kind==='image'?`<input type="file" accept="image/png,image/jpeg,image/gif,image/webp${read().meta.demo?'':',.mp4,.webm,.json,.svg'}" id="art-upload"><select data-field="asset">${choices([['','—'],...[...read().meta.assetList,...media.filter(a=>!a.endsWith('.woff2'))].map((a,i)=>[a,read().meta.library.find(r=>r.asset===a)?.name||a.slice(-12)])],l.asset)}</select>`:''}
  <div class="art-fields">${[['x','X %',0,100],['y','Y %',0,100],['w','W %',1,150],['h','H %',1,150],['angle','°',-180,180],['size',t('Шрифт','Type'),1,35],['opacity',t('Видимість %','Opacity %'),0,100],['radius',t('Радіус','Radius'),0,50],['border',t('Контур','Stroke'),0,20]].map(([k,v,min,max])=>`<label>${v}<input type="number" step="any" min="${min}" max="${max}" data-field="${k}" value="${l[k]}"></label>`).join('')}
  ${['ink','fill','end'].map((k,i)=>`<label>${[t('Текст','Ink'),t('Фон','Fill'),t('Градієнт','End')][i]}<input type="color" data-field="${k}" value="${l[k]}"></label>`).join('')}</div>
  <div class="studio-tools">${['bg','gradient','shadow'].map((k,i)=>`<label><input type="checkbox" data-field="${k}" ${l[k]?'checked':''}>${[t('Фон','Fill'),t('Градієнт','Gradient'),t('Тінь','Shadow')][i]}</label>`).join('')}</div>
  <div class="two"><label>${t('Група для руху','Move group')}<input data-field="group" maxlength="50" placeholder="${t('Спільна назва','Shared name')}" value="${esc(l.group)}"></label>
  <label>${t('Цикл','Loop')}<select data-field="loop">${choices([['none','—'],['float',t('Коливання','Float')],['wave',t('Гойдання','Rock')],['shine',t('Блиск','Shine')],['pulse',t('Пульс','Pulse')]],l.loop)}</select></label></div></fieldset>`:t('Додайте текст, фігуру або фото. Чернетка зберігається в цьому браузері.','Add text, a shape or an image. This draft stays in this browser.');
  safe(paint);
  if(!l)return;
  const modify=fn=>()=>{before();fn();draw()};
  $('#lock-art').onclick=modify(()=>l.locked=!l.locked);
  for(const [id,change] of [['raise',1],['lower',-1]]){
   const b=$('#'+id+'-art');b.disabled=l.locked||!layers[selected+change];
   b.onclick=modify(()=>{layers.splice(selected,1);selected+=change;layers.splice(selected,0,l)});
  }
  $('#remove-art').disabled=l.locked;
  $('#remove-art').onclick=modify(()=>layers.splice(selected,1));
  $('#clone-art').onclick=modify(()=>{if(layers.length<32){layers.push({...l,locked:false,y:Math.min(100,l.y+4)});selected=layers.length-1}});
  if($('#art-upload'))$('#art-upload').onchange=e=>safe(async()=>{
    const file=e.target.files[0];if(!file)return;
    const font=file.name.toLowerCase().endsWith('.woff2');
    if((l.kind==='text')!==font)throw Error('File type');
    const asset=await upload(file);
    if(layers.includes(l)){before();l[font?'font':'asset']=asset;draw()}
  });
  p.oninput=e=>{
    const el=e.target,k=el.dataset.field;if(!k||!el.validity.valid||el.type==='number'&&el.value==='')return;
    before();l[k]=el.type==='checkbox'?el.checked:el.type==='number'?+el.value:el.value;
    save();safe(paint);$('#undo-art').disabled=false;$('#redo-art').disabled=true;
  };
  p.onchange=e=>{if(e.target.dataset.field)draw()};
 }
 function mountCanvas(){
  const wrap=$('.rehearsal .preview-wrap');
  wrap.insertAdjacentHTML('beforeend','<div class="canvas-art" id="drawing"></div>');
  const board=$('#drawing');
  const fitBoard=()=>{
    const [w,h]=read().state.output.split('x').map(Number);
    const s=Math.min(wrap.clientWidth/w,wrap.clientHeight/h);
    board.style.width=w*s+'px';board.style.height=h*s+'px';
  };
  const resize=new ResizeObserver(fitBoard);resize.observe(wrap);fitBoard();
  board.cleanup=()=>resize.disconnect();
  $('#proof-footer').insertAdjacentHTML('beforeend',btn('take-design',t('В ефір · макет','Show · Layout'),'primary'));
  $('#take-design').onclick=()=>safe(()=>act('design.take',{layers}));
  for(const k of Object.keys(kindLabel))$('#add-'+k).onclick=()=>{if(layers.length<32)addLayer(k)};
  $('#art-list').onclick=e=>{if(e.target.dataset.select){selected=+e.target.dataset.select;draw()}};
  $('#load-art').onclick=()=>{before();layers=copy(read().state.live.design||[]);draw()};
  $('#guides').onchange=e=>{guides=e.target.checked;localStorage.guides=+guides;draw()};
  $('#snap').onchange=e=>{snap=e.target.checked;localStorage.snap=+snap};
  $('#undo-art').onclick=()=>historyMove(-1);$('#redo-art').onclick=()=>historyMove(1);
  board.onpointerdown=e=>{
   const target=e.target.closest('[data-art]');if(!target)return;
   e.preventDefault();selected=+target.dataset.art;
   const l=layers[selected];if(l.locked){draw();return}
   const grip=e.target.dataset.grip,rect=board.getBoundingClientRect(),base=copy(layers),a=base[selected];
   const cx=rect.left+rect.width*a.x/100,cy=rect.top+rect.height*a.y/100;
   const angle=p=>Math.atan2(p.clientY-cy,p.clientX-cx)*180/Math.PI;
   const clamp=(n,min=0,max=100)=>Math.round(Math.max(min,Math.min(max,n))*100)/100;
   const align=(n,w)=>snap?[50,5+w/2,95-w/2,10+w/2,90-w/2].find(v=>Math.abs(n-v)<1.2)??n:n;
   before();board.setPointerCapture(e.pointerId);
   board.onpointermove=p=>{
    const dx=100*(p.clientX-e.clientX)/rect.width,dy=100*(p.clientY-e.clientY)/rect.height;
    if(grip==='rotate')l.angle=clamp((540+a.angle+angle(p)-angle(e))%360-180,-180,180);
    else if(grip==='size'){
     const rad=a.angle*Math.PI/180;
     l.w=clamp(a.w+2*(dx*Math.cos(rad)+dy*rect.height/rect.width*Math.sin(rad)),1,150);
     l.h=clamp(a.h+2*(dy*Math.cos(rad)-dx*rect.width/rect.height*Math.sin(rad)),1,150);
    }else layers.forEach((v,i)=>{
      if(v===l||a.group&&v.group===a.group&&!v.locked){
       v.x=clamp(base[i].x+align(a.x+dx,a.w)-a.x);v.y=clamp(base[i].y+align(a.y+dy,a.h)-a.y);
      }
    });
    layers.forEach((v,i)=>Object.assign(board.children[i].style,{left:v.x+'%',top:v.y+'%',width:v.w+'%',height:v.h+'%',rotate:v.angle+'deg'}));
   };
   board.onlostpointercapture=()=>{board.onpointermove=null;draw()};
  };
  draw();
 }


 let metersOn=false,meterTimeout;
 const meters=document.createElement('div');
 meters.className='ol-meters';bar.after(meters);
 async function sampleAudio(){
  if(!metersOn||$('#app').hidden)return;
  if(!document.hidden)try{
   const {inputs}=await request('/api/monitor/levels');
   if(!metersOn)return;
   meters.innerHTML=inputs.map(({name,peak})=>{
    const db=Math.max(-60,Math.round(20*Math.log10(peak)));
    return `<label>${esc(name)}<meter low="42" high="54" optimum="38" min="0" max="60" value="${60+db}"></meter>${db} dB</label>`;
   }).join('')||'OBS · —';
  }catch{meters.textContent='OBS · —'}
  if(metersOn)meterTimeout=setTimeout(sampleAudio,document.hidden?1000:250);
 }
 function audio(on){metersOn=on;clearTimeout(meterTimeout);meters.replaceChildren();if(on)sampleAudio()}
 const isHost=['127.0.0.1','localhost','[::1]'].includes(location.hostname);
 const feeds=['.rehearsal','.program'].map((selector,i)=>{
  const root=$(selector+' .preview-wrap');
  root.insertAdjacentHTML('afterbegin','<img class="return-feed" hidden alt=""><video class="return-feed" hidden autoplay muted playsinline></video><span class="return-label" hidden></span>');
  return {root,img:root.querySelector('img'),video:root.querySelector('video'),badge:root.querySelector('span'),source:'',epoch:0,i};
 });
 let camera=null,viewer='',peers=new Map(),rate=2,width=640;
 function stop(f){
  f.epoch++;clearTimeout(f.timer);f.root.classList.remove('returning');
  f.img.hidden=f.video.hidden=f.badge.hidden=true;f.root.querySelector('iframe').contentDocument?.body?.classList.remove('return-bg');
  f.video.srcObject=null;f.img.removeAttribute('src');f.source='';
  if(f.i&&viewer){drop(viewer);viewer=''}
 }
 function status(f,label){
  f.badge.hidden=false;f.badge.textContent=label;
 }
 function enable(f,source){
  stop(f);f.source=source;if(!source)return;
  const epoch=f.epoch;
  if(source==='@rtc'){safe(watch);return}
  async function frame(){
   if(epoch!==f.epoch)return;
   const start=performance.now();
   if(!document.hidden&&f.root.clientWidth)try{
    const result=await request('/api/monitor/frame?source='+encodeURIComponent(source)+'&width='+width);
    if(epoch!==f.epoch)return;
    f.root.querySelector('iframe').contentDocument?.body?.classList.add('return-bg');f.img.src=result.imageData;f.img.hidden=false;f.root.classList.add('returning');
    status(f,(read().meta.desktop?'':'OBS · ')+result.name+' · '+Math.round(performance.now()-start)+' ms');
   }catch(e){
    if(epoch!==f.epoch)return;
    f.root.querySelector('iframe').contentDocument?.body?.classList.remove('return-bg');f.img.hidden=true;f.root.classList.remove('returning');status(f,'OBS · '+e.message);
   }
   if(epoch===f.epoch)f.timer=setTimeout(frame,document.hidden||f.img.hidden?1500:Math.max(25,1000/rate-(performance.now()-start)));
  }
  frame();
 }
 const signal=data=>request('/api/monitor/signal',data);
 function drop(id){const pc=peers.get(id);if(pc){peers.delete(id);pc.close()}}
 async function send(pc,id,desc){
  await pc.setLocalDescription(desc);
  if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
   const timeout=setTimeout(resolve,3000);
   pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(timeout);resolve()}};
  });
  if(peers.get(id)===pc)await signal({id,type:desc.type,sdp:pc.localDescription.sdp});
 }
 function peer(id){
  const pc=new RTCPeerConnection({iceServers:[]});peers.set(id,pc);
  pc.onconnectionstatechange=()=>{
   if(['failed','disconnected'].includes(pc.connectionState)&&peers.get(id)===pc){
    drop(id);if(id===viewer){stop(feeds[1]);status(feeds[1],t('Відеозв’язок втрачено','Video disconnected'))}
   }
  };
  setTimeout(()=>{if(peers.get(id)===pc&&pc.connectionState!=='connected')drop(id)},15000);
  return pc;
 }
 async function watch(){
  const f=feeds[1];status(f,t('Очікування відео…','Waiting for video…'));
  function show(stream){
    f.video.srcObject=stream;f.video.hidden=false;
    f.video.onplaying=()=>{if(f.source==='@rtc'){f.root.classList.add('returning');status(f,'WebRTC · '+f.video.videoWidth+' × '+f.video.videoHeight)}};
    const track=stream.getVideoTracks()[0];
    const lost=()=>{if(f.video.srcObject===stream){stop(f);status(f,t('Відеозв’язок втрачено','Video disconnected'))}};
    track.addEventListener('ended',lost,{once:true});
    track.addEventListener('mute',()=>setTimeout(()=>{if(track.muted)lost()},2000));
    safe(()=>f.video.play());
  }
  if(camera)return show(camera);
  const id=viewer=uid(),pc=peer(id);
  pc.addTransceiver('video',{direction:'recvonly'});
  pc.ontrack=e=>{if(viewer===id)show(e.streams[0])};
  f.timer=setTimeout(()=>{if(viewer===id&&pc.connectionState!=='connected'){stop(f);status(f,t('Перевірте передачу на ПК з OBS','Check the sender on the OBS PC'))}},13000);
  await send(pc,id,await pc.createOffer());
 }
 async function onSignal({data}){
  const {id,type,sdp}=JSON.parse(data);
  if(type==='offer'&&camera&&peers.size<5&&!peers.has(id)){
   const pc=peer(id);await pc.setRemoteDescription({type,sdp});
   camera.getVideoTracks().forEach(track=>pc.addTrack(track,camera));
   await send(pc,id,await pc.createAnswer());
  }else if(type==='answer'&&viewer===id&&peers.has(id))await peers.get(id).setRemoteDescription({type,sdp});
  else if(type==='bye')drop(id);
 }
 function shutdown(){
  audio(false);feeds.forEach(stop);for(const id of peers.keys())drop(id);
  camera?.getTracks().forEach(x=>x.stop());camera=null;
  document.body.classList.remove('sending');
 }
 window.addEventListener('pagehide',shutdown);
 function monitorPanel(){
  if(read().meta.desktop)return '<p class="hint">'+(read().meta.embedded?
    t('Ліворуч — відео з чернеткою графіки. Праворуч — віртуальна камера до передавання в Meet.','Left shows video with draft graphics. Right shows the composite before Meet.'):
    t('Ліворуч — чистий вхід із чернеткою. Праворуч — готовий кадр. Монітори оновлюються до 2 разів за секунду.','Clean feed and draft on the left, final composite on the right. Up to two updates per second.'))+'</p>';
  const hint=t('У вкладці Підключення підключіть WebSocket. Для репетиції виберіть чисте джерело. Кадри сцен не передають переходи OBS.','Connect WebSocket under Connections. Choose a clean source for rehearsal. Scene snapshots omit OBS transitions.');
  if(read().meta.demo)return '<p>'+t('Повернення відео доступне у встановленій версії.','Video return requires the installed version.')+'</p>';
  return `<p class="hint">${hint}</p><div class="two">
  ${feeds.map((f,i)=>`<label>${i?'Program':'Preview'}<select id="feed${i}">${choices([['',t('Лише графіка','Graphics only')],[i?'@program':'@preview',i?'OBS Program · JPG':'OBS Preview · Studio Mode'],...(i?[['@rtc','WebRTC · LAN']]:[]),...(f.source&&!f.source.startsWith('@')?[[f.source,f.source]]:[])],f.source)}</select></label>`).join('')}
  <label>JPG · px<select id="frame-width">${choices([480,640,960,1280].map(n=>[n,n]),width)}</select></label>
  <label>JPG · FPS<select id="frame-rate">${choices([1,2,4].map(n=>[n,n]),rate)}</select></label></div>
  <div class="studio-tools">${btn('sources',t('Завантажити джерела','Load inputs'))}${btn('start-return',t('Застосувати','Apply'),'primary') }${btn('stop-return',t('Вимкнути','Stop'))}</div>
  <label><input type="checkbox" id="audio-bars" ${metersOn?'checked':''}> ${t('Індикатори входів OBS','OBS input meters')}</label>
  <hr><h3>WebRTC · LAN</h3><p class="hint">${t('На ПК з OBS через 127.0.0.1 запустіть передачу OBS Virtual Camera. Залиште вкладку відкритою. На іншому пристрої виберіть WebRTC у Program. Відео без звуку.','On the OBS PC open 127.0.0.1 and send OBS Virtual Camera. Keep that tab open. On a second device choose WebRTC for Program. Video only.')}</p>
  ${isHost?`<div class="studio-tools">${btn('camera-list',t('Знайти камери','Find cameras'))}<select id="camera-id"></select><select id="camera-rate">${choices([15,25,30].map(n=>[n,n+' FPS']),25)}</select>${btn('send-camera',camera?t('Зупинити передачу','Stop sending'):t('Передавати відео','Send video'))}</div>`:''}
  <div class="studio-tools">${btn('diagnose',t('Діагностика','Diagnostics'))}${btn('diagnostic-file',t('Журнал JSON','Error log JSON'))}${btn('power-mode',t('Економний режим','Low power'))}<output id="stats"></output></div>`;
 }
 function mountMonitor(){
  if(!$('#sources'))return;
  $('#audio-bars').checked=metersOn;
  $('#audio-bars').onchange=e=>{localStorage.obsBars=+e.target.checked;audio(e.target.checked)};
  $('#sources').onclick=()=>safe(async()=>{
    const {inputs}=await request('/api/obs/inputs');
    for(const f of feeds)for(const {inputName} of inputs)$('#feed'+f.i).add(new Option(inputName,inputName));
  });
  $('#start-return').onclick=()=>{
   width=+$('#frame-width').value;rate=+$('#frame-rate').value;
   feeds.forEach(f=>enable(f,$('#feed'+f.i).value));
   mode(localStorage.studioPanels='both');
  };
  $('#stop-return').onclick=()=>{feeds.forEach(f=>{stop(f);$('#feed'+f.i).value=''})};
  $('#power-mode').onclick=()=>{
    const u=new URL(location.href);u.searchParams.set('panel','monitor');
    if(u.searchParams.has('lite'))u.searchParams.delete('lite');else u.searchParams.set('lite','1');
    location.href=u.href;
  };
  $('#diagnostic-file').onclick=()=>safe(async()=>{
    const report=await request('/api/diagnostics');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
    a.download='lazycue-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  });
  $('#diagnose').onclick=()=>safe(async()=>{
   const {port,memory,stats,clients,obs}=await request('/api/monitor/stats');
   $('#stats').textContent=`TCP ${port} · SSE ×${clients} · Node ${Math.round(memory/1048576)} MB · OBS ${obs?Math.round(stats.activeFps)+' FPS · CPU '+Math.round(stats.cpuUsage)+'% · '+stats.renderSkippedFrames+' skipped':'—'}`;
  });
  if(!isHost)return;
  $('#camera-list').onclick=()=>safe(async()=>{
    const list=$('#camera-id');list.replaceChildren();
    let devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');
    if(!devices.length)throw Error('No camera');
    if(!devices.some(d=>d.label)){
     const check=await navigator.mediaDevices.getUserMedia({video:true,audio:false});check.getTracks().forEach(x=>x.stop());
     devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput'&&d.label);
    }
    for(const d of devices)list.add(new Option(d.label,d.deviceId,false,/OBS Virtual Camera/i.test(d.label)));
  });
  $('#send-camera').onclick=()=>safe(async()=>{
   if(camera)shutdown();
   else{
    const id=$('#camera-id').value;if(!id)throw Error(t('Спочатку виберіть камеру','Select a camera first'));
    camera=await navigator.mediaDevices.getUserMedia({audio:false,video:{deviceId:{exact:id},width:{ideal:1280},frameRate:{ideal:+$('#camera-rate').value}}});
    camera.getVideoTracks()[0].onended=shutdown;document.body.classList.add('sending');
   }
   if($('#send-camera'))$('#send-camera').textContent=camera?t('Зупинити передачу','Stop sending'):t('Передавати відео','Send video');
  });
 }
 let position;
 function place(tab){
  position=null;
  $('#native-box')?.remove();
  const id=({speakers:'title',question:'question',ticker:'ticker',polls:'poll',timer:'timer'})[tab];
  if(!id)return;
  const base={id,x:0,y:0,zoom:100,angle:0};
  position={...base,...read().state.brand.placements?.[id]};
  const wrap=$('.rehearsal .preview-wrap');
  const d=document.createElement('details');d.id='native-box';
  d.innerHTML=`<summary>${t('Позиція в кадрі','Frame placement')}</summary><div class="art-fields">${[['x','X %',-100,100],['y','Y %',-100,100],['zoom',t('Масштаб','Scale'),20,200],['angle','°',-180,180]].map(([k,v,min,max])=>`<label>${v}<input type="range" data-pose="${k}" min="${min}" max="${max}"></label>`).join('')}</div><div class="studio-tools">${btn('apply-placement',t('Застосувати позицію','Apply placement'),'primary')}${btn('reset-placement','↺')}</div><p class="hint">${t('Перетягуйте в репетиції. Застосування змінить і активний шар.','Drag in Preview. Applying also updates the live layer.')}</p>`;
  $('#editor').after(d);
  const sync=()=>{for(const el of d.querySelectorAll('[data-pose]'))el.value=position[el.dataset.pose]};
  sync();
  d.oninput=e=>{position[e.target.dataset.pose]=+e.target.value;redraw()};
  $('#apply-placement').onclick=()=>safe(async()=>{await act('placement.set',position);toast('✓ '+t('Позицію збережено','Placement saved'))});
  $('#reset-placement').onclick=()=>{position={...base};sync();redraw()};
  d.ontoggle=()=>{
   if(!d.isConnected)return;
   wrap.style.touchAction=d.open?'none':'';
   wrap.style.cursor=d.open?'move':'';
   wrap.onpointerdown=d.open?e=>{
    if(!position||!d.isConnected)return;
    e.preventDefault();wrap.setPointerCapture(e.pointerId);
    const {x,y}=position;
    const frame=$('#proof-frame').getBoundingClientRect();
    const limit=v=>Math.max(-100,Math.min(100,Math.round(v*10)/10));
    wrap.onpointermove=p=>{
     position.x=limit(x+100*(p.clientX-e.clientX)/frame.width);position.y=limit(y+100*(p.clientY-e.clientY)/frame.height);
     const node=$('#proof-frame').contentDocument?.getElementById(id+'-layer');
     if(node)node.style.transform=`translate(${position.x}%,${position.y}%) rotate(${position.angle}deg) scale(${position.zoom/100})`;
     sync();
    };
    wrap.onlostpointercapture=()=>{wrap.onpointermove=null;redraw()};
   }:null;
  };
 }
 let artKey='';
 function syncProject(){
  if(read().meta.desktop&&!read().meta.embedded&&!remote&&!feeds[0].source){
   enable(feeds[0],'@preview');
   enable(feeds[1],'@program');
  }
  const s=read().state,id=s.projectId||'main',key=id==='main'?'ol-art':'ol-art-'+id;
  if(key===artKey)return;
  artKey=key;selected=0;undo=[];redo=[];layers=s.artDraft||[];
  try{if(localStorage[key])layers=JSON.parse(localStorage[key])}catch{}
 }
 function projects(){
  const s=read().state,id=s.projectId||'main',list=s.projects||[{id,name:'LazyCue'}];
  return `<p class="hint">${t('Зміни зберігаються автоматично. Збережіть чернетку редактора, щоб передати її на сервер. Медіатека спільна.','Changes save automatically. Save the Designer draft to share it on the server. Media library is shared.')}</p>
  <div class="studio-tools">${btn('project-new','＋ '+t('Новий','New'),'primary')}${btn('project-copy',t('Копія активного','Copy active'))}${btn('project-save',t('Зберегти макет','Save draft'))}${btn('project-restore',t('Взяти макет із сервера','Restore saved draft'))}</div>
  <div id="project-list">${list.map(p=>`<div class="project-row" data-id="${p.id}"><strong>${id===p.id?'● ':''}${esc(p.name)}</strong><small>${p.id===id?t('Активний','Active'):''}</small><div class="studio-tools">${id!==p.id?`<button data-op="load">${t('Відкрити','Open')}</button>`:''}<button data-op="rename">${t('Перейменувати','Rename')}</button>${id!==p.id?`<button class="danger" data-op="delete">${t('Видалити','Delete')}</button>`:''}</div></div>`).join('')}</div>`;
 }
 function mountProjects(){
  const op=(name,id)=>safe(async()=>{
   const data={id};
   if(['copy','new','rename'].includes(name)){
    data.name=await askText(t('Назва проєкту','Project name'),name==='rename'?read().state.projects?.find(p=>p.id===id)?.name:'',70);if(!data.name)return;
   }
   if(['copy','new','load'].includes(name)&&!confirm(t('Перемкнути проєкт для всіх і очистити ефірну графіку?','Switch for everyone and clear live graphics?')))return;
   if(name==='delete'&&!confirm(t('Видалити цей проєкт назавжди?','Delete this project permanently?')))return;
   if(name==='save'||name==='copy')data.layers=layers;
   await act('project.'+name,data);nav('projects');toast('✓ '+t('Готово','Done'));
  });
  for(const name of ['new','save','copy'])$('#project-'+name).onclick=()=>op(name);
  $('#project-restore').onclick=()=>{
    const draft=read().state.artDraft;
    if(!draft)return toast(t('Немає збереженого макета','No saved layout'),true);
    if(confirm(t('Замінити локальну чернетку?','Replace local draft?'))){layers=copy(draft);save();nav('canvas')}
  };
  $('#project-list').onclick=e=>{if(e.target.dataset.op)op(e.target.dataset.op,e.target.closest('[data-id]').dataset.id)};
 }
 const remote=new URLSearchParams(location.search).has('remote');
 document.body.classList.toggle('remote',remote);
 const desk=production({$,t,esc,act,request,safe,toast,read,choices,btn,isHost,pads,remote,expand});
 $('#pin-pad').insertAdjacentHTML('afterend',btn('pin-preset',t('Пресети / Оновити','Presets / Update')));
 bar.insertAdjacentHTML('beforeend','<div class="deck-panels">'+btn('toggle-a','ATEM')+btn('toggle-r','RØDE')+btn('desk-place','⇄')+btn('desk-stack','↕')+'<input id="deck-split" aria-label="Quick Control" type="range" min="42" max="76"></div>');
 return {addAsset:asset=>addLayer(asset.endsWith('.woff2')?'text':'image',asset),
 inDraft:asset=>layers.some(l=>l.asset===asset||l.font===asset),syncProject,placement:()=>position,refresh,shutdown,onSignal:e=>safe(()=>onSignal(e)),pin:fn=>{
   $('#pin-pad').onclick=()=>safe(()=>add(fn(layers)));
   $('#pin-preset').onclick=()=>safe(()=>desk.preset(fn(layers)));
 },
 views:{projects,quick:deck,canvas:editor,monitor:monitorPanel},
 enter(tab){
   $('#drawing')?.cleanup();$('#drawing')?.remove();
   const wrap=$('.rehearsal .preview-wrap');
   wrap.onpointerdown=null;wrap.style.touchAction=wrap.style.cursor='';
   if(tab!=='quick'&&document.body.dataset.workspace==='quick')mode(localStorage.studioPanels||'both');
   place(tab);
   editing=binding=learn=false;selection=-1;
   if(!document.body.dataset.workspace&&!remote&&!read().meta.demo&&localStorage.obsBars==='1')audio(true);
   document.body.dataset.workspace=tab;
   document.body.classList.toggle('solo',tab==='quick'&&(remote||new URLSearchParams(location.search).has('solo')));
   $('#pin-preset').hidden=$('#pin-pad').hidden=!['canvas','clip','slate','timer','ticker','effects','speakers','logo'].includes(tab);
   if(['canvas','clip','logo'].includes(tab)&&['output','hidden'].includes(document.body.dataset.panels))mode('both');
   if(tab==='quick')mode(remote?'hidden':localStorage.quickPanels||localStorage.studioPanels||'both');
   if(tab==='quick')$('#editor').insertAdjacentHTML('beforeend',btn('remote-full','⛶'));
   desk.enter(tab,add,()=>editing&&selection<0);
   if($('#midi-enable'))$('#midi-enable').onclick=()=>safe(enableMidi);
   if(tab==='projects')mountProjects();
   if(tab==='quick')mountDeck();if(tab==='canvas')mountCanvas();if(tab==='monitor')mountMonitor();
   requestAnimationFrame(fit);
 }};
}

