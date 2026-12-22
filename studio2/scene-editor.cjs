// Included in the sandboxed panel preload. Keep capture IDs on the desktop.
function installSceneEditor({input,refresh,t,message,proof,call}){
  const style=document.createElement('style');
  style.textContent=[
    '#vs{display:grid;gap:10px;padding-bottom:16px;border-bottom:1px solid var(--border);margin-bottom:16px}',
    '#vs .vs-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
    '#vs :is(input,select,button){width:auto;font-size:12px;min-width:0;margin:0;height:32px;padding:5px 8px}',
    '#vs .vs-row :is(input,select){flex:1 1 125px;max-width:100%}',
    '#vs .vs-body{display:grid;grid-template-columns:minmax(180px,1fr) minmax(240px,2fr);gap:12px}',
    '#vs .vs-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(78px,1fr));gap:6px}',
    '#vs .vs-grid label{margin:0;min-width:0;display:grid;gap:4px;color:var(--muted)}',
    '#vs .vs-grid input{width:100%}#vs button:disabled{opacity:.45}',
    '#vs .vs-layer{display:block;width:100%;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-bottom:4px}',
    '#vs .vs-active{border-color:var(--accent);color:var(--accent)}',
    '#vs .vs-stack{max-height:200px;overflow:auto;margin-bottom:6px}',
    '#vs .vs-note{font-size:12px;color:var(--muted)}#vs .vs-error{color:var(--red)}',
    '.rehearsal:has(#vs-box) #proof-status{display:none}',
    '#vs-status{font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#vs-box{position:absolute;inset:0;margin:auto;z-index:5;touch-action:none;cursor:move}',
    '@media(max-width:1150px){#vs .vs-body{grid-template-columns:1fr}}'
  ].join('\n');
  document.head.append(style);
  function node(tag,parent,cls='',text=''){
    const n=document.createElement(tag);
    n.className=cls;n.textContent=text;parent.append(n);
    return n;
  }
  function button(parent,title,fn,cls=''){
    const b=node('button',parent,cls,title);
    b.type='button';
    b.onclick=async()=>{
      try{await fn()}catch(e){notice(e.message,true)}
    };
    return b;
  }
  const row=parent=>node('div',parent,'vs-row');
  const root=document.createElement('section');
  root.id='vs';
  root.addEventListener('input',e=>e.stopPropagation());
  const topTake=document.getElementById('lc-take');
  const direct=topTake.onclick,caption=topTake.textContent;
  function enableTake(enabled){
    take.disabled=topTake.disabled=!enabled;
  }
  const header=row(root);
  node('strong',header,'',t('Відеосцени','Video scenes'));
  const saved=node('select',header);
  saved.setAttribute('aria-label',t('Збережені відеосцени','Saved video scenes'));
  const note=node('div',root,'vs-note');
  const body=node('div',root);
  const status=document.createElement('span');
  status.id='vs-status';
  const box=document.createElement('canvas');
  box.id='vs-box';box.width=1920;box.height=1080;
  const ctx=box.getContext('2d');
  let catalog,scene,index=-1,active=false,changed=false,timer,serial=0,drag,mount=0;
  const fields=new Map();
  const selected=()=>scene?.layers[index];
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const radians=l=>l.angle*Math.PI/180;
  const units=l=>scene.layers.filter(v=>v===l||l.group&&v.group===l.group);
  function notice(text,error=false){
    note.textContent=text;
    note.className=error?'vs-note vs-error':'vs-note';
  }
  function choices(){
    saved.replaceChildren(new Option(t('Вибери сцену','Select scene'),''));
    for(const s of catalog.scenes)saved.add(new Option(s.name,s.id));
    saved.value=scene?.id||'';
  }
  function exit(){
    topTake.onclick=direct;topTake.textContent=caption;topTake.disabled=false;
    input.disabled=false;
    active=false;drag=null;serial++;clearTimeout(timer);
    status.remove();box.remove();body.replaceChildren();
    void call('rehearse-video',null).catch(()=>{});
  }
  function outline(){
    ctx.clearRect(0,0,1920,1080);
    const l=selected();
    if(!l||l.hidden)return;
    const k=1920/Math.max(1,box.clientWidth);
    for(const v of units(l)){
      if(v.hidden)continue;
      ctx.save();ctx.translate(v.x+v.w/2,v.y+v.h/2);ctx.rotate(radians(v));
      ctx.strokeStyle=v.locked?'#ffbc68':'#b6ff79';ctx.lineWidth=2*k;
      ctx.setLineDash(v===l?[]:[5*k,4*k]);
      ctx.strokeRect(-v.w/2,-v.h/2,v.w,v.h);
      if(!v.locked&&v===l){
        ctx.fillStyle='#b6ff79';
        ctx.fillRect(v.w/2-6*k,v.h/2-6*k,12*k,12*k);
      }
      ctx.restore();
    }
  }
  function resize(){
    const r=proof.parentElement.getBoundingClientRect();
    const w=Math.min(r.width,r.height*16/9);
    box.style.width=w+'px';box.style.height=w*9/16+'px';
    outline();
  }
  new ResizeObserver(resize).observe(proof.parentElement);
  function preview(edit=true){
    if(!active)return;
    if(edit)changed=true;
    status.textContent=(scene.name||t('Нова сцена','New scene'))+(changed?' *':'')+' · '+t('Репетиція','Rehearsal');
    if(!status.isConnected)document.getElementById('proof-status').after(status);
    outline();
    const version=++serial;
    clearTimeout(timer);
    enableTake(false);
    if(!scene.layers.length){
      void call('rehearse-video',null).catch(()=>{});
      return notice(t('Додай джерело нижче','Add a source below'));
    }
    timer=setTimeout(async()=>{
      try{
        await call('rehearse-video',{...scene,name:scene.name.trim()||'Preview'});
        if(version!==serial)return;
        enableTake(true);
        notice(t('Репетиція · перетягуй шар або його нижній правий кут','Rehearsal · drag a layer or its bottom-right handle'));
      }catch(e){if(version===serial)notice(e.message,true)}
    },24);
  }
  function discard(){return !changed||confirm(t('Відкинути незбережені зміни?','Discard unsaved edits?'))}
  function authorize(layers){
    const displays=layers.filter(l=>l.kind==='display'&&!l.hidden);
    if(!displays.length)return true;
    for(const l of displays)if(![...input.options].some(o=>o.value==='display:'+l.id)){
      notice(t('Джерело недоступне. Вибери вікно знову.','Source missing. Select the window again.'),true);
      return false;
    }
    return confirm(t('Дозволити показ цих джерел і перемикання з пульта до закриття програми?','Allow these displays and remote switching until exit?')+'\n'+
      displays.map(l=>[...input.options].find(o=>o.value==='display:'+l.id).text).join('\n'));
  }
  let stack,inspector,take;
  function open(data){
    scene=structuredClone(data);
    index=scene.layers.length-1;changed=false;active=true;
    choices();body.replaceChildren();
    proof.parentElement.append(box);resize();
    const bar=row(body);
    const name=node('input',bar);
    name.placeholder=t('Назва сцени','Scene name');name.maxLength=80;name.value=scene.name;
    name.oninput=()=>{scene.name=name.value;preview()};
    const transition=node('select',bar);
    for(const [id,title] of [['cut',t('Склейка','Cut')],['fade',t('Згасання','Fade')],['wipe',t('Шторка','Wipe')]])
      transition.add(new Option(title,id));
    transition.value=scene.transition;
    const duration=node('input',bar);
    duration.type='number';duration.min=100;duration.max=3000;duration.step=50;
    duration.value=scene.duration;duration.title=t('Тривалість, мс','Duration, ms');
    duration.style.cssText='flex:0 0 74px';
    node('span',bar,'','ms');
    duration.disabled=scene.transition==='cut';
    transition.onchange=()=>{scene.transition=transition.value;duration.disabled=transition.value==='cut';changed=true};
    duration.onchange=()=>{duration.value=scene.duration=clamp(+duration.value,100,3000);changed=true};
    async function save(copy){
      const current=scene;
      if(!scene.layers.length||!scene.name.trim())return notice(t('Вкажи назву і додай джерело','Name the scene and add a source'),true);
      const snapshot=JSON.stringify(scene);
      const result=await call('save-scene',{project:catalog.project,id:copy?'':scene.id,scene});
      if(scene!==current)return;
      catalog=result;
      changed=JSON.stringify(scene)!==snapshot;
      if(copy||!scene.id)scene.id=result.scenes.at(-1).id;
      choices();
      if(!changed)status.textContent=scene.name+' · '+t('Репетиція','Rehearsal');
      notice(t('Збережено · доступно в Quick Control','Saved · available in Quick Control'));
    }
    button(bar,t('Зберегти','Save'),()=>save(false));
    button(bar,t('Як нову','Save as new'),()=>save(true));
    take=button(bar,t('В ефір →','Take →'),async()=>{
      if(!active||!scene.layers.length)return;
      await call('take-video',{...scene,name:scene.name.trim()||'Video'});
      message(scene.name||'Video');
    },'primary');
    input.disabled=true;
    topTake.textContent=t('Сцену в ефір →','Take scene →');
    topTake.onclick=()=>take.click();
    const tools=row(body);
    tools.style.margin='10px 0';
    const picker=node('select',tools);
    picker.setAttribute('aria-label',t('Нове джерело','New source'));
    function fill(){
      const prior=picker.value;
      picker.replaceChildren(...[...input.options].map(o=>o.cloneNode(true)));
      if([...picker.options].some(o=>o.value===prior))picker.value=prior;
    }
    fill();
    button(tools,'↻',async()=>{await refresh();fill()});
    function source(){
      const value=picker.value,sep=value.indexOf(':');
      if(sep<0)throw Error(t('Онови джерела','Refresh inputs'));
      return {kind:value.slice(0,sep),id:value.slice(sep+1),label:picker.selectedOptions[0].text.slice(0,512)};
    }
    button(tools,t('+ Джерело','+ Source'),()=>{
      const item=source();
      if(!authorize([item]))return;
      const size=scene.layers.length?{x:1250,y:680,w:608,h:342}:{x:0,y:0,w:1920,h:1080};
      index=scene.layers.push({...item,...size,angle:0,group:'',hidden:false,locked:false,
        left:0,right:0,top:0,bottom:0,fit:'contain',brightness:100,contrast:100,saturation:100,blur:0,opacity:100})-1;
      redraw();preview();
    });
    button(tools,t('Замінити','Replace'),()=>{
      const l=selected();
      if(!l||l.locked)return;
      const item=source();
      if(authorize([item])){Object.assign(l,item);redraw();preview()}
    });
    button(tools,t('Закрити','Close'),()=>{if(discard()){exit();scene=null;changed=false;choices();notice('')}});
    const grid=node('div',body,'vs-body');
    stack=node('div',grid);
    inspector=node('div',grid);
    redraw();preview(false);
  }
  function sync(){for(const [k,field] of fields)field.value=selected()[k]}
  function move(l,x,y){
    const group=units(l);
    if(group.some(v=>v.locked))return;
    let dx=x-l.x,dy=y-l.y;
    for(const v of group){
      dx=clamp(dx,-5760-v.x,5760-v.x);
      dy=clamp(dy,-3240-v.y,3240-v.y);
    }
    for(const v of group){v.x+=dx;v.y+=dy}
  }
  function redraw(){
    stack.replaceChildren();inspector.replaceChildren();fields.clear();
    const list=node('div',stack,'vs-stack');
    for(let i=scene.layers.length-1;i>=0;i--){
      const v=scene.layers[i];
      const label=(v.locked?'🔒 ':'')+(v.hidden?'○ ':'')+(v.group?'['+v.group+'] ':'')+v.label;
      button(list,label,()=>{index=i;redraw()},'vs-layer'+(i===index?' vs-active':'')).title=label;
    }
    outline();
    const l=selected();
    if(!l)return;
    const actions=row(stack);
    function change(fn){fn();redraw();preview()}
    function reorder(delta){
      const next=index+delta;
      if(!scene.layers[next]||scene.layers[next].locked)return;
      change(()=>{scene.layers.splice(index,1);scene.layers.splice(next,0,l);index=next});
    }
    button(actions,'↑',()=>reorder(1)).disabled=l.locked||index===scene.layers.length-1;
    button(actions,'↓',()=>reorder(-1)).disabled=l.locked||!index;
    button(actions,l.locked?t('Відкріпити','Unlock'):t('Закріпити','Lock'),()=>change(()=>l.locked=!l.locked));
    button(actions,l.hidden?t('Показати','Show'):t('Сховати','Hide'),()=>{
      if(!l.hidden||authorize([{...l,hidden:false}]))change(()=>l.hidden=!l.hidden);
    }).disabled=l.locked;
    button(actions,t('Видалити шар','Remove layer'),()=>change(()=>{
      scene.layers.splice(index,1);index=Math.min(index,scene.layers.length-1);
    })).disabled=l.locked;
    const group=node('input',actions);
    group.maxLength=40;group.value=l.group;group.disabled=l.locked;
    group.placeholder=t('Група для руху','Move group');
    group.title=t('Однакові назви об’єднують шари для переміщення','Layers with matching names move together');
    group.onchange=()=>change(()=>l.group=group.value.trim());
    button(actions,t('На весь кадр','Full frame'),()=>change(()=>Object.assign(l,{x:0,y:0,w:1920,h:1080,angle:0}))).disabled=l.locked;
    button(actions,l.fit==='stretch'?t('Вписати','Contain'):t('Розтягнути','Stretch'),()=>change(()=>l.fit=l.fit==='stretch'?'contain':'stretch')).disabled=l.locked;
    function grid(title,settings){
      node('div',inspector,'vs-note',title);
      const grid=node('div',inspector,'vs-grid');
      for(const [k,text,min,max,opposite] of settings){
        const n=node('input',node('label',grid,'',text));
        n.type='number';n.min=min;n.max=max;n.value=l[k];n.disabled=l.locked;n.dataset.field=k;
        fields.set(k,n);
        n.onchange=()=>{
          const value=clamp(Math.round(+n.value),min,opposite?99-l[opposite]:max);
          if(k==='x'||k==='y')move(l,k==='x'?value:l.x,k==='y'?value:l.y);
          else l[k]=value;
          sync();preview();
        };
      }
    }
    grid(t('Положення та розмір · px','Position and size · px'),[
      ['x','X',-5760,5760],['y','Y',-3240,3240],['w',t('Ширина','Width'),8,5760],['h',t('Висота','Height'),8,3240],['angle','°',-180,180]]);
    grid(t('Обрізання · %','Crop · %'),[
      ['left',t('Зліва','Left'),0,99,'right'],['right',t('Справа','Right'),0,99,'left'],['top',t('Зверху','Top'),0,99,'bottom'],['bottom',t('Знизу','Bottom'),0,99,'top']]);
    grid(t('Фільтри','Filters'),[
      ['opacity',t('Видимість %','Opacity %'),0,100],['brightness',t('Яскравість','Brightness'),0,200],
      ['contrast',t('Контраст','Contrast'),0,200],['saturation',t('Насиченість','Saturation'),0,200],['blur',t('Розмиття','Blur'),0,30]]);
  }
  function point(e){
    const r=box.getBoundingClientRect();
    return {x:(e.clientX-r.left)*1920/r.width,y:(e.clientY-r.top)*1080/r.height};
  }
  function local(p,l){
    const a=radians(l),x=p.x-l.x-l.w/2,y=p.y-l.y-l.h/2;
    return {x:x*Math.cos(a)+y*Math.sin(a),y:y*Math.cos(a)-x*Math.sin(a)};
  }
  box.onpointerdown=e=>{
    if(e.button!==0||drag)return;
    const p=point(e),k=1920/box.clientWidth;
    let l=selected(),scale=false;
    if(l&&!l.hidden&&!l.locked){
      const q=local(p,l);
      scale=Math.abs(q.x-l.w/2)<12*k&&Math.abs(q.y-l.h/2)<12*k;
    }
    if(!scale){
      const i=scene.layers.findLastIndex(v=>{
        const q=local(p,v);
        return !v.hidden&&!v.locked&&Math.abs(q.x)<=v.w/2&&Math.abs(q.y)<=v.h/2;
      });
      if(i<0)return;
      index=i;l=selected();redraw();
    }
    box.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,p,scale,start:{...l}};
  };
  box.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const l=selected(),s=drag.start,p=point(e);
    const dx=p.x-drag.p.x,dy=p.y-drag.p.y;
    if(drag.scale){
      const a=radians(s),c=Math.cos(a),b=Math.sin(a);
      const dw=clamp(Math.round(s.w+dx*c+dy*b),8,5760)-s.w;
      const dh=clamp(Math.round(s.h+dy*c-dx*b),8,3240)-s.h;
      l.w=s.w+dw;l.h=s.h+dh;
      l.x=clamp(Math.round(s.x+(dw*c-dh*b-dw)/2),-5760,5760);
      l.y=clamp(Math.round(s.y+(dw*b+dh*c-dh)/2),-3240,3240);
    }else move(l,Math.round(s.x+dx),Math.round(s.y+dy));
    sync();preview();
  };
  box.onlostpointercapture=()=>{drag=null};
  saved.onchange=()=>{
    const next=catalog.scenes.find(s=>s.id===saved.value);
    if(next&&discard()&&authorize(next.layers))open(next);
    else choices();
  };
  button(header,t('+ Відеосцена','+ Video scene'),()=>{
    if(catalog&&discard())open({name:'',layers:[],transition:'cut',duration:400});
  });
  button(header,t('Видалити сцену','Delete scene'),async()=>{
    if(!scene?.id||!confirm(t('Видалити сцену? Перепризнач її кнопки Quick Control.','Delete scene? Reassign its Quick Control pads.')))return;
    catalog=await call('delete-scene',{project:catalog.project,id:scene.id});
    exit();scene=null;changed=false;choices();notice('');
  });
  async function mountEditor(){
    const version=++mount;
    if(document.body.dataset.workspace!=='scenes'){
      if(active)exit();
      return;
    }
    const editor=document.getElementById('editor');
    if(!editor||root.isConnected)return;
    if(active)exit();
    editor.prepend(root);
    const next=await call('scenes');
    if(version!==mount||!root.isConnected)return;
    if(catalog?.project!==next.project){scene=null;changed=false}
    catalog=next;
    choices();
    notice(t('Обери відеосцену або створи нову. Графіка керується окремо нижче.','Choose or create a video scene. Graphics are managed separately below.'));
    if(scene&&changed&&authorize(scene.layers)){open(scene);changed=true}
    else{scene=null;changed=false;choices()}
  }
  const mountNow=()=>mountEditor().catch(e=>notice(e.message,true));
  new MutationObserver(mountNow).observe(document.body,{attributes:true,attributeFilter:['data-workspace']});
  mountNow();
}
