// The server owns filenames. The UI works exclusively with stable asset URLs.
export function createLibrary({askText,$,en,esc,request,read,nav,safe,toast,studio,proof}){
  const t=(uk,eng)=>en?eng:uk;
  const movie=a=>/\.(webm|mp4)$/.test(a);
  const raster=a=>/\.(png|jpg|webp|gif)$/.test(a);
  const entry=a=>read().library.find(x=>x.asset===a);
  const title=a=>entry(a)?.name||a.split('/').pop();
  const playable=()=>read().library.filter(r=>movie(r.asset)&&r.duration);
  let current='',generation=0;
  function clip(asset,audio){
    const row=entry(asset);
    if(!row?.duration)throw Error(t('Виберіть ролик','Choose a clip'));
    return {source:asset,duration:row.duration,audio:!!audio};
  }
  function populate(select,rows){
    if(!select)return;
    const last=select.value;
    select.replaceChildren(select.options[0],...rows.map(r=>new Option(r.name+'.'+r.ext,r.asset)));
    select.value=rows.some(r=>r.asset===last)?last:'';
  }
  function update(rows){
    const meta=read();
    meta.library=rows;
    meta.assetList=rows.map(r=>r.asset).filter(raster);
    meta.mediaList=rows.map(r=>r.asset).filter(a=>!raster(a));
    populate($('#editor select[name=asset]'),rows.filter(r=>raster(r.asset)));
    populate($('#editor select[name=after]'),playable());
    populate($('#properties select[data-field=asset]'),rows.filter(r=>r.ext!=='woff2'));
    const caption=$('#clip-title');
    if(caption){
      if(!entry(current)){nav('canvas');return}
      caption.textContent=title(current);
    }
    render();
  }
  async function refresh(){
    const n=++generation,rows=await request('/api/library');
    if(n===generation)update(rows);
  }
  function render(){
    const body=$('#media-list');if(!body)return;
    const search=$('#media-search').value.trim().toLowerCase();
    const rows=read().library.filter(r=>(r.name+'.'+r.ext).toLowerCase().includes(search));
    body.innerHTML=rows.map(r=>{
      const video=movie(r.asset);
      return '<tr data-asset="'+esc(r.asset)+'"><td>'+esc(r.name)+'</td><td>'+esc(r.ext.toUpperCase())+'</td><td>'+
        (r.duration?(r.duration/1000).toFixed(1)+' '+t('с','s'):'—')+'</td><td>'+
        '<button data-media="preview">'+t('＋ У прев’ю','＋ Preview')+'</button>'+
        (raster(r.asset)||video?'<button data-media="layer">'+t('＋ У макет','＋ Layout')+'</button>':'')+
        '<button data-media="rename">'+t('Перейменувати','Rename')+'</button>'+
        '<button class="remove-file" data-media="delete">'+t('Видалити','Delete')+'</button></td></tr>';
    }).join('')||'<tr><td colspan="4">'+t('Немає файлів. Завантажте медіа або змініть пошук.','No files. Upload media or change your search.')+'</td></tr>';
  }
  function mount(tab){
    const demo=read().demo;
    $('#editor').insertAdjacentHTML('afterbegin',`
      <div class="studio-tools media-tools">
        ${tab==='canvas'?'':'<button type="button" data-tab="canvas">← '+t('До редактора шарів','Back to layers')+'</button>'}
        <button type="button" data-tab="logo" class="${tab==='logo'?'primary':''}">${t('Окреме зображення','Single image')}</button>
        <label class="upload-button">＋ ${t('Завантажити','Upload')}<input type="file" multiple id="media-upload" accept=".png,.jpg,.jpeg,.gif,.webp,.mp4,.webm${demo?'':',.svg,.json,.woff2'}"></label>
        <span id="upload-progress" role="status">${demo?'1 MB':t('Відео до 128 МБ','Video up to 128 MB')}</span>
      </div>
      <details id="media-library" open><summary>${t('Медіатека','Media library')}</summary>
        <input type="search" id="media-search" placeholder="${t('Знайти файл','Find a file')}">
        <div class="media-scroll"><table><thead><tr><th>${t('Назва','Name')}</th><th>${t('Тип','Type')}</th><th>${t('Час','Time')}</th><th>${t('Дії','Actions')}</th></tr></thead><tbody id="media-list"></tbody></table></div>
      </details>`);
    render();
    $('#media-search').oninput=render;
    $('#media-upload').onchange=e=>safe(async()=>{
      const input=e.target,files=[...input.files],note=$('#upload-progress');
      input.disabled=true;
      try{
        for(const file of files){
          note.textContent=file.name+' …';
          await upload(file);
        }
        toast(t('Додано до медіатеки','Added to library'));
      }finally{input.value='';input.disabled=false;note.textContent='';await refresh()}
    });
    $('#media-list').onclick=e=>safe(async()=>{
      const action=e.target.dataset.media;if(!action)return;
      const asset=e.target.closest('tr').dataset.asset;
      if(action==='preview'||action==='layer'){
        if(movie(asset)&&action==='preview'){
          if(!entry(asset).duration){
            const duration=await measure(asset);
            update(await request('/api/library',{action:'duration',asset,duration}));
          }
          current=asset;nav('clip');
        }else if(raster(asset)&&action==='preview'){
          nav('logo');$('#logo-form').elements.asset.value=asset;proof();
        }else{
          if(!$('#drawing'))nav('canvas');
          studio.addAsset(asset);
        }
        return;
      }
      const name=action==='rename'?await askText(t('Нова назва без розширення','New name without extension'),title(asset)):undefined;
      if(action==='rename'&&!name)return;
      if(action==='delete'){
        if(studio.inDraft(asset))throw Error(t('Спочатку приберіть файл із чернетки макета.','Remove this file from the layout draft first.'));
        if(!confirm(t('Видалити файл зі спільної медіатеки?','Delete file from the shared library?')+'\n'+title(asset)))return;
      }
      ++generation;
      update(await request('/api/library',{action,asset,name}));
      if(action==='delete')proof();
    });
  }
  async function measure(src){
    const video=document.createElement('video');
    try{
      await new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error(t('Відео не завантажилося','Video timed out'))),15000);
        video.onloadedmetadata=()=>{clearTimeout(timer);resolve()};
        video.onerror=()=>{clearTimeout(timer);reject(Error(t('Не вдалося прочитати відео. Перевірте кодек.','Cannot read video. Check the codec.')))};
        video.preload='metadata';video.muted=true;video.src=src;
      });
      if(!video.videoWidth||!Number.isFinite(video.duration)||!video.duration)throw Error(t('Невідома тривалість відео','Unknown video duration'));
      return Math.ceil(video.duration*1000);
    }finally{video.removeAttribute('src');video.load()}
  }
  async function upload(file){
    const ext=file.name.toLowerCase().split('.').pop(),name=file.name;
    const video=movie('.'+ext),demo=read().demo;
    const max=demo?1:video?128:['svg','json','woff2'].includes(ext)?10:5;
    if(file.size>max*1048576)throw Error(max+' MB');
    let duration=0,result;
    if(video){
      const src=URL.createObjectURL(file);
      try{duration=await measure(src)}finally{URL.revokeObjectURL(src)}
    }
    if(video&&!demo){
      const res=await fetch('/api/movie?'+new URLSearchParams({ext,duration,name}),{method:'POST',body:file});
      result=await res.json();if(!res.ok)throw Error(result.error);
    }else{
      const data=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(file)});
      result=demo||raster('.'+ext)||ext==='jpeg'?await request('/api/assets',{name,data,duration}):
        await request('/api/media',{name,ext,encoded:data.split(',')[1]});
    }
    await refresh();return result.asset;
  }
  return {mount,update,refresh,upload,clip,title,playable,current:()=>current};
}
