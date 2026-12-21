const {ipcRenderer:ipc}=require('electron');
const call=(cmd,arg)=>ipc.invoke('studio',cmd,arg);
const $=id=>document.getElementById(id);
window.addEventListener('DOMContentLoaded',()=>{
  const en=document.documentElement.lang==='en';
  const t=(uk,eng)=>en?eng:uk;
  const style=document.createElement('style');
  style.textContent=[
    '#lc-strip{display:flex;gap:7px;align-items:center;flex-wrap:wrap;margin:0 0 10px;padding:8px;border:1px solid #8893a43b;border-radius:12px;background:#8893a40c}',
    '#lc-strip :is(button,select),#lc-net button{margin:0;font:600 12px Segoe UI,sans-serif;padding:7px 10px;border:1px solid #8995a64a;border-radius:7px;height:34px;cursor:pointer}',
    '#lc-strip select{max-width:260px;min-width:135px;flex:1}#lc-strip option{background:#171c24;color:white}',
    '#lc-strip button[aria-pressed=true]{background:#bbfa7a;color:#17210c}#lc-strip button:hover{border-color:#9ed866}',
    '#lc-strip small{font-size:11px;max-width:196px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-right:auto}',
    '#lc-strip small[data-error=true]{color:#ec6262} #lc-net{margin-bottom:10px;overflow-wrap:anywhere;font-size:12px;line-height:1.7;user-select:text}',
    '.lc-feed{position:absolute;width:100%;height:100%;inset:0;object-fit:contain;pointer-events:none}',
    '#preview,#logout,#open-overlay,.local-badge{display:none!important}.rehearsal .preview-wrap iframe{z-index:1}',
    '.program .preview-wrap:after{display:none}#lc-strip b{font:700 11px Segoe UI;letter-spacing:1.2px;padding:0 5px}'
  ].join('\n');
  document.head.append(style);
  document.title='LazyCue Studio 2';
  $('about').textContent='LazyCue Studio 2 · α1';
  const strip=document.createElement('section');
  strip.id='lc-strip';
  strip.innerHTML='<b>STUDIO 2</b><select id="lc-input"></select><button id="lc-rescan">↻</button><button id="lc-take"></button><small id="lc-info" role="status">TEST</small><button id="lc-camera"></button><button id="lc-lan"></button>';
  const net=document.createElement('section');
  net.id='lc-net';
  net.hidden=true;
  document.querySelector('.monitors').before(strip,net);
  const input=$('lc-input'),info=$('lc-info'),cam=$('lc-camera'),lan=$('lc-lan');
  function message(value,error=false){
    info.dataset.error=String(error);
    info.title=info.textContent=value;
  }
  async function handle(fn){
    try{await fn()}catch(e){message(e.message,true)}
  }
  function action(id,fn){
    $(id).onclick=()=>handle(async()=>{
      $(id).disabled=true;
      try{await fn()}finally{$(id).disabled=false}
    });
  }
  const sources=new Map();
  function add(kind,id,label){
    const key=kind+':'+id;
    input.add(new Option(label,key));
    sources.set(key,{kind,id});
  }
  async function refresh(){
    const last=input.value;
    const devices=await navigator.mediaDevices.enumerateDevices();
    input.replaceChildren();
    sources.clear();
    add('bars','','▥  '+t('Тестовий сигнал','Test bars'));
    add('black','','■  '+t('Чорний кадр','Black'));
    let n=0;
    for(const d of devices){
      if(d.kind==='videoinput'&&!/LazyCue Virtual Camera/i.test(d.label))
        add('video',d.deviceId,d.label||t('Камера ','Camera ')+(++n));
    }
    for(const d of await call('screens'))add('display',d.id,'▣  '+d.name);
    if(sources.has(last))input.value=last;
  }
  $('lc-rescan').title=t('Оновити джерела','Refresh sources');
  input.setAttribute('aria-label',t('Джерело відео','Video source'));
  $('lc-take').textContent=t('В ефір →','Take →');
  action('lc-rescan',refresh);
  action('lc-take',async()=>{
    const source=sources.get(input.value);
    if(!source)return;
    message(t('Підключення…','Connecting…'));
    await call('input',source);
  });
  ipc.on('source-info',(_,r)=>message(r.error||r.label,!!r.error));
  function status({camera,error}){
    cam.setAttribute('aria-pressed',String(camera));
    cam.textContent=camera?t('■ Зупинити камеру','■ Stop camera'):t('▷ Віртуальна камера','▷ Virtual camera');
    if(error)message(error,true);
  }
  status({camera:false});
  ipc.on('status',(_,r)=>status(r));
  action('lc-camera',async()=>status(await call('camera',cam.getAttribute('aria-pressed')!=='true')));
  lan.textContent=t('Оператор / телефон','Operator / phone');
  action('lc-lan',async()=>{
    const network=await call('network',net.hidden);
    net.replaceChildren();
    net.hidden=!network;
    lan.setAttribute('aria-pressed',String(!!network));
    lan.textContent=network?t('■ Вимкнути LAN','■ Stop LAN'):t('Оператор / телефон','Operator / phone');
    if(network){
      const line=text=>{const div=document.createElement('div');div.textContent=text;net.append(div)};
      for(const url of network.urls){
        line(t('Оператор  ','Operator  ')+url);
        line('Quick Control  '+url+'?panel=quick&remote=1');
      }
      if(!network.urls.length)line(t('Немає адреси LAN','No LAN address'));
      line(t('Код оператора  ','Operator code  ')+network.code);
    }
  });
  const feeds=['proof-frame','preview'].map(id=>{
    const img=document.createElement('img');
    img.className='lc-feed';
    img.alt='';
    $(id).before(img);
    return img;
  });
  const proof=$('proof-frame');
  const ready=()=>proof.contentDocument?.body?.classList.add('return-bg');
  proof.addEventListener('load',ready);
  ready();
  const update=async()=>{
    try{
      if(!document.hidden){
        const {preview,program}=await call('frames');
        [preview,program].forEach((bytes,i)=>{
          if(!bytes)return;
          const img=feeds[i];
          const old=img.src;
          img.src=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));
          if(old)URL.revokeObjectURL(old);
        });
      }
    }finally{setTimeout(update,100)}
  };
  void update();
  void handle(refresh);
});
