import { tr } from './locale.js?v=de374aa90e34';
export const sizes=['1280x720','1920x1080','2560x1440','3840x2160','1080x1920','720x1280','1080x1080'];
export const backgrounds={
  aurora:tr("Полярне сяйво"),waves:tr("Шовкові хвилі"),orbit:tr("Орбіти"),eclipse:tr("Затемнення"),mesh:tr("Світлова сітка"),
  dusk:tr("Захід сонця"),stars:tr("Сузір’я"),plain:tr("Статичний градієнт"),image:tr("Власне фото"),video:tr("Відеофон MP4 / WebM"),youtube:'YouTube'
};
export function mediaSource(kind,value){
  if(kind==='video'&&/^\/assets\/[a-f0-9-]+\.(mp4|webm)$/.test(value))return value;
  if(kind==='image')return /^\/assets\/[a-f0-9-]+\.(png|jpg|webp|gif)$/.test(value)?value:'';
  if(!['video','youtube'].includes(kind))return '';
  try{
    const url=new URL(value);
    if(url.protocol!=='https:'||url.username||url.password)return '';
    if(kind==='video')return /\.(mp4|webm)$/i.test(url.pathname)?url.href:'';
    const host=url.hostname.replace(/^(www|m|music)\./,'');
    if(!['youtube.com','youtu.be','youtube-nocookie.com'].includes(host))return '';
    const id=host==='youtu.be'?url.pathname.split('/')[1]:url.pathname==='/watch'?url.searchParams.get('v'):url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
    return /^[\w-]{11}$/.test(id||'')?'https://www.youtube.com/watch?v='+id:'';
  }catch{return ''}
}

export const effects={
  confetti:[tr("Конфеті"),4800],pulse:[tr("Світлова рамка"),2300],sweep:[tr("Промінь світла"),1800],
  focus:[tr("Коло уваги"),5000],arrow:[tr("Стрілка"),5000],line:[tr("Підкреслення"),5000],
  chat:[tr("Відповідь у чаті"),7000,tr("Напишіть відповідь у чаті")],
  vote:[tr("Запрошення до голосування"),7000,tr("Оберіть свій варіант")],
  countdown:[tr("Відлік 3 → 2 → 1"),3000],
  correct:[tr("Правильна відповідь"),5000,tr("Правильно!")],
  myth:[tr("Міф"),5500,tr("Міф")],fact:[tr("Факт"),5500,tr("Факт")],
  keypoint:[tr("Головна думка"),8000,tr("Варто запам’ятати")],
  applause:[tr("Подяка"),6000,tr("Дякуємо за участь!")]
};
export const markers=['focus','arrow','line'];
export function effectDuration(fx){return effects[fx.kind]?.[1]?(fx.duration||effects[fx.kind][1]):0}


// Run on the server and in isolated Pages/OBS views, even if a control tab is closed.
export function expireLayers(live, now) {
  const {timer, slate}=live;
  let changed=false;
  if(timer.visible && timer.autoHide && timer.status==='running' && timer.endsAt<=now){
    Object.assign(timer,{visible:false,status:'finished',remainingMs:0,endsAt:null});
    changed=true;
  }
  if(slate.visible && slate.autoHide && (slate.countdown||slate.clip) && slate.endsAt && slate.endsAt<=now){
    if(slate.countdown && slate.after){
      const {source,duration,audio}=slate.after;
      live.slate={visible:now<slate.endsAt+duration,background:'video',layout:'full',source,
        clip:true,autoHide:true,loop:false,countdown:false,audio,seconds:duration/1000,title:'',subtitle:'',
        takeId:slate.takeId+'-clip',endsAt:slate.endsAt+duration};
    }else slate.visible=false;
    changed=true;
  }
  return changed;
}

export function presetBox(name='top-right') {
  const preset={
    'top-right':[90,14,14,20], 'top-left':[10,14,14,20],
    'bottom-right':[90,86,14,20], 'bottom-left':[10,86,14,20],
    left:[26,50,44,82], right:[74,50,44,82], center:[50,50,76,80]
  }[name];
  const [x,y,width,height]=preset;
  return {x,y,width,height,angle:0,fit:'contain'};
}


export const transitions=['slide','fade','lift','wipe','pop','blur','iris','elastic','split','flip','glitch','none'];
export function initialPads(){
 return ['slate.set','slate.hide','timer.take','timer.visible','ticker.set','ticker.hide','title.hide','question.hide','effect.fire','poll.visible','design.hide','live.clear'].map((type,i)=>({
  type,label:'',color:['#a9ef69','#6adbc9','#78b5ff','#fa9e81'][Math.floor(i/4)+(i===11?1:0)],key:'',midi:'',data:
   i===0?{title:'LazyCue',seconds:300,visible:true,countdown:true,autoHide:true}:i===2?{seconds:60,autoHide:true}:i===4?{text:'LazyCue',visible:true,speed:80}:i===8?{kind:'confetti'}:i===9?{visible:true}:{visible:false}
 }));
}


