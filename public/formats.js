export const sizes=['1280x720','1920x1080','2560x1440','3840x2160','1080x1920','720x1280','1080x1080'];
export const backgrounds={
  aurora:'Полярне сяйво',waves:'Шовкові хвилі',orbit:'Орбіти',eclipse:'Затемнення',mesh:'Світлова сітка',
  dusk:'Захід сонця',stars:'Сузір’я',plain:'Статичний градієнт',image:'Власне фото',video:'Відеофон MP4 / WebM',youtube:'YouTube поруч із таймером'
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
    const id=host==='youtu.be'?url.pathname.slice(1):url.pathname==='/watch'?url.searchParams.get('v'):url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
    return /^[\w-]{11}$/.test(id||'')?'https://www.youtube.com/watch?v='+id:'';
  }catch{return ''}
}
