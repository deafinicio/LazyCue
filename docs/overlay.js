import {DemoEvents} from './demo-transport.js?v=34fea107a322';
import { tr } from './locale.js?v=34fea107a322';
import {mountAssets,artLayer,expireLayers,effects,markers,effectDuration} from './formats.js?v=34fea107a322';
const key = new URLSearchParams(location.search).get('key');
const stage = document.querySelector('#stage');
if(new URLSearchParams(location.search).has('preview'))document.documentElement.classList.add('preview-mode');
const lite=new URLSearchParams(location.search).has('lite');
if(lite)document.documentElement.classList.add('lite');
let state, offset = 0, effectId, exitCue, clearCue;
const html = value => String(value ?? '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[s]);
const cache = new Map();
const media=matchMedia('(prefers-reduced-motion: reduce)');
function moving(){return !media.matches && !state.brand.reducedMotion && state.brand.motion!=='none'}
function animateCard(node,exit=false,duration){
  if(!node || !moving())return;
  const {motion,anchor}=state.brand;
  const pace=duration??state.brand.pace??640;
  node.dataset.transition=motion;
  if(motion==='fade'){
    const opacity=exit?Number(getComputedStyle(node).opacity):0;
    return node.animate([{opacity},{opacity:exit?0:1}],{duration:pace,easing:'ease-in-out',fill:exit?'forwards':'none'});
  }
  const right=anchor==='right'||node.matches('.timer-box,.poll');
  const ease='cubic-bezier(.16,1,.3,1)';
  const start={
    blur:{filter:'blur(20px)',opacity:0},
    iris:{clipPath:'circle(0% at 50% 50%)'},
    split:{clipPath:'inset(0 50%)'},
    flip:{transform:'perspective(950px) rotateX(72deg)',opacity:0},
    elastic:{transform:'scale(.52)',opacity:0},
    glitch:{transform:'translateX(-12px) skewX(-15deg)',filter:'hue-rotate(130deg)',opacity:0},
    slide:{transform:'translateX('+(right?80:-80)+'px)',opacity:0},
    lift:{transform:'translateY(64px) scale(.91)',opacity:0},
    pop:{transform:'scale(.82)',opacity:0},
    fade:{opacity:0},
    wipe:{clipPath:right?'polygon(100% 0,100% 0,100% 100%,110% 100%)':'polygon(0 0,0 0,-10% 100%,0 100%)'}
  }[motion];
  const end=motion==='iris'?{clipPath:'circle(75% at 50% 50%)'}:motion==='split'?{clipPath:'inset(0%)'}:motion==='wipe'?{clipPath:'polygon(0 0,110% 0,100% 100%,-10% 100%)'}:{opacity:1,transform:'none'};
  if(exit)return node.animate([end,start],{duration:pace,easing:'ease-in',fill:'forwards'});
  node.animate(motion==='glitch'?[start,{transform:'translateX(12px)',opacity:.8},start,end]:[start,end],{duration:pace,easing:motion==='elastic'?'cubic-bezier(.26,1.55,.45,1)':ease});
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
    const frame=old.querySelector('iframe');
    if(frame)playerVisibility.unobserve(frame);
    old.querySelector('video')?.pause();
    const leave=old.classList.contains("cinema")?null:animateCard(old,true);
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
    const s=state.live.slate;
    movie.muted=!(s.clip&&s.audio&&!inRehearsal&&!document.documentElement.classList.contains('preview-mode'));
    if(s.clip){
      movie.style.objectFit='contain';
      movie.addEventListener('loadedmetadata',()=>{
        // A newly connected operator joins the active clip at the current program position.
        const elapsed=(Date.now()+offset-s.endsAt)/1000+s.seconds;
        if(!inRehearsal&&elapsed>.15&&elapsed<movie.duration)movie.currentTime=elapsed;
        movie.play().catch(()=>{if(movie.isConnected){movie.muted=true;movie.play().catch(()=>{})}});
      },{once:true});
    }
    movie.addEventListener('error',()=>{
      if(new URLSearchParams(location.search).has('proof'))parent.postMessage({mediaError:true},location.origin);
    });
  }
  if(!(id==='slate-layer'&&state.live.slate.clip)&&(id!=='poll-layer'||!old))animateCard(node);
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
  if(!moving())stage.getAnimations({subtree:true}).filter(a=>a.constructor.name==='Animation'&&Number.isFinite(a.effect.getComputedTiming().endTime)).forEach(a=>a.finish());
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
  if(lite && !s.clip && inRehearsal && s.background==='video')return '<video class="cover" muted playsinline preload="metadata" controls src="'+source+'"></video>';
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
// A track is exactly N copies of a measured item. One period travels one item,
// so both ends of the animation are pixel-identical even for a one-word ticker.
function marquee(ticker){
  const reduced=media.matches||state.brand.reducedMotion;
  const text=stage.querySelector('.ticker-text');
  if(!ticker.visible||!text)return;
  const signature=[stage.clientWidth,ticker.speed,reduced].join('/');
  if(text.dataset.signature===signature)return;
  const first=text.firstElementChild;
  text.replaceChildren(first);
  text.style.animation='none';
  first.style.width='';
  const period=first.offsetWidth+1;
  if(period<=1)return;
  text.dataset.signature=signature;
  first.style.width=period+'px';
  if(reduced)return;
  for(let i=0;i<Math.ceil(stage.clientWidth/period);i++){
    const copy=first.cloneNode(true);
    copy.setAttribute('aria-hidden','true');
    text.append(copy);
  }
  text.style.setProperty('--step',-period+'px');
  text.style.animation='marquee '+(period/ticker.speed)+'s linear infinite';
}

function positionBox(el,box){
  Object.assign(el.style,{left:box.x+'%',top:box.y+'%',width:box.width+'%',height:box.height+'%',rotate:box.angle+'deg'});
  el.querySelector('img').style.objectFit=box.fit;
}
function editHandles(el,box){
  el.classList.add('editing');
  for(const kind of ['rotate','resize','sw','nw','ne']){
    const handle=document.createElement('span');
    handle.className='handle '+kind;
    handle.dataset.handle=kind;
    el.append(handle);
  }
  el.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    e.preventDefault();
    const bounds=stage.getBoundingClientRect(), original={...box};
    const cx=bounds.left+box.x*bounds.width/100,cy=bounds.top+box.y*bounds.height/100;
    const bearing=p=>Math.atan2(p.clientY-cy,p.clientX-cx)*180/Math.PI;
    const range=p=>Math.hypot(p.clientX-cx,p.clientY-cy);
    const limit=(v,min,max)=>Math.round(Math.min(max,Math.max(min,v))*100)/100;
    const kind=e.target.dataset.handle;
    el.setPointerCapture(e.pointerId);
    el.onpointermove=p=>{
      if(p.pointerId!==e.pointerId)return;
      const dx=p.clientX-e.clientX,dy=p.clientY-e.clientY;
      if(kind==='rotate')box.angle=Math.round((original.angle+bearing(p)-bearing(e)+540)%360-180);
      else if(kind){
        if(box.fit==='contain'){
          const factor=range(p)/Math.max(1,range(e));
          box.width=limit(original.width*factor,2,150);
          box.height=limit(original.height*factor,2,150);
        }else{
          const a=box.angle*Math.PI/180;
          box.width=limit(original.width+(kind.endsWith('w')?-1:1)*200*(dx*Math.cos(a)+dy*Math.sin(a))/bounds.width,2,150);
          box.height=limit(original.height+(kind.startsWith('n')?-1:1)*200*(dy*Math.cos(a)-dx*Math.sin(a))/bounds.height,2,150);
        }
      }else{
        box.x=limit(original.x+100*dx/bounds.width,0,100);
        box.y=limit(original.y+100*dy/bounds.height,0,100);
      }
      positionBox(el,box);
      const {x,y,width,height,angle,fit}=box;
      parent.postMessage({box:{x,y,width,height,angle,fit}},location.origin);
    };
    el.onlostpointercapture=()=>{el.onpointermove=null;};
  };
}
function renderImages(images=[]){
  const layer=document.getElementById('images');
  const old=new Map([...layer.children].map(el=>[el.dataset.id,el]));
  for(const image of images){
    let el=old.get(image.id);
    old.delete(image.id);
    if(el?.dataset.leaving){el.remove();el=null;}
    const fresh=!el;
    if(fresh){
      el=document.createElement('div');
      el.className='placed';
      el.dataset.id=image.id;
      const img=document.createElement('img');
      img.className='logo';
      img.alt='';
      img.draggable=false;
      el.append(img);layer.append(el);
    }
    const img=el.querySelector('img');
    if(img.getAttribute('src')!==image.asset)img.src=image.asset;
    positionBox(el,image);
    if(inRehearsal&&image.id==='draft')editHandles(el,image);
    else if(fresh)animateCard(el);
  }
  for(const el of old.values()){
    if(el.dataset.leaving)continue;
    el.dataset.leaving='1';
    const leave=animateCard(el,true);
    if(leave)leave.onfinish=()=>el.remove();
    else el.remove();
  }
}
function buildUp(s,remaining){
  const clock=stage.querySelector('.slate-time');
  if(!clock||!s.buildUp)return;
  const duration=Math.min(s.buildSeconds,s.seconds)*1000;
  if(!remaining||remaining>duration||media.matches||state.brand.reducedMotion){
    clock.style.scale='';clock.style.filter='';return;
  }
  const intensity=1-remaining/duration;
  const pulse=Math.pow(Math.cos(Math.PI*remaining/1000),6);
  if(s.buildStyle!=='glow')clock.style.scale=String(1+(.024+.086*intensity)*pulse);
  if(s.buildStyle!=='pulse')clock.style.filter='drop-shadow(0 0 '+(3+intensity*21*(.35+.65*pulse))+'px color-mix(in srgb,var(--accent) 62%,transparent))';
}