export function artLayer(l,i){
 const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
 const bg=l.bg?(l.gradient?'linear-gradient(110deg,'+l.fill+','+l.end+')':l.fill):'transparent';
 const family=l.font.startsWith('/assets/')?'ol'+l.font.split('/').pop().split('.')[0]:l.font;
 const css=`left:${l.x}%;top:${l.y}%;width:${l.w}%;height:${l.h}%;rotate:${l.angle}deg;color:${l.ink};font:800 ${l.size}cqh/1.08 ${family};`;
 const face=`background:${bg};opacity:${l.opacity/100};border:${l.border/10}cqh solid;border-radius:${l.radius}%;filter:${l.shadow?'drop-shadow(0 .6cqh 1cqh #0009)':'none'}`;
 const content=l.kind==='image'&&l.asset?/\.(webm|mp4)$/.test(l.asset)||l.asset.startsWith('data:video/')?`<video src="${esc(l.asset)}" autoplay playsinline muted loop></video>`:l.asset.endsWith('.json')?`<div class="lottie-art" data-animation="${esc(l.asset)}"></div>`:`<img draggable="false" src="${esc(l.asset)}" alt="">`:l.kind==='text'?esc(l.value):'';
 return `<div class="art-object" data-art="${i}" style="${esc(css)}"><div class="art-face art-${esc(l.loop)}" style="${esc(face)}">${content}</div></div>`;
}

const loadedFonts=new Set();
let player;
export function mountAssets(board,layers){
 for(const l of layers)if(l.font.startsWith('/assets/')&&!loadedFonts.has(l.font)){
  loadedFonts.add(l.font);
  const f=new FontFace('ol'+l.font.split('/').pop().split('.')[0],'url('+l.font+')');
  f.load().then(font=>document.fonts.add(font)).catch(()=>loadedFonts.delete(l.font));
 }
 for(const node of board.querySelectorAll('[data-animation]:not([data-ready])')){
  node.dataset.ready='1';
  player??=new Promise((ok,no)=>{
   const script=document.createElement('script');script.src='/lottie-light.js';
   script.onload=()=>ok(window.lottie);script.onerror=no;document.head.append(script);
  });
  Promise.all([player,fetch(node.dataset.animation).then(r=>r.json())]).then(([lib,animationData])=>{
   if(!node.isConnected)return;
   const anim=lib.loadAnimation({container:node,renderer:'svg',loop:true,autoplay:true,animationData});
   const cleanup=new MutationObserver(()=>{if(!node.isConnected){anim.destroy();cleanup.disconnect();observer.disconnect()}});
   const observer=new IntersectionObserver(([e])=>e.isIntersecting&&!node.closest('.reduced')&&!matchMedia('(prefers-reduced-motion: reduce)').matches?anim.play():anim.pause());
   observer.observe(node);cleanup.observe(document.body,{childList:true,subtree:true});
  }).catch(()=>node.textContent='⚠ Lottie');
 }
}

// Planned time on the server's cue clock. Commands are sent at the indicated
// offset. Device latency is unknown, as is a wait for an external countdown.
export function cuePlan(actions,live,now=Date.now()){
  let elapsed=0,end=live?.visible&&(live.clip||live.countdown)?Math.max(0,live.endsAt-now+(live.after?.duration||0)):null;
  const timeline=actions.map(({type,data={},label})=>{
    const offset=elapsed;
    let ms=0;
    if(type==='delay'||(['rode','obs.audio'].includes(type)&&data.action==='level'))ms=data.ms||0;
    if(type==='slate.set')end=data.countdown&&data.visible&&data.layout!=='full'&&elapsed!=null?elapsed+(data.seconds??300)*1000+(data.after?.duration||0):null;
    if(type==='clip.take')end=elapsed==null?null:elapsed+data.duration;
    if(['slate.hide','live.clear','scene.take'].includes(type))end=null;
    if(type==='wait.slate'){
      ms=end==null||elapsed==null?null:Math.max(0,end-elapsed);
      end=null;
    }
    elapsed=ms==null||elapsed==null?null:elapsed+ms;
    return {type,label:typeof label==='string'?label.slice(0,80):'',offset,ms,status:'pending'};
  });
  return {timeline,estimateMs:elapsed};
}
