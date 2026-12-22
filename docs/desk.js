import {cuePlan} from './formats.js?v=53d1c44d167a';
// Shared project bindings, independent viewport preferences.
export function production({$,t,esc,act,request,safe,toast,read,choices,btn,isHost,pads,remote,expand}){
 const seconds=ms=>ms==null?'—':+(ms/1000).toFixed(2)+t(' с',' s');
 const cfg=()=>read().state?.desk||{inputs:[],channels:[]};
 const presets=()=>read().state.presets||[];
 let saving=Promise.resolve();
 let hw={atem:{inputs:[]},rode:{strips:[]},sequence:{}},timer,generation=0,signature='',dragging=false;
 const q=key=>cfg().inputs.find(x=>x.id===key);
 const camera=i=>q(i.id)?.name||i.name;
 const chan=i=>cfg().channels.find(x=>x.id===i.index)?.name||i.name;
 const transitionNames=['MIX','DIP','WIPE','DVE'];
 const audioModes={1:'OFF',2:'ON',4:'AFV'};
 const corners=['↖','↗','↙','↘'];
 const outputName=mix=>['HP1','HP2','HP3','HP4','MON','REC','BT','USB1','Chat','USB2'][mix];
 const selected=i=>!cfg().channels.find(x=>x.id===i.index)?.hidden;
 const resolve=p=>p?.type==='preset'?presets().find(x=>x.id===p.data.id)||p:p;
 const cameraAction=id=>typeof id==='number'?{action:'preview',input:id}:{action:id};
 function hotkey(key){
   const item=cfg().inputs.find(x=>x.key===key);
   if(item){send('atem',cameraAction(item.id));return true}
 }
 function send(type,data){
   if((['program','ftb','macro','pip','link','assign','restore','recording','streaming'].includes(data.action)||data.action==='record')&&!confirm(t('Виконати команду ','Execute ')+data.action+'?'))return;
   safe(async()=>{await request('/api/'+type,data);poll()});
 }
 function connect(){
   const el=$('#editor');
   el.insertAdjacentHTML('afterbegin',`<div class="connections"><article><b>OBS WebSocket</b><output id="obs-link"></output><div id="obs-slot"></div></article>
    <article><b>ATEM · Ethernet</b><output id="atem-status"></output>
    ${isHost?`<label>IPv4<input id="atem-ip" placeholder="192.168.0.…" value="${esc(read().meta.connections?.atem.ip||'')}"></label><div class="studio-tools">${btn('atem-start',t('Підключити','Connect'),'primary')}${btn('atem-stop',t('Відключити','Disconnect'))}</div>`:t('Налаштування на сервері','Set up on server')}</article>
    <article><b>RØDECaster Pro II · USB 1</b><output id="rode-status"></output>
    ${isHost?`<select id="rode-mode"><option value="hid">USB HID · Beta</option><option value="midi">USB MIDI · CC</option></select>
    <label>${t('Підмікс Custom','Custom submix')}<select id="rode-mix">${choices(['HP 1','HP 2','HP 3','HP 4','Monitor','Recording','Bluetooth','USB 1','Chat','USB 2'].map((n,i)=>[i,n]),4)}</select></label>
    <div class="studio-tools">${btn('rode-start',t('Підключити','Connect'),'primary')}${btn('rode-stop',t('Відключити','Disconnect'))}${btn('rode-lock','🔒')}</div>`:''}
    <p class="hint">${t('HID · рівень лише для незв’язаних каналів Custom. Mute діє на весь канал. MIDI · команди без зворотного зв’язку.','HID · levels only for unlinked Custom sends. Mute affects the whole channel. MIDI · commands without feedback.')}</p></article></div>
    <div class="studio-tools">${btn('midi-enable','MIDI · '+t('Клавіатура','Controller'))}</div>`);
   for(const id of ['obs-form','disconnect-obs','obs-state'])if($('#'+id))$('#obs-slot').append($('#'+id));
   if(isHost&&read().meta.connections){
    const prefs=read().meta.connections;
    const mode=$('#rode-mode'),mix=$('#rode-mix'),ip=$('#atem-ip'),obs=$('#obs-form').elements;
    mode.value=prefs.rode.mode;mix.value=prefs.rode.mix;
    mix.disabled=mode.value==='midi';
    if(read().meta.passwordStorage){
      const form=$('#obs-form');
      form.querySelector('[type=submit]').insertAdjacentHTML('beforebegin',`<label><input type="checkbox" name="rememberPassword" ${read().meta.passwordSaved?'checked':''}>${t('Зберегти пароль у Windows після підключення','Save password in Windows on connect')}</label>`);
      form.elements.rememberPassword.onchange=e=>{
        const check=e.target;
        if(!check.checked)safe(async()=>{
          try{await request('/api/obs/forget',{});read().meta.passwordSaved=false}
          catch(error){check.checked=true;throw error}
        });
      };
    }
    const fields={
      obs:()=>({port:+obs.port.value,reconnect:obs.reconnect.checked}),
      atem:()=>({ip:ip.value.trim()}),
      rode:()=>({mode:mode.value,mix:+mix.value})
    };
    $('#obs-form').pendingChanges=()=>saving;
    for(const key of Object.keys(fields)){
      const panel=$('#'+key+(key==='obs'?'-slot':'-status')).closest('article');
      const check=(name,label)=>`<label><input type="checkbox" id="${key}-${name}" ${prefs[key][name]?'checked':''}> ${label}</label>`;
      panel.insertAdjacentHTML('beforeend',check('auto',t('Підключати при запуску','Connect on startup'))+
        (key==='obs'?'<p class="hint">'+(read().meta.passwordStorage?t('За замовчуванням пароль діє лише до перезапуску.','By default passwords stay in memory for this session only.'):t('Пароль зберігається лише в пам’яті до перезапуску.','Passwords stay in memory for this session only.'))+'</p>':
          check('reconnect',t('Повторювати після втрати зв’язку','Retry on disconnect'))));
      const settings=()=>({...fields[key](),auto:$('#'+key+'-auto').checked,
        ...(key==='obs'?{}:{reconnect:$('#'+key+'-reconnect').checked})});
      panel.addEventListener('change',event=>{
        if(event.target.type==='password'||event.target.name==='rememberPassword')return;
        mix.disabled=mode.value==='midi';
        const patch=settings();
        const controls=[...panel.querySelectorAll('input[type=checkbox],select,#atem-ip,[name=port]')];
        saving=saving.then(()=>safe(async()=>{
          try{
            const result=await request('/api/connections',{key,patch});
            Object.assign(prefs,result);
            if (!panel.isConnected && $('#'+key+'-auto')) {
              $('#'+key+'-auto').checked = result[key].auto;
              const retry = key==='obs' ? $('#obs-form [name=reconnect]') : $('#'+key+'-reconnect');
              if (retry) retry.checked=result[key].reconnect;
            }
          }catch(error){
            // Roll back only fields still showing the failed request.
            for(const el of controls){
              const name=el.name||el.id.split('-').at(-1);
              if(!Object.hasOwn(patch,name))continue;
              const field=el.type==='checkbox'?'checked':'value';
              if(String(el[field])===String(patch[name]))el[field]=prefs[key][name];
            }
            mix.disabled=mode.value==='midi';
            throw error;
          }
        }));
      });
      if(key!=='obs')$('#'+key+'-start').onclick=async()=>{
        await saving;
        if(panel.isConnected)send(key,{action:'connect',...settings()});
      };
    }
    $('#rode-lock').onclick=()=>send('rode',{action:'lock',value:!hw.rode.locked});
    for(const id of ['atem','rode'])$('#'+id+'-stop').onclick=()=>send(id,{action:'disconnect'});
   }
   if(read().meta.desktop)$('#obs-link').closest('article').hidden=true;
   const lan=read().meta.desktop?[]:read().meta.lan;
   if(lan.length){
     $('.connections').insertAdjacentHTML('afterend',`<div class="studio-tools"><b>Quick Control · LAN</b><select id="qr-ip">${choices(lan.map(url=>[new URL(url).hostname,url]))}</select>${btn('qr-open','QR · '+t('Пульт','Remote'))}<a id="remote-url" target="_blank" rel="noopener"></a></div><img id="lan-qr" hidden alt="QR" width="220">`);
     const url=()=>{const a=$('#remote-url');a.href=lan[$('#qr-ip').selectedIndex]+'/control?panel=quick&remote=1&lang='+document.documentElement.lang;a.textContent=a.href;$('#lan-qr').hidden=true};
     url();$('#qr-ip').onchange=url;
     $('#qr-open').onclick=()=>safe(async()=>{const ip=$('#qr-ip').value,{png}=await request('/api/operator-qr?remote=1&lang='+document.documentElement.lang+'&ip='+ip);if($('#qr-ip')?.value===ip){$('#lan-qr').src=png;$('#lan-qr').hidden=false}});
   }
 }
 function options(){
   const a=hw.atem,r=hw.rode;
   const items=[];
   function add(type,label,action,data={}){items.push({type,label,data:{action,...data}})}
   if(!read().meta.demo){
     if(hw.obs){
       for(const [action,label] of [['restart',t('Музика · від початку','Music · restart')],['stop',t('Музика · стоп','Music · stop')],['level','Fade']])
         add('obs.audio','OBS · '+label,action,{inputName:'',...(action==='level'?{ms:1000,value:0}:{})});
       for(const value of [false,true])add('obs.audio',value?'OBS · Mute':'OBS · Unmute','mute',{inputName:'',value});
     }
     for(const k of ['cut','auto',...(a.ftb!=null?['ftb']:[])])add('atem','ATEM · '+k.toUpperCase(),k);
     for(const i of a.inputs)for(const k of ['preview','program'])add('atem',(k==='preview'?'PVW':'PGM')+' · '+camera(i),k,{input:i.id});
     for(const style of a.styles||[])add('atem','ATEM · '+transitionNames[style],'transition',{style,rate:a.rates[style]});
     if(a.tbar!=null)add('atem','ATEM · T-Bar','tbar',{value:a.tbar});
     if(a.pip)for(const i of a.inputs)corners.forEach((arrow,corner)=>add('atem','PiP '+arrow+' · '+camera(i),'pip',{input:i.id,corner}));
     for(const m of a.macros||[])add('atem','Macro · '+m.name,'macro',{value:m.id});
     if(a.stillCount)add('atem','ATEM · MP1','still',{value:0});
     for(const x of a.audio||[])for(const value of x.options)
       add('atem',x.name+' · '+x.source+' · '+audioModes[value],'audio',{input:x.index,source:x.source,value});
     for(const k of ['usk','dsk','recording','streaming'].filter(k=>a[k]!=null))for(const value of [true,false])add('atem',k.toUpperCase()+(value?' ON':' OFF'),k,{value});
     for(const i of r.strips){
       const target={input:i.index,source:i.source};
       for(const k of ['mute','cue'])for(const value of [true,false])add('rode',chan(i)+' · '+k+(value?' ON':' OFF'),k,{...target,value});
       if(i.linked===false)for(const value of [true,false])add('rode',outputName(r.mix)+' · '+chan(i)+' · Mute '+(value?'ON':'OFF'),'sendMute',{...target,value,mix:r.mix});
       if(i.writable)add('rode',chan(i)+' · Fade','level',{...target,mix:r.mix,value:0,ms:1000});
     }
     for(let input=0;input<8;input++)add('rode','SMART '+(input+1),'pad',{input});
     for(let value=0;value<8;value++)add('rode','Bank '+(value+1),'bank',{value});
     if(r.mode==='hid')for(const value of [2,1,0])add('rode',['Stop REC','Pause REC','REC'][value],'record',{value});
   }
   return [...presets().map(p=>({type:'preset',label:p.label,data:{id:p.id}})),...items];
 }
 function modal(html){
   const box=document.createElement('dialog');box.className='desk-dialog';box.innerHTML=html;document.body.append(box);box.onclose=()=>box.remove();box.showModal();return box;
 }
 function settings(){
   const a=hw.atem,r=hw.rode;
   const list=[...a.inputs,{id:'cut',name:'CUT'},{id:'auto',name:'AUTO'}];
   const channels=r.strips;
   const box=modal(`<h3>ATEM · ${t('Ракурси та гарячі клавіші','Angles and shortcuts')}</h3>
    ${list.map((i,j)=>`<div class="binding"><b>${esc(i.name)}</b><input id="cam${j}" maxlength="40" value="${esc(camera(i))}"><button class="learn" data-key="${esc(q(i.id)?.key||'')}">${esc(q(i.id)?.key||'⌨')}</button></div>`).join('')}
    <p class="hint">${t('Камери обираються в Preview. Backspace очищає клавішу.','Camera shortcuts select Preview. Backspace clears a key.')}</p>
    ${channels.length?'<h3>RØDE</h3>':''}
    ${channels.map((i,j)=>`<div class="binding"><b>${esc(i.name)}</b><input maxlength="40" id="ch${j}" value="${esc(chan(i))}"><input type="checkbox" id="show${j}" ${selected(i)?'checked':''}></div>`).join('')}
    <div class="studio-tools">${btn('save-desk',t('Зберегти','Save'),'primary')}${btn('cancel-desk','×')}</div>`);
   const keys=[...box.querySelectorAll('.learn')];
   for(const b of keys){
     b.onclick=()=>{b.textContent='…';b.focus()};
     b.onkeydown=e=>{
       if(['Shift','Alt','Control','Meta','Escape','Tab'].includes(e.key))return;
       e.preventDefault();e.stopPropagation();b.dataset.key=e.key==='Backspace'?'':(e.ctrlKey?'Ctrl+':'')+(e.altKey?'Alt+':'')+(e.shiftKey?'Shift+':'')+(e.metaKey?'Meta+':'')+e.code;b.textContent=b.dataset.key||'⌨';
     };
   }
   $('#cancel-desk').onclick=()=>box.close();
   $('#save-desk').onclick=()=>safe(async()=>{
     const inputs=list.map((i,j)=>({id:i.id,key:keys[j].dataset.key,name:$('#cam'+j).value.trim()||i.name}));
     const audio=channels.map((i,j)=>({id:i.index,name:$('#ch'+j).value.trim()||i.name,hidden:!$('#show'+j).checked}));
     await act('desk.save',{inputs:[...inputs,...cfg().inputs.filter(x=>!inputs.some(i=>i.id===x.id))],channels:[...audio,...cfg().channels.filter(x=>!audio.some(i=>i.id===x.id))]});
     box.close();paint();
   });
 }
 function preset(item){
   const choicesOfType=presets().filter(x=>x.type===item.type);
   const targets=pads().map((p,i)=>[i,(i+1)+' · '+(p.label||p.type)]);
   const box=modal(`<h3>${t('Пресети','Presets')} · ${esc(item.label)}</h3>
     <label>${t('Пресет','Preset')}<select id="pick-preset">${choices([['',t('Новий','New')],...choicesOfType.map(p=>[p.id,p.label])],'')}</select></label>
     ${item.type==='slate.set'?btn('preset-load',t('Відкрити в редакторі','Load into editor')):''}
     <input id="preset-name"  maxlength="50" value="${esc(item.label)}">
     <div class="studio-tools">${btn('preset-save',t('Зберегти','Save'),'primary')}${btn('preset-pin','＋ Quick Control')}${btn('preset-delete',t('Видалити','Delete'))}</div>
     <label>Quick Control<select id="pick-pad">${choices(targets,pads().findIndex(p=>resolve(p).type===item.type))}</select></label>
     <div class="studio-tools">${btn('pad-update',t('Оновити кнопку','Update button'))}${btn('preset-link',t('Прив’язати пресет','Link preset'))}${btn('preset-close','×')}</div>
     <p class="hint">${t('Оновлення кнопки копіює поточні поля. Прив’язана кнопка запускає останню збережену версію пресета.','Update copies the current form. Linked buttons run the latest saved preset.')}</p>`);
   const pick=$('#pick-preset'),name=$('#preset-name'),signature=JSON.stringify(pads());
   const update=()=>{name.value=presets().find(p=>p.id===pick.value)?.label||item.label;for(const id of ['preset-delete','preset-link','preset-pin','preset-load'])if($('#'+id))$('#'+id).disabled=!pick.value};
   update();pick.onchange=update;$('#preset-close').onclick=()=>box.close();
   if($('#preset-load'))$('#preset-load').onclick=()=>{
     const d=presets().find(p=>p.id===pick.value).data,f=$('#slate-form');
     for(const [key,value] of Object.entries({...d,minutes:Math.floor(d.seconds/60),seconds:d.seconds%60,asset:d.source,url:d.source,videoLayout:d.layout,youtubeLayout:d.layout,after:d.after?.source||'',afterSound:!!d.after?.audio})){
       const el=f.elements.namedItem(key);
       if(el)if(el.type==='checkbox')el.checked=!!value;else if(!['videoLayout','youtubeLayout'].includes(key)||key===d.background+'Layout')el.value=value;
     }
     f.dispatchEvent(new Event('change',{bubbles:true}));box.close();
   };
   $('#preset-save').onclick=()=>safe(async()=>{
     if(pick.value&&!confirm(t('Оновити пресет для всіх пов’язаних кнопок?','Update linked buttons?')))return;
     const label=name.value.trim();
     await act('preset.save',{...item,id:pick.value,label});
     const p=presets().find(p=>p.label===label);
     if(!pick.value)pick.add(new Option(label,p.id));pick.value=p.id;pick.selectedOptions[0].textContent=label;update();
   });
   $('#preset-delete').onclick=()=>safe(async()=>{if(confirm(t('Видалити пресет?','Delete preset?'))){await act('preset.delete',{id:pick.value});box.close()}});
   const link=()=>({type:'preset',data:{id:pick.value},label:presets().find(p=>p.id===pick.value).label});
   $('#preset-pin').onclick=()=>{box.close();onAdd(link())};
   const replace=linked=>safe(async()=>{
     if(signature!==JSON.stringify(pads()))throw Error('Quick Control · refresh');
     const index=+$('#pick-pad').value,p=pads()[index];
     if(p&&confirm(t('Замінити дію кнопки ','Replace action ')+(index+1)+'?')){
        const {type,data}=linked?link():item;
        await act('deck.save',{...p,index,type,data});box.close();toast('✓ Quick Control');
     }
   });
   $('#pad-update').onclick=()=>replace(false);$('#preset-link').onclick=()=>replace(true);
 }
 function build(o,options,caption){
   const root=$('#pad-extra');
   const extra=(a,i)=>{
     if(a.type==='atem'){
       const field={transition:['Frames','rate',1,250],tbar:['T-Bar','value',0,10000],still:['MP1','value',1,hw.atem.stillCount||64]}[a.data.action];
       if(field){
         const [label,key,min,max]=field;
         return `<label>${label}<input type="number" required min="${min}" max="${max}" data-atem="${i}" value="${+a.data[key]+(a.data.action==='still'?1:0)}"></label>`;
       }
     }
     const name=a.type==='obs.audio'?`<label>OBS<input required maxlength="200" data-obs="${i}" placeholder="${t('Джерело','Input name')}" value="${esc(a.data.inputName)}"></label>`:'';
     if(a.type==='rode'&&a.data.action==='restore')return '<small>'+esc(outputName(a.data.mix)+' · '+a.data.channels.map(x=>x.source+' '+Math.round(x.value*100)+'%'+(x.mute?' M':'')).join(', '))+'</small>';
     return name+(['obs.audio','rode'].includes(a.type)&&a.data.action==='level'?`<label>%<input data-val="${i}" type="number" min="0" max="100" value="${Math.round(a.data.value*100)}"></label> <label>ms<input data-ms="${i}" type="number" min="0" max="30000" value="${a.data.ms}"></label>`:'');
   };
   const include=a=>!['multi','delay','wait.slate'].includes(a.type);
   const steps=structuredClone(o.type==='multi'?o.data.steps:[o]);
   const choicesList=[{type:'delay',data:{ms:1000},label:t('Пауза','Delay')},{type:'wait.slate',data:{},label:t('Дочекатися відліку й ролика','Wait for countdown and opener')},
    ...pads().filter(include),...options.slice(1).filter(include)];
   function estimate(){
     if(o.type!=='multi')return;
     const plan=cuePlan(steps.map(resolve));
     $('#cue-estimate').textContent=t('Орієнтовний час','Estimated time')+' · '+seconds(plan.estimateMs);
     root.querySelectorAll('time').forEach((el,i)=>el.textContent='+'+seconds(plan.timeline[i].offset));
   }
   function draw(){
     root.innerHTML=o.type!=='multi'?extra(steps[0],0):`<output id="cue-estimate"></output><ol>${steps.map((a,i)=>`<li><div class="cue-step"><time></time><b>${esc(a.label||caption(a)||a.type)}</b>
       ${a.type==='delay'?`<label>ms<input type="number" min="50" max="3600000" data-ms="${i}" value="${a.data.ms}"></label>`:extra(a,i)}
       <button data-move="-1" data-i="${i}">↑</button><button data-move="1" data-i="${i}">↓</button><button data-move="0" data-i="${i}">×</button></div></li>`).join('')}</ol>
       <div class="studio-tools"><select id="cue-action">${choices(choicesList.map((a,i)=>[i,caption(a)||a.type]),0)}</select>${btn('cue-add','＋ '+t('Крок','Step'))}</div>`;
     estimate();
     root.oninput=e=>{const d=e.target.dataset;
       if(d.atem!=null){
         const action=steps[d.atem].data;
         action[action.action==='transition'?'rate':'value']=+e.target.value-(action.action==='still'?1:0);
       }
       if(d.obs!=null)steps[d.obs].data.inputName=e.target.value.trim();
       if(d.ms!=null)steps[d.ms].data.ms=+e.target.value;if(d.val!=null)steps[d.val].data.value=+e.target.value/100;estimate()};
     root.onclick=e=>{
       const d=e.target.dataset,i=+d.i,j=i+Number(d.move);
       if(e.target.id==='cue-add'&&steps.length<32){
         const a=choicesList[$('#cue-action').value];
         const cue=resolve(a);
         const wait=cue.type==='clip.take'||(cue.type==='slate.set'&&cue.data.visible&&cue.data.layout!=='full'&&cue.data.countdown);
         if(wait&&steps.length===31)return toast('Multi Action · 32',true);
         steps.push(structuredClone({type:a.type,data:a.data,label:caption(a)}));
         if(wait)steps.push(structuredClone(choicesList[1]));
       }else if(j>=0&&j<steps.length){const [a]=steps.splice(i,1);if(i!==j)steps.splice(j,0,a)}
       else return;draw();
     };
   }
   draw();return ()=>o.type==='multi'?{steps}:steps[0].data;
 }
 function danger(pad) {
   if (pad.type==='multi') return pad.data.steps.some(step=>danger(step));
   const action=resolve(pad);
   return ['scene.take','video.take','live.clear'].includes(action.type) ||
     ['ftb','program','record','macro','pip','restore','recording','streaming','tbar'].includes(action.data.action);
 }
 function drag(editing){
   const grid=$('#pad-grid');let start,suppress=false;
   const clear=()=>{grid.querySelectorAll('.target,.moving').forEach(b=>b.classList.remove('target','moving'));start=null};
   grid.onpointerdown=e=>{
     suppress=false;const b=e.target.closest('[data-pad]');if(!b||!editing()||!e.isPrimary||e.button!==0)return;
     start={x:e.clientX,y:e.clientY,index:+b.dataset.pad,revision:read().state.revision,b};
   };
   grid.onpointermove=e=>{
     if(!start||!e.isPrimary)return;
     if(!suppress&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<7)return;
     suppress=true;grid.setPointerCapture(e.pointerId);start.b.classList.add('moving');
     const b=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-pad]');
     grid.querySelector('.target')?.classList.remove('target');b?.classList.add('target');
     const scroller=grid.closest('section'),rect=scroller.getBoundingClientRect();
     if(e.clientY<rect.top+30)scroller.scrollTop-=14;else if(e.clientY>rect.bottom-30)scroller.scrollTop+=14;
   };
   grid.onpointerup=e=>{
     if(suppress&&start){
       const to=+grid.querySelector('.target')?.dataset.pad,{index,revision}=start;
       if(to>=0&&to!==index)safe(()=>act('deck.move',{index,to,revision}));
     }
     clear();
   };
   grid.onpointercancel=clear;
   grid.addEventListener('click',e=>{if(suppress){e.stopImmediatePropagation();e.preventDefault();suppress=false}},true);
 }
 function switcher(a){
   const cams=a.inputs.map(i=>[i.id,camera(i)]);
   const bus=(action,name)=>`<div class="bus bus-${action}"><small>${name}</small>${a.inputs.map(i=>`<button data-bus="${action}" data-input="${i.id}" title="${esc(q(i.id)?.key||'')}">${esc(camera(i))}</button>`).join('')}</div>`;
   return bus('program','PGM')+bus('preview','PVW')+`<div class="bus transitions">${['cut','auto'].map(k=>`<button data-bus="${k}" title="${esc(q(k)?.key||'')}">${esc(q(k)?.name||k.toUpperCase())}</button>`).join('')}</div>
    ${a.tbar!=null?`<div class="bus"><small>T-Bar</small><input id="tbar" aria-label="T-Bar" type="range" min="0" max="10000" value="${a.tbar}"><output id="tbar-value"></output></div>`:''}
    <output id="atem-feedback"></output>
    <details><summary>FX · PiP · KEY · REC</summary>
    ${a.styles?.length?`<div class="bus"><select id="trans">${choices(a.styles.map(i=>[i,transitionNames[i]]),a.style)}</select><input type="number" id="rate" value="${a.rates[a.style]||25}" min="1" max="250"><button data-bus="transition">✓</button></div>`:''}
    ${a.pip?`<div class="bus"><select id="pin-cam">${choices(cams,a.preview)}</select><select id="corner">${choices(corners.map((x,i)=>[i,x]),3)}</select><button data-bus="pip">PiP</button></div>`:''}
    <div class="bus">${['usk','dsk','ftb','recording','streaming'].filter(k=>a[k]!=null).map(k=>`<button data-bus="${k}">${k.toUpperCase()}</button>`).join('')}</div>
    ${a.stillCount?`<div class="bus"><input type="number" id="slot" min="1" max="${a.stillCount}" value="1"><button data-bus="still">MP1</button></div>`:''}
    ${a.macros?.length?`<div class="bus"><select id="macro-id">${choices(a.macros.map(m=>[m.id,m.name]))}</select><button data-bus="macro">Macro</button></div>`:''}
    ${a.audio?.length?`<div class="bus"><select id="fairlight">${choices(a.audio.map((x,i)=>[i,x.name+' · '+x.source]),0)}</select><output id="af-current"></output><select id="af"></select><button data-bus="audio">✓</button></div>`:''}</details>`;
 }
 function mixer(r){
   const midi=r.mode==='midi';
   return `<fieldset ${r.locked?'disabled':''}><div class="strips">${r.strips.filter(selected).map(x=>`<div class="strip"><b>${esc(chan(x))}</b>
    ${midi?'':`<input aria-label="${esc(chan(x))}" type="range" min="0" max="100" step="1" data-level="${x.index}" ${x.writable?'':'disabled'}><output></output>`}
    ${['mute','cue'].map(k=>`<button data-rode="${k}" data-input="${x.index}">${k==='mute'?'M':'L'}${midi?'+':''}</button>${midi?`<button data-rode="${k}" data-off="1" data-input="${x.index}">${k==='mute'?'M':'L'}−</button>`:''}`).join('')}</div>`).join('')}</div>
    ${midi?'':`<p class="hint">${t('Головний фейдер · лише покази. Повзунок змінює тільки відв’язаний Custom. M діє на весь канал, L — прослуховування.','Main fader · read only. Sliders change unlinked Custom sends. M mutes the whole channel, L listens.')}</p>
    <details><summary>Custom · ${esc(outputName(r.mix))} · ${t('Маршрутизація','Routing')}</summary>
    ${r.strips.filter(selected).map(x=>`<div class="bus"><b>${esc(chan(x))}</b><output data-fader="${x.index}"></output>
      ${x.linked===false?`<button data-rode="sendMute" data-input="${x.index}">Mute · ${esc(outputName(r.mix))}</button>`:''}
      ${x.canLink&&isHost&&!remote?`<button data-rode="link" data-input="${x.index}">${x.linked?t('Відв’язати','Unlink'):t('Прив’язати','Link')}</button>`:x.linked?'🔗':''}</div>`).join('')}
    ${!remote&&r.strips.some(x=>selected(x)&&x.writable&&x.linked===false)?btn('audio-preset',t('Зберегти підмікс як кнопку','Save submix as pad')):''}
    ${isHost&&!remote&&r.assignments?.length?`<h4>${t('Призначити джерело фейдеру · експериментально','Assign fader source · experimental')}</h4>
      <p class="hint">${t('Змінює канал на пристрої. Після зміни перевірте пульт і розблокуйте знову.','Changes desk routing. Verify the console before unlocking again.')}</p>
      <div class="bus"><select id="assign-strip">${choices(r.assignments.map((x,i)=>[i,(x.input+1)+' · '+(x.source||'—')]),0)}</select>
      <select id="assign-source">${choices(r.assignments[0].available.map(x=>[x.id,x.name]))}</select><button data-rode="assign">✓</button></div>`:''}</details>`}
    <details><summary>SMART ${midi?'':'· REC · MON'}</summary>
    <div class="bus"><select id="bank">${choices(Array.from({length:8},(_,i)=>[i,'Bank '+(i+1)]),r.bank)}</select><button data-rode="bank">✓</button></div>
    <div class="bus">${Array.from({length:8},(_,i)=>`<button data-rode="pad" data-input="${i}">${i+1}</button>`).join('')}</div>
    ${midi?'':`<div class="bus"><button data-rode="record" data-input="2">REC</button><button data-rode="record" data-input="1">Ⅱ</button><button data-rode="record" data-input="0">■</button><button data-rode="marker">⚑</button></div>
     <div class="bus"><button data-rode="monitorMute">MON</button><input data-level="monitor" type="range" min="0" max="100"><output></output></div>`}</details></fieldset>`;
 }
 const strip=i=>hw.rode.strips.find(x=>x.index===i);
 function handle(e){
   const {bus,rode,input,off}=e.target.dataset,i=Number(input),a=hw.atem,r=hw.rode;
   if(e.target.id==='audio-preset'){
     const channels=r.strips.filter(x=>selected(x)&&x.writable&&x.linked===false)
       .map(x=>({input:x.index,source:x.source,value:x.level,mute:x.sendMuted}));
     return onAdd({type:'rode',label:'Custom · '+outputName(r.mix),data:{action:'restore',mix:r.mix,channels}});
   }
   if(bus){
     const data={action:bus,input:i};
     if(['usk','dsk'].includes(bus))data.value=!a[bus];
     if(bus==='still')data.value=+$('#slot').value-1;
     if(bus==='macro')data.value=+$('#macro-id').value;
     if(['recording','streaming'].includes(bus))data.value=e.target.dataset.start==='1';
     if(bus==='pip')Object.assign(data,{input:+$('#pin-cam').value,corner:+$('#corner').value});
     if(bus==='transition')Object.assign(data,{style:+$('#trans').value,rate:+$('#rate').value});
     if(bus==='audio'){const x=a.audio[$('#fairlight').value];Object.assign(data,{input:x.index,source:x.source,value:+$('#af').value})}
     send('atem',data);
   }else if(rode){
     if(rode==='assign'){
       const slot=r.assignments[$('#assign-strip').value];
       return send('rode',{action:rode,input:slot.input,source:slot.source,value:$('#assign-source').value});
     }
     const x=strip(i);
     if(['sendMute','link'].includes(rode))return send('rode',{action:rode,input:i,mix:r.mix,source:x.source,value:rode==='link'?!x.linked:!x.sendMuted});
     const value=rode==='bank'?+$('#bank').value:rode==='record'?i:rode==='monitorMute'?!r.monitorMute:r.mode==='midi'?!off:!(rode==='mute'?x?.muted:x?.cued);
     send('rode',{action:rode,input:i,value,source:x?.source});
   }
 }
 function paint(){
   const a=hw.atem,r=hw.rode,s=hw.sequence,root=$('#hardware');
   const connection=status=>({off:t('Вимкнено','Off'),ready:t('Підключено','Connected'),connecting:t('Підключення…','Connecting…'),error:t('Помилка','Error')})[status]||status;
   if($('#atem-status')){
     $('#atem-status').textContent=[connection(a.status),a.model,a.ip,a.error,a.retrying?"↻":""].filter(Boolean).join(' · ');
     $('#rode-status').textContent=[connection(r.status),r.mode,r.firmware,r.error,r.retrying?'↻':'',r.locked?'🔒':''].filter(Boolean).join(' · ');
     $('#obs-link').textContent=hw.obs?'● ON':hw.obsError||'OFF';
     if($('#obs-state')&&!$('#obs-form [type=submit]')?.disabled)
       $('#obs-state').textContent=hw.obs?t('OBS підключено','OBS connected'):hw.obsError?'':t('OBS не підключено','OBS disconnected');
     if($('#rode-lock')){$('#rode-lock').disabled=r.status!=='ready';$('#rode-lock').textContent=r.locked?'🔒 '+t('Розблокувати','Unlock'):'🔓 '+t('Заблокувати','Lock')}
   }
   if(!root)return;
   const health=$('#device-health');
   if(health){
     const status=x=>x.retrying?t('повтор…','retrying…'):x.status==='error'?t('немає зв’язку','offline'):
       x.status==='ready'?'✓':x.status==='connecting'?'…':'—';
     health.textContent=['OBS '+(hw.obs?'✓':hw.obsError?'!':'—'),'ATEM '+status(a),
       'RØDE '+status(r)+(r.status==='ready'&&r.locked?' 🔒':'')].join('   ·   ');
     health.classList.toggle('warning',!!hw.obsError||[a,r].some(x=>x.status==='error'));
   }
   const seq=$('#running');
   seq.hidden=!s.timeline&&!s.running&&!s.error;
   const row=s.timeline?.[s.step-1];
   if(row){
     const current=row.label||row.type;
     const remain=s.running&&row.ms?seconds(Math.max(0,row.startedAt+row.ms-hw.now)):'';
     seq.firstElementChild.textContent=[s.label,s.step+'/'+s.total,current,remain,s.error||(s.running?'▶':'✓')].filter(Boolean).join(' · ');
     const details=seq.querySelector('details');
     details.querySelector('summary').textContent=t('Шкала часу','Timeline')+' · ≈ '+seconds(s.estimateMs);
     const sequenceKey = [s.startedAt,s.step,s.endedAt,s.error,row.ms].join('/');
     if (details.dataset.sequence !== sequenceKey) {
       details.dataset.sequence=sequenceKey;
       details.querySelector('ol').innerHTML=s.timeline.map(x=>`<li class="${x.status}"><time>+${seconds(x.offset)}</time> ${({running:'▶',pending:'○',done:'✓',cancelled:'■',failed:'!',skipped:'—'})[x.status]} ${esc(x.label||x.type)} ${esc(x.error||'')}</li>`).join('');
     }
   }else
   seq.firstElementChild.textContent=[s.label,s.step?s.step+'/'+s.total:'',s.error].filter(Boolean).join(' · ');
   seq.classList.toggle('failed',!!s.error);
   $('#cue-stop').textContent=s.running?t('■ Стоп','■ Stop'):'×';
   $('#cue-stop').setAttribute('aria-label',s.running?t('Зупинити сценарій','Stop sequence'):t('Закрити','Dismiss'));
   const showA=a.status==='ready'&&(remote||localStorage.qa!=='0'),showR=r.status==='ready'&&(remote||localStorage.qr!=='0');
   const sig=JSON.stringify([showA,showR,cfg(),a.inputs,a.styles,a.pip,a.macros,a.stillCount,[a.ftb,a.usk,a.dsk,a.recording,a.streaming,a.tbar].map(x=>x!=null),a.audio?.map(x=>[x.source,x.index,x.name,x.options]),r.mode,r.mix,r.locked,r.assignments,r.strips.map(x=>[x.name,x.writable,x.source,x.linked,x.canLink])]);
   if(sig!==signature){
     const open=new Set([...root.querySelectorAll('details[open]')].map(el=>el.querySelector('summary').textContent));
     signature=sig;root.innerHTML=(showA?'<article><b>ATEM</b>'+switcher(a)+'</article>':'')+(showR?'<article><b>RØDE · '+(r.locked?'🔒 ':'')+esc(r.mode==='midi'?'MIDI':'Custom · '+outputName(r.mix))+'</b>'+mixer(r)+'</article>':'');
     for(const detail of root.querySelectorAll('details'))detail.open=open.has(detail.querySelector('summary').textContent);
     root.hidden=!showA&&!showR;root.classList.toggle('dual',showA&&showR);
     if($('#fairlight')){
       const select=$('#fairlight');
       select.onchange=()=>{
         const x=hw.atem.audio[select.value];
         $('#af').innerHTML=choices(x.options.map(i=>[i,audioModes[i]]),x.mode);
       };
       select.onchange();
     }
     if($('#trans')){
       $('#trans').onchange=e=>{
         e.target.dataset.editing='1';
         $('#rate').value=hw.atem.rates[+e.target.value]||25;
       };
       $('#rate').oninput=()=>$('#trans').dataset.editing='1';
     }
   }
   for(const b of root.querySelectorAll('[data-bus]')){
     const k=b.dataset.bus;
     if(k==='recording'||k==='streaming'){
       const rec=k==='recording',idle=a[k]===(rec?0:1),live=a[k]===(rec?1:4);
       b.disabled=!(idle||live||!rec&&a[k]===2)||(rec&&idle&&a.recordError!==2);
       b.classList.toggle('lit',live);
       b.dataset.start=idle?'1':'0';
       b.textContent=(idle?'▶ ':b.disabled?'… ':'■ ')+(rec?'REC':'STREAM');
       continue;
     }
     b.classList.toggle('tally',!!a.tally?.[k]?.includes(+b.dataset.input));
     b.classList.toggle('lit',b.dataset.input!=null?a[k]===+b.dataset.input:a[k]===true);
   }
   const style=$('#trans'), rate=$('#rate');
   if(style && a.styles.includes(a.style) && document.activeElement!==rate && document.activeElement!==style){
     if (+style.value===a.style && +rate.value===a.rates[a.style]) delete style.dataset.editing;
     if (!style.dataset.editing) {
       style.value=a.style;
       rate.value=a.rates[a.style];
     }
   }
   if($('#tbar')&&dragging!==$('#tbar')){
     $('#tbar').value=a.tbar;$('#tbar-value').textContent=Math.round(a.tbar/100)+'%';
   }
   if($('#atem-feedback'))$('#atem-feedback').textContent=[
     a.model,a.rates?.[a.style]&&transitionNames[a.style]+' '+a.rates[a.style]+'f',
     a.transitioning?'↔':'',a.macro!=null?'Macro '+(a.macro+1):'',
     a.recording===1?'● REC':'',a.streaming===4?'● LIVE':a.streaming===2?'… STREAM':'',
     a.recordError!=null&&a.recordError!==2?t('Перевірте диск','Check disk')+' ('+a.recordError+')':'',
     a.streamError?'Stream ⚠ '+a.streamError:''
   ].filter(Boolean).join(' · ');
   if($('#af-current'))$('#af-current').textContent=audioModes[a.audio[$('#fairlight').value].mode]||'—';
   for(const el of root.querySelectorAll('[data-fader]')){
     const fader=strip(+el.dataset.fader)?.fader;
     el.textContent='Main '+(Number.isFinite(fader)?Math.round(fader*100)+'%':'—');
   }
   for(const b of root.querySelectorAll('[data-rode]')){
     const k=b.dataset.rode,i=+b.dataset.input;
     b.classList.toggle('lit',!!({sendMute:strip(i)?.sendMuted,mute:strip(i)?.muted,cue:strip(i)?.cued,monitorMute:r.monitorMute,record:r.record===i&&i===2})[k]);
   }
   for(const f of root.querySelectorAll('[data-level]')){
     if(f===dragging)continue;
     const x=strip(+f.dataset.level);
     f.value=Math.round(100*(x?.level??r.monitor??0));
     f.nextElementSibling.textContent=(f.disabled?'🔒':x?.sendMuted?'M ':'')+f.value+'%';
   }
   for(const b of document.querySelectorAll('[data-pad]')){
     const p=pads()[b.dataset.pad];
     if(p?.type==='atem'){
       const {action,input,value,source}=p.data;
       const lit=['program','preview'].includes(action)?a[action]===input:
         action==='audio'?a.audio?.some(x=>x.index===input&&x.source===source&&x.mode===value):
         action==='macro'?a.macro===value:action==='transition'?a.style===p.data.style&&a.rates?.[a.style]===p.data.rate:
         action==='recording'?a.recording===(value?1:0):action==='streaming'?a.streaming===(value?4:1):
         action==='ftb'?a.ftb:typeof value==='boolean'&&a[action]===value;
       b.classList.toggle('active',a.status==='ready'&&!!lit);
     }
     if(p?.type==='rode'){
       const x=strip(p.data.input),key={mute:'muted',cue:'cued',sendMute:'sendMuted'}[p.data.action];
       b.classList.toggle('active',!!(key&&x&&x.source===p.data.source&&x[key]===p.data.value&&(key!=='sendMuted'||r.mix===p.data.mix)));
     }
     if(p?.type==='multi')b.classList.toggle('active',s.running&&s.index===+b.dataset.pad&&s.deckVersion===read().state.deckVersion);
   }
 }
 let busy=false;
 async function poll(){
   clearTimeout(timer);
   if(busy||read().meta?.demo||!read().state||$('#app').hidden)return;
   const gen=generation;
   busy=true;
   try{
     if(!document.hidden){
       const data=await request('/api/desk');
       if(gen===generation){
         $('#hardware')?.classList.remove('offline');
         hw=data;paint();
       }
     }
   }catch{
     if(gen===generation&&$('#hardware')){
       $('#hardware').classList.add('offline');
       if($('#device-health')){
         $('#device-health').textContent=t('Сервер не відповідає. Перевірте мережу.','Server unavailable. Check network.');
         $('#device-health').classList.add('warning');
       }
     }
   }
   finally{busy=false;if($('#hardware')||$('#atem-status'))timer=setTimeout(poll,document.hidden?2000:450)}
 }
 let onAdd;
 function enter(tab,add,editing){
   onAdd=add;generation++;clearTimeout(timer);signature='';$('#hardware')?.remove();
   if(tab==='connect'&&!read().meta.demo){connect();poll()}
   if(tab!=='quick')return;
   if(read().meta.demo){
     $('#new-multi').hidden=$('#desk-settings').hidden=true;
     $('.deck-panels').style.setProperty('display','none','important');
   }
   const panel=$('.desk>section:last-child');
   if(!read().meta.demo)$('#pad-grid').before(Object.assign(document.createElement('output'),{id:'device-health'}));
   panel.insertAdjacentHTML('afterbegin','<div id="hardware" hidden></div>');
   const root=$('#hardware');
   $('#pad-grid').before(Object.assign(document.createElement('div'),{id:'running',hidden:true,innerHTML:'<span></span>'+btn('cue-stop','■ Stop')+'<details><summary></summary><ol></ol></details>'}));
   $('#cue-stop').onclick=()=>safe(async()=>{await request('/api/sequence/stop',{});poll()});
   drag(editing);
   const size=$('#pad-size');size.value=localStorage.padSize||'M';
   size.onchange=()=>document.body.dataset.padsize=localStorage.padSize=size.value;size.onchange();
   $('#desk-settings').onclick=settings;
   for(const [id,key] of [['toggle-a','qa'],['toggle-r','qr']]){
     const b=$('#'+id);
     const sync=()=>{
       const visible=localStorage[key]!=='0';
       b.classList.toggle('primary',visible);
       b.setAttribute('aria-pressed',String(visible));
     };
     sync();
     b.onclick=()=>{localStorage[key]=localStorage[key]==='0'?'1':'0';sync();paint()};
   }
   for(const [id,key,title] of [['desk-place','hardwareLeft',t('Пульт ліворуч','Hardware on left')],['desk-stack','hardwareStack',t('Панелі одна під одною','Stack hardware panels')]]){
     const button=$('#'+id);
     const update=()=>{
       const on=localStorage[key]==='1';
       document.body.classList.toggle(key,on);
       button.setAttribute('aria-pressed',String(on));
       button.classList.toggle('primary',on);
     };
     button.title=title;button.setAttribute('aria-label',title);update();
     button.onclick=()=>{localStorage[key]=localStorage[key]==='1'?'0':'1';update()};
   }
   const split=$('#deck-split');
   split.value=+localStorage.deckSplit||58;
   split.oninput=()=>{localStorage.deckSplit=split.value;document.body.style.setProperty('--deck-split',split.value+'%')};split.oninput();
   root.onclick=handle;
   const last=new Map();
   const pending=new Map();
   async function flush(id,data){
     const active=pending.has(id);pending.set(id,data);
     if(active)return;
     try{
       do{const value=pending.get(id);pending.set(id,null);await request(id==='tbar'?'/api/atem':'/api/rode',value)}while(pending.get(id)&&root.isConnected);
     }finally{pending.delete(id)}
   }
   const move=(e,commit)=>{
     const f=e.target,id=f.dataset.level;
     if(f.id==='tbar'){
       dragging=commit?false:f;
       $('#tbar-value').textContent=Math.round(+f.value/100)+'%';
       if(!commit&&Date.now()-last.get('tbar')<70)return;
       last.set('tbar',Date.now());
       return safe(()=>flush('tbar',{action:'tbar',value:+f.value}));
     }
     if(!id)return;
     dragging=commit?false:f;f.nextElementSibling.textContent=f.value+'%';
     if(!commit&&Date.now()-last.get(id)<90)return;
     last.set(id,Date.now());
     const data={action:id==='monitor'?'monitor':'level',input:+id,value:f.value/100,mix:hw.rode.mix,source:strip(+id)?.source};
     safe(()=>flush(id,data));
   };
   root.oninput=e=>move(e,false);root.onchange=e=>move(e,true);
   root.onpointercancel=()=>{dragging=false};
   root.onfocusout=e=>{if(e.target===dragging)dragging=false};
   root.ondblclick=e=>{if(!e.target.disabled&&e.target.dataset.level&&e.target.dataset.level!=='monitor'){e.target.value=71;move(e,true)}};
   if(remote){
     $('#remote-full').onclick=()=>expand(document.documentElement);
     let lock;
     const wake=async()=>{if(!document.hidden&&navigator.wakeLock&&(!lock||lock.released))try{lock=await navigator.wakeLock.request('screen')}catch{}};
     document.onvisibilitychange=wake;wake();
   }
   paint();poll();
 }
 return {enter,build,options,preset,hotkey,danger,resolve,poll};
}