function tick(){
  if(!state)return;
  const {timer:t,slate:s}=state.live, now=Date.now()+offset;
  if(expireLayers(state.live,now)){render();return}
  const left=t.status==='running'?Math.max(0,t.endsAt-now):t.remainingMs;
  drawClock('.timer-box',left,t.durationMs);
  if(!attentionFrame)drawAttention();
  if(s.visible&&s.countdown)drawClock('.slate',s.endsAt?Math.max(0,s.endsAt-now):left,s.seconds*1000||t.durationMs);
}
let attentionFrame;
function drawAttention(){
  cancelAnimationFrame(attentionFrame);attentionFrame=null;
  const s=state.live.slate;
  if(!s.visible||!s.countdown||!s.buildUp)return;
  const left=s.endsAt-Date.now()-offset;
  buildUp(s,Math.max(left,0));
  if(left>0&&left<=s.buildSeconds*1000&&!media.matches&&!state.brand.reducedMotion)
    attentionFrame=requestAnimationFrame(drawAttention);
}

addEventListener('resize', fit); fit();
const drawings={
  focus:'M125 26 C28 23 5 140 93 173 C204 207 245 57 144 28 Q85 8 43 62',
  arrow:'M16 170 Q35 42 182 24 M123 12 L182 24 L155 79',
  line:'M7 25 Q181 3 390 15 M47 33 Q163 16 315 26',
  chat:'M12 15 H68 Q77 15 77 24 V50 Q77 59 68 59 H38 L19 73 V59 H12 Q5 59 5 50 V24 Q5 15 12 15 M21 31 H61 M21 43 H45',
  vote:'M8 68 H74 M18 54 V36 M40 54 V12 M62 54 V24',
  correct:'M9 42 L31 63 L73 17',
  myth:'M16 16 L66 66 M66 16 L16 66',
  fact:'M40 5 L72 17 V36 Q71 60 40 76 Q9 60 8 36 V17 Z M24 39 L36 50 L56 29',
  keypoint:'M29 58 C29 45 15 44 15 28 A25 23 0 1 1 65 28 C65 44 51 45 51 58 Z M31 67 H49 M36 75 H44',
  applause:'M40 71 C-24 25 18 -8 40 24 C62 -8 104 25 40 71'
};
function playCue(layer,fx,ms,age){
  const kind=fx.kind;
  const node=document.createElement('div');
  node.className='cue cue-'+kind;
  const marker=markers.includes(kind);
  if(marker){
    const line=kind==='line',arrow=kind==='arrow';
    const w=(line?410:220)*fx.size/100,h=(line?44:200)*fx.size/100;
    const flipX=arrow&&fx.x<50,flipY=arrow&&fx.y>50;
    const anchorX=arrow?(flipX?.09:.91):.5,anchorY=arrow?(flipY?.88:.12):.5;
    const pos=(extent,value,size,anchor)=>Math.max(0,Math.min(extent-size,extent*value/100-anchor*size));
    Object.assign(node.style,{left:pos(stage.clientWidth,fx.x,w,anchorX)+'px',top:pos(stage.clientHeight,fx.y,h,anchorY)+'px',width:w+'px',height:h+'px'});
    node.innerHTML='<svg viewBox="0 0 '+(line?'400 44':'200 200')+'" style="transform:scale('+(flipX?-1:1)+','+(flipY?-1:1)+')"><path pathLength="1" d="'+drawings[kind]+'"/></svg>';
  }else if(kind==='countdown'){
    node.innerHTML='<svg viewBox="0 0 180 180"><circle cx="90" cy="90" r="83" pathLength="1"/></svg><b>3</b><b>2</b><b>1</b>';
  }else{
    node.classList.add('cue-card',fx.position);
    node.innerHTML='<div class="symbol"><svg viewBox="0 0 82 82"><path pathLength="1" d="'+drawings[kind]+'"/></svg></div><div class="cue-copy"><small>'+effects[kind][0]+'</small><strong>'+html(fx.label)+'</strong></div><i></i>';
    if(fx.label===effects[kind][0])node.querySelector('small').remove();
    if(kind==='applause'||kind==='correct'){
      for(let i=0;i<(lite?6:14);i++){
        const spark=document.createElement('span');
        spark.textContent=i%2?'✦':'✧';
        spark.style.setProperty('--angle',i*137+'deg');
        node.querySelector('.symbol').append(spark);
      }
    }
  }
  layer.append(node);
  if(lite){
    // Keep the first frame readable even when WebKit delays an iframe animation.
    node.classList.add('mobile-cue');
    node.style.setProperty('--hold',(ms-age)+'ms');
    if(kind==='countdown'){
      const numeral=node.querySelector('b');
      node.querySelectorAll('b:not(:first-of-type)').forEach(el=>el.remove());
      function advance(){
        const remaining=fx.at+ms-Date.now()-offset;
        if(remaining<=0||!node.isConnected)return;
        numeral.textContent=Math.ceil(remaining/1000);
        setTimeout(advance,remaining%1000+10);
      }
      advance();
    }
    return;
  }
  const run=(el,frames,duration,delay=0,easing='linear')=>{
    const anim=el.animate(frames,{duration,delay,fill:'both',easing});
    anim.currentTime=age;
  };
  const ease='cubic-bezier(.18,.84,.24,1)';
  const path=node.querySelector('path');
  if(path)run(path,[{strokeDashoffset:1},{strokeDashoffset:0}],marker?530:460,marker?0:160,ease);
  if(kind==='countdown'){
    run(node.querySelector('circle'),[{strokeDashoffset:0},{strokeDashoffset:1}],ms);
    node.querySelectorAll('b').forEach((b,i)=>run(b,[{opacity:0,transform:'scale(.65)'},{opacity:1,transform:'scale(1)',offset:.2},{opacity:1,offset:.75},{opacity:0,transform:'scale(1.12)'}],1000,i*1000));
  }else if(!marker){
    run(node.querySelector('i'),[{transform:'scaleX(1)'},{transform:'scaleX(0)'}],ms);
    node.querySelectorAll('.symbol span').forEach((el,i)=>run(el,[{opacity:0,translate:'0 0'},{opacity:1,offset:.24},{opacity:0,translate:'0 -135px'}],1050,260+i*48,ease));
  }
}
if(inRehearsal)stage.addEventListener('pointerdown',event=>{
  // The parent checks the current tool. Its draft can be newer than this debounced frame.
  const box=stage.getBoundingClientRect();
  parent.postMessage({point:{x:(event.clientX-box.left)*100/box.width,y:(event.clientY-box.top)*100/box.height}},location.origin);
});


