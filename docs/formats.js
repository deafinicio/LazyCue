export const sizes=['1280x720','1920x1080','2560x1440','3840x2160','1080x1920','720x1280','1080x1080'];
export const backgrounds={
  aurora:'Полярне сяйво',waves:'Шовкові хвилі',orbit:'Орбіти',eclipse:'Затемнення',mesh:'Світлова сітка',
  dusk:'Захід сонця',stars:'Сузір’я',plain:'Статичний градієнт',image:'Власне фото',video:'Відеофон MP4 / WebM',youtube:'YouTube'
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
  confetti:['Конфеті',4800],pulse:['Світлова рамка',2300],sweep:['Промінь світла',1800],
  focus:['Коло уваги',5000],arrow:['Стрілка',5000],line:['Підкреслення',5000],
  chat:['Відповідь у чаті',7000,'Напишіть відповідь у чаті'],
  vote:['Запрошення до голосування',7000,'Оберіть свій варіант'],
  countdown:['Відлік 3 → 2 → 1',3000],
  correct:['Правильна відповідь',5000,'Правильно!'],
  myth:['Міф',5500,'Міф'],fact:['Факт',5500,'Факт'],
  keypoint:['Головна думка',8000,'Варто запам’ятати'],
  applause:['Подяка',6000,'Дякуємо за участь!']
};
export const markers=['focus','arrow','line'];
export function effectDuration(fx){return effects[fx.kind]?.[1]?(fx.duration||effects[fx.kind][1]):0}

