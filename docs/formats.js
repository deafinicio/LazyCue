import { tr } from './locale.js?v=d60e03d5e185';
export const sizes=['1280x720','1920x1080','2560x1440','3840x2160','1080x1920','720x1280','1080x1080'];
export const backgrounds={
  aurora:tr("Полярне сяйво"),waves:tr("Шовкові хвилі"),orbit:tr("Орбіти"),eclipse:tr("Затемнення"),mesh:tr("Світлова сітка"),
  dusk:tr("Захід сонця"),stars:tr("Сузір’я"),plain:tr("Статичний градієнт"),image:tr("Власне фото"),video:tr("Відеофон MP4 / WebM"),youtube:'YouTube'
};
export function mediaSource(kind,value){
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
  if(slate.visible && slate.autoHide && slate.countdown && slate.endsAt && slate.endsAt<=now){
    slate.visible=false;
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