const preload=document.createElement('video');
function render() {
  if (!state) return;
  const { live, brand, poll } = state;
  stage.className = `${brand.theme} ${brand.reducedMotion ? 'reduced' : ''} ${live.slate.visible ? 'on-slate' : ''}`;
  stage.style.setProperty('--accent', brand.accent); stage.style.setProperty('--margin', `${brand.margin}px`); stage.style.setProperty('--scale', brand.scale);
  fit();styleStage(brand);
  stage.dataset.cue=live.slate.visible?(live.slate.clip?'clip':live.slate.countdown?'countdown':'slate'):'none';
  stage.classList.toggle('cinema-active',!!live.slate.visible&&live.slate.layout==='full');
  stage.dataset.background=live.slate.background||brand.backdrop||'waves';
  if(stage.dataset.layout!=='wide')stage.style.setProperty('--scale',Math.min(brand.scale,1));
  const q = live.question, t = live.title;
  paint('question-layer', q ? `<div class="question graphic ${q.text.length > 220 ? 'long' : ''}" data-take="${html(q.takeId)}"><div class="question-top"><span class="question-avatar">${html(q.name.slice(0,1))}</span><span class="question-person">${html(q.name)}</span><span class="question-tag">${html(q.tag)}</span></div><div class="question-text">${html(q.text)}</div></div>` : '');
  paint('title-layer', t ? `<div class="lower-third graphic ${q ? 'raised' : ''}" data-take="${html(t.takeId)}"><div class="person-name">${html(t.name)}</div><div class="person-role">${html(t.role)}</div></div>` : '');
  if(q&&t)requestAnimationFrame(()=>{const question=document.querySelector('.question'),title=document.querySelector('.lower-third');if(question&&title)title.style.bottom=`${brand.margin+50+question.offsetHeight*Number(stage.style.getPropertyValue("--scale"))+24}px`;});
  paint('timer-layer', live.timer.visible ? `<div class="timer-box graphic" data-take="${html(live.timer.takeId)}"><div class="timer-label">${html(live.timer.label)}</div><div class="timer-time" data-time></div><div class="timer-progress"><div data-progress></div></div></div>` : '');
  paint('logo-layer', live.logo.visible && live.logo.asset ? `<img class="logo graphic ${live.logo.position === 'top-right' ? 'right' : ''} ${live.logo.position === 'top-right' && live.timer.visible && !live.slate.visible ? 'timer-near' : ''}" src="${html(live.logo.asset)}" style="width:${live.logo.width}px" alt="${tr("Логотип")}">` : '');
  renderImages(live.images);
  paint('artboard',live.design?.length?'<div class="canvas-art">'+live.design.map(artLayer).join('')+'</div>':'');
  mountAssets(document.getElementById('artboard'),live.design||[]);
  const ticker = live.ticker;
  paint('ticker-layer',ticker.visible&&ticker.text?`<div class="ticker graphic"><div class="ticker-label">${tr("ІНФОРМАЦІЯ")}</div><div class="ticker-window"><div class="ticker-text"><span>${html(ticker.text)}</span></div></div></div>`:'');
  marquee(ticker);
  const total = poll?.options.reduce((s, o) => s + o.votes, 0) || 0;
  paint('poll-layer', poll ? `<div class="poll graphic"><div class="poll-eyebrow">${poll.status === 'open' ? tr("ГОЛОСУВАННЯ ВІДКРИТО") : tr("ГОЛОСУВАННЯ")}</div><div class="poll-question">${html(poll.question)}</div>${poll.options.map((o,i) => `<div class="poll-row"><div class="poll-option"><span>${String.fromCharCode(65+i)} · ${html(o.label)}</span>${poll.reveal ? `<strong>${total ? Math.round(o.votes / total * 100) : 0}%</strong>` : ''}</div>${poll.reveal ? `<div class="poll-track"><div class="poll-bar" style="width:${total ? o.votes/total*100 : 0}%"></div></div>` : ''}</div>`).join('')}<div class="poll-foot">${poll.reveal ? `${tr("Отримано відповідей:")} ${total}` : tr("Посилання для відповіді — у чаті зустрічі")}</div></div>` : '');
  const queued=live.slate.visible&&live.slate.after?.source;
  if(queued&&preload.src!==new URL(queued,location.href).href){
    preload.preload='auto';preload.muted=true;preload.src=queued;
  }else if(!queued&&preload.hasAttribute('src')){
    preload.removeAttribute('src');preload.load();
  }
  paint('slate-layer',slateView(live.slate,brand));
  for(const id of ['title','question','ticker','poll','timer']){
    const layer=document.getElementById(id+'-layer'),box=brand.placements?.[id];
    layer.style.transform=box?`translate(${box.x}%,${box.y}%) rotate(${box.angle}deg) scale(${box.zoom/100})`:'';
    const item=layer.firstElementChild;
    if(box&&item)layer.style.transformOrigin=`${item.offsetLeft+item.offsetWidth/2}px ${item.offsetTop+item.offsetHeight/2}px`;
  }
  tick();drawAttention();
  const caption=stage.querySelector('.caption');
  if(live.slate.visible&&caption){
    caption.style.transform='';
    const bounds=caption.parentElement;
    const available=bounds.clientHeight*(live.slate.background==='youtube'&&stage.dataset.layout!=='wide'?.45:.87);
    caption.style.transform='scale('+Math.min(1,available/caption.scrollHeight)+')';
  }
  if(media.matches || brand.reducedMotion)document.querySelector('#effect-layer').replaceChildren();
  const fx = live.effect;
  if (fx.id !== effectId) {
    effectId = fx.id;
    const layer = document.querySelector('#effect-layer');
    clearTimeout(exitCue);
    clearTimeout(clearCue);
    const clear=()=>{
      layer.replaceChildren();
      layer.getAnimations().forEach(a=>a.cancel());
    };
    if(fx.kind==='none' && layer.childElementCount){
      const leave=animateCard(layer,true);
      if(leave)leave.onfinish=()=>{if(effectId===fx.id)clear()};
      else clear();
      return;
    }
    clear();
    const reduced = brand.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ms=effectDuration(fx),age=Math.max(0,Date.now()+offset-fx.at);
    if (!reduced && age<ms) {
      if (fx.kind === 'confetti') {
        for (let i = 0; i < 45; i++) {
          const p = document.createElement('i'); p.className = 'confetto';
          p.style.cssText = `left:${Math.random()*stage.clientWidth}px;--fall:${2.5+Math.random()*2}s;--delay:${Math.random()*.7}s;--drift:${Math.random()*400-200}px;--spin:${Math.random()*700-350}deg;background:${i%3 ? brand.accent : '#c9bbff'}`;
          layer.append(p);
        }
      } else if (['pulse','sweep'].includes(fx.kind)) { const el=document.createElement('div'); el.className=`effect-${fx.kind}`; layer.append(el); }
      else playCue(layer,fx,ms,age);
      // Keep the entry and exit within the effect's scheduled lifetime.
      const duration=Math.min(brand.pace??640,(ms-age)/3);
      animateCard(layer,false,duration);
      exitCue=setTimeout(()=>animateCard(layer,true,duration),ms-age-duration);
      clearCue=setTimeout(clear,ms-age);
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
