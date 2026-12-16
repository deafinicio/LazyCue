import {DemoEvents} from './demo-transport.js';
const key = new URLSearchParams(location.search).get('key');
const stage = document.querySelector('#stage');
if(new URLSearchParams(location.search).has('preview'))document.documentElement.classList.add('preview-mode');
const lite=new URLSearchParams(location.search).has('lite');
if(lite)document.documentElement.classList.add('lite');
let state, offset = 0, effectId;
const html = value => String(value ?? '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[s]);
const cache = new Map();
const media=matchMedia('(prefers-reduced-motion: reduce)');
function moving(){return !media.matches && !state.brand.reducedMotion && state.brand.motion!=='none'}
function animateCard(node,exit=false){
  if(!node || !moving() || node.querySelector('iframe'))return;
  const {motion,pace=640,anchor}=state.brand;
  const right=anchor==='right'||node.matches('.timer-box,.poll');
  const ease='cubic-bezier(.16,1,.3,1)';
  const start={
    slide:{transform:'translateX('+(right?80:-80)+'px)',opacity:0},
    lift:{transform:'translateY(64px) scale(.91)',opacity:0},
    pop:{transform:'scale(.82)',opacity:0},
    fade:{opacity:0},
    wipe:{clipPath:right?'polygon(100% 0,100% 0,100% 100%,110% 100%)':'polygon(0 0,0 0,-10% 100%,0 100%)'}
  }[motion];
  const end=motion==='wipe'?{clipPath:'polygon(0 0,110% 0,100% 100%,-10% 100%)'}:{opacity:1,transform:'none'};
  if(exit)return node.animate([end,start],{duration:pace*.42,easing:'ease-in',fill:'forwards'});
  node.animate([start,end],{duration:pace,easing:ease});
  node.querySelectorAll('.question-top,.question-text,.person-name,.person-role,.timer-time,.poll-row,.slate-brand,h1,p,.slate-time').forEach((child,i)=>{
    child.animate([{opacity:0,transform:motion==='fade'?'none':'translateY(21px)'},{opacity:1,transform:'none'}],
      {delay:pace*(.14+i*.075),duration:pace*.68,easing:ease,fill:'backwards'});
  });
}
const inRehearsal=new URLSearchParams(location.search).has('proof');
const playerVisibility=new IntersectionObserver(entries=>{
  for(const entry of entries){
    const frame=entry.target;
    if(entry.intersectionRatio>.5 && frame.isConnected){
      playerVisibility.unobserve(frame);
      frame.src=frame.dataset.player;
    }
  }
},{threshold:[0,.51,1]});
function paint(id,markup){
  if(cache.get(id)===markup)return;
  const layer=document.getElementById(id), old=layer.firstElementChild;
  cache.set(id,markup);
  if(!markup && old){
    const leave=animateCard(old,true);
    if(leave){leave.onfinish=()=>old.remove();return}
  }
  const bars=Array.from(layer.querySelectorAll('.poll-bar'),el=>el.style.width);
  const previous=old?.querySelector('iframe');
  if(previous)playerVisibility.unobserve(previous);
  layer.innerHTML=markup;
  const node=layer.firstElementChild;
  if(!node)return;
  const player=node.querySelector('iframe[data-player]');
  if(player)playerVisibility.observe(player);
  const movie=node.querySelector('video');
  if(movie){
    movie.muted=true;
    movie.addEventListener('error',()=>{
      if(new URLSearchParams(location.search).has('proof'))parent.postMessage({mediaError:true},location.origin);
    });
  }
  if(id!=='poll-layer'||!old)animateCard(node);
  if(moving())node.querySelectorAll('.poll-bar').forEach((el,i)=>{
    el.animate([{width:bars[i]||'0%'},{width:el.style.width}],{duration:state.brand.pace||640,easing:'cubic-bezier(.2,.75,.2,1)'});
  });
}
function artwork(){
  const paths=Array.from({length:32},(_,i)=>
    '<path d="M-180 '+(690+i*12)+' C430 '+(1420-i*17)+' 1110 '+(410+i*25)+' 2150 '+(870-i*11)+'"/>').join('');
  const rings=Array.from({length:19},(_,i)=>'<ellipse cx="960" cy="540" rx="'+(730+i*31)+'" ry="'+(365+i*13)+'" transform="rotate('+(i*2-18)+' 960 540)"/>').join('');
  return '<svg class="art" viewBox="0 0 1920 1080" aria-hidden="true"><defs><linearGradient id="silk" gradientUnits="userSpaceOnUse" x2="1920"><stop stop-color="var(--accent)"/><stop offset=".5" stop-color="var(--second)" stop-opacity=".12"/><stop offset="1" stop-color="var(--second)"/></linearGradient></defs><g stroke="url(#silk)" fill="none" stroke-width="2"><g class="waves">'+paths+'</g><g class="orbits">'+rings+'</g></g></svg>';
}
const artworkSVG=artwork();
function styleStage(b){
  Object.assign(stage.dataset,{design:b.design||'prism',anchor:b.anchor||'left',font:b.typeface||'sans',background:b.backdrop||'waves'});
  stage.style.setProperty('--second',b.second||'#68b9ff');
  const rgb=b.accent.slice(1).match(/../g).map(hex=>parseInt(hex,16));
  stage.style.setProperty('--contrast',rgb[0]*.299+rgb[1]*.587+rgb[2]*.114>145?'#101522':'#fff');
  stage.classList.toggle('still',!moving());
  if(!moving())stage.getAnimations({subtree:true}).filter(a=>a.constructor.name==='Animation').forEach(a=>a.finish());
}

function fit(){
  const [width,height]=(state?.output||'1920x1080').split('x').map(Number);
  const layout=width===height?'square':width<height?'portrait':'wide';
  const w=layout==='wide'?1920:1080,h=layout==='portrait'?1920:1080;
  stage.dataset.layout=layout;
  stage.dataset.output=width+'x'+height;
  const scale=Math.min(innerWidth/w,innerHeight/h);
  if(lite && CSS.supports('zoom','0.5')){
    Object.assign(stage.style,{width:w+'px',height:h+'px',zoom:String(scale),transform:'none'});
    return;
  }
  Object.assign(stage.style,{width:w+'px',height:h+'px',transform:'translate('+((innerWidth-w*scale)/2)+'px,'+((innerHeight-h*scale)/2)+'px) scale('+scale+')'});
}
function backdrop(s){
  const source=html(s.source);
  if(lite && ['aurora','mesh','dusk','stars','eclipse'].includes(s.background))return '';
  if(lite && inRehearsal && s.background==='video')return '<video class="cover" muted playsinline preload="metadata" controls src="'+source+'"></video>';
  switch(s.background){
    case 'image':return '<img class="cover" alt="" src="'+source+'">';
    case 'video':return '<video class="cover" muted autoplay playsinline '+(s.loop?'loop':'')+' src="'+source+'"></video>';
    case 'youtube':{
      const id=new URL(s.source).searchParams.get('v');
      if(!/^[\w-]{11}$/.test(id))return '';
      return '<iframe title="YouTube" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media" '+(inRehearsal?'src':'data-player')+'="https://www.youtube-nocookie.com/embed/'+id+'?autoplay='+(inRehearsal?'0':'1')+'&mute=1&playsinline=1'+(s.loop?'&loop=1&playlist='+id:'')+'"></iframe>';
    }
    case 'stars':return '<div class="sky">'+Array.from({length:90},(_,i)=>'<i style="left:'+((i*37)%101)+'%;top:'+((i*i*13)%103)+'%;animation-delay:-'+(i%16)+'s"></i>').join('')+'</div>';
    case 'eclipse':case 'mesh':case 'aurora':case 'dusk':return '<div class="scenery"><i></i><i></i><i></i></div>';
    default:return artworkSVG;
  }
}
function slateView(s,b){
  if(!s.visible)return '';
  if(s.layout==='full')return '<div class="slate graphic cinema" data-take="'+html(s.takeId)+'">'+backdrop(s)+'</div>';
  if(s.background==='youtube'&&s.layout==='strip'){
    return '<div class="slate graphic strip" data-take="'+html(s.takeId)+'">'+backdrop(s)+
      '<div class="band"><div><h1>'+html(s.title)+'</h1><p>'+html(s.subtitle)+'</p></div>'+
      (s.countdown?'<div class="slate-time" data-time></div><div class="count-track"><div data-progress></div></div>':'')+'</div></div>';
  }
  return '<div class="slate graphic" data-take="'+html(s.takeId)+'" style="--shade:'+((s.shade??45)/100)+'">'+backdrop(s)+
    '<div class="caption">'+(b.name?'<div class="slate-brand">'+html(b.name)+'</div>':'')+'<h1>'+html(s.title)+'</h1><p>'+html(s.subtitle)+'</p>'+
    (s.countdown?'<div class="slate-time" data-time></div><div class="count-track"><div data-progress></div></div>':'')+'</div></div>';
}
function drawClock(selector,remain,duration){
  const node=stage.querySelector(selector);
  if(!node)return;
  const sec=Math.ceil(remain/1000),hours=Math.floor(sec/3600),minutes=Math.floor(sec/60)%60;
  const label=(hours?hours+':':'')+String(minutes).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
  const time=node.querySelector('[data-time]');
  if(time&&time.textContent!==label)time.textContent=label;
  node.querySelector('[data-progress]')?.style.setProperty('width',Math.min(100,remain/duration*100)+'%');
  node.classList.toggle('finished',remain<=0);
}
function tick(){
  if(!state)return;
  const {timer:t,slate:s}=state.live, now=Date.now()+offset;
  const left=t.status==='running'?Math.max(0,t.endsAt-now):t.remainingMs;
  drawClock('.timer-box',left,t.durationMs);
  if(s.visible&&s.countdown)drawClock('.slate',s.endsAt?Math.max(0,s.endsAt-now):left,s.seconds*1000||t.durationMs);
}

addEventListener('resize', fit); fit();
function render() {
  if (!state) return;
  const { live, brand, poll } = state;
  stage.className = `${brand.theme} ${brand.reducedMotion ? 'reduced' : ''} ${live.slate.visible ? 'on-slate' : ''}`;
  stage.style.setProperty('--accent', brand.accent); stage.style.setProperty('--margin', `${brand.margin}px`); stage.style.setProperty('--scale', brand.scale);
  fit();styleStage(brand);
  stage.classList.toggle('cinema-active',!!live.slate.visible&&live.slate.layout==='full');
  stage.dataset.background=live.slate.background||brand.backdrop||'waves';
  if(stage.dataset.layout!=='wide')stage.style.setProperty('--scale',Math.min(brand.scale,1));
  const q = live.question, t = live.title;
  paint('question-layer', q ? `<div class="question graphic ${q.text.length > 220 ? 'long' : ''}" data-take="${html(q.takeId)}"><div class="question-top"><span class="question-avatar">${html(q.name.slice(0,1))}</span><span class="question-person">${html(q.name)}</span><span class="question-tag">${html(q.tag)}</span></div><div class="question-text">${html(q.text)}</div></div>` : '');
  paint('title-layer', t ? `<div class="lower-third graphic ${q ? 'raised' : ''}" data-take="${html(t.takeId)}"><div class="person-name">${html(t.name)}</div><div class="person-role">${html(t.role)}</div></div>` : '');
  if(q&&t)requestAnimationFrame(()=>{const question=document.querySelector('.question'),title=document.querySelector('.lower-third');if(question&&title)title.style.bottom=`${brand.margin+50+question.offsetHeight*Number(stage.style.getPropertyValue("--scale"))+24}px`;});
  paint('timer-layer', live.timer.visible ? `<div class="timer-box graphic"><div class="timer-label">${html(live.timer.label)}</div><div class="timer-time" data-time></div><div class="timer-progress"><div data-progress></div></div></div>` : '');
  paint('logo-layer', live.logo.visible && live.logo.asset ? `<img class="logo graphic ${live.logo.position === 'top-right' ? 'right' : ''} ${live.logo.position === 'top-right' && live.timer.visible && !live.slate.visible ? 'timer-near' : ''}" src="${html(live.logo.asset)}" style="width:${live.logo.width}px" alt="Логотип">` : '');
  const ticker = live.ticker;
  paint('ticker-layer', ticker.visible && ticker.text ? `<div class="ticker graphic"><div class="ticker-label">ІНФОРМАЦІЯ</div><div class="ticker-window"><div class="ticker-text" style="--duration:${Math.max(8, ticker.text.length * 14 / ticker.speed)}s"><span>${html(ticker.text)}</span><span aria-hidden="true">${html(ticker.text)}</span></div></div></div>` : '');
  const total = poll?.options.reduce((s, o) => s + o.votes, 0) || 0;
  paint('poll-layer', poll ? `<div class="poll graphic"><div class="poll-eyebrow">${poll.status === 'open' ? 'ГОЛОСУВАННЯ ВІДКРИТО' : 'ГОЛОСУВАННЯ'}</div><div class="poll-question">${html(poll.question)}</div>${poll.options.map((o,i) => `<div class="poll-row"><div class="poll-option"><span>${String.fromCharCode(65+i)} · ${html(o.label)}</span>${poll.reveal ? `<strong>${total ? Math.round(o.votes / total * 100) : 0}%</strong>` : ''}</div>${poll.reveal ? `<div class="poll-track"><div class="poll-bar" style="width:${total ? o.votes/total*100 : 0}%"></div></div>` : ''}</div>`).join('')}<div class="poll-foot">${poll.reveal ? `Отримано відповідей: ${total}` : 'Посилання для відповіді — у чаті зустрічі'}</div></div>` : '');
  paint('slate-layer',slateView(live.slate,brand));
  tick();
  const caption=stage.querySelector('.caption');
  if(live.slate.visible&&caption){
    caption.style.transform='';
    const bounds=caption.parentElement;
    const available=bounds.clientHeight*(live.slate.background==='youtube'&&stage.dataset.layout!=='wide'?.45:.87);
    caption.style.transform='scale('+Math.min(1,available/caption.scrollHeight)+')';
  }
  if(!moving() && brand.reducedMotion)document.querySelector('#effect-layer').replaceChildren();
  const fx = live.effect;
  if (fx.id !== effectId) {
    effectId = fx.id; const layer = document.querySelector('#effect-layer'); layer.replaceChildren();
    const reduced = brand.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced && Date.now() + offset - fx.at < 4000) {
      if (fx.kind === 'confetti') {
        for (let i = 0; i < 45; i++) {
          const p = document.createElement('i'); p.className = 'confetto';
          p.style.cssText = `left:${Math.random()*stage.clientWidth}px;--fall:${2.5+Math.random()*2}s;--delay:${Math.random()*.7}s;--drift:${Math.random()*400-200}px;--spin:${Math.random()*700-350}deg;background:${i%3 ? brand.accent : '#c9bbff'}`;
          layer.append(p);
        }
      } else if (['pulse','sweep'].includes(fx.kind)) { const el=document.createElement('div'); el.className=`effect-${fx.kind}`; layer.append(el); }
      setTimeout(() => { if (effectId === fx.id) layer.replaceChildren(); }, 6500);
    }
  }
  tick();
}
media.addEventListener('change',()=>{if(state)render()});
if(new URLSearchParams(location.search).has('proof') && window.parent!==window){
  addEventListener('message',e=>{
    if(e.origin!==location.origin||e.source!==parent||!e.data?.brand)return;
    cache.clear();
    for(const el of stage.children)el.replaceChildren();
    effectId=undefined;
    state=e.data;
    render();
  });
}else if (key) {
  const events = new DemoEvents(`/api/overlay/events?key=${encodeURIComponent(key)}`);
  events.addEventListener('state', e => { const message = JSON.parse(e.data); state = message.state; offset=message.now-Date.now(); render(); });
  events.addEventListener('clock', e => { offset=Number(e.data)-Date.now(); });
  events.onerror = () => { document.documentElement.dataset.connection = 'reconnecting'; };
  events.onopen = () => { document.documentElement.dataset.connection = 'connected'; };
  // Retain the last graphic on a temporary network interruption; reconnect gets latest state.
} else document.documentElement.dataset.connection = 'missing-key';
setInterval(tick,lite?250:100);
