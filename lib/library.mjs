import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {InputError} from './state.mjs';

const movieLimit=128*1024*1024;
const validFile=/^[a-f0-9-]+\.(?:png|jpg|webp|gif|webm|mp4|svg|json|woff2)$/;
export function mediaLibrary(dataDir,notify,log=()=>{}){
  const folder=path.join(dataDir,'assets'), index=path.join(dataDir,'library.json');
  let rows = {};
  if (fs.existsSync(index)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(index,'utf8'));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new SyntaxError();
      rows = parsed;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      fs.copyFileSync(index, index+'.'+Date.now()+'.unreadable',fs.constants.COPYFILE_EXCL);
      log('library','invalid index · recovered files by name');
    }
  }
  const items=new Map();
  for(const id of fs.readdirSync(folder).filter(name=>validFile.test(name))){
    const asset='/assets/'+id;
    const row=rows[asset];
    const stat=fs.statSync(path.join(folder,id));
    if (!stat.isFile()) continue;
    const name=typeof row?.name==='string' && row.name.trim() ? row.name : id.split('.')[0];
    const duration=Number.isFinite(row?.duration) && row.duration>0 && row.duration<=86400000 ? row.duration : 0;
    items.set(asset,{asset,name,ext:id.split('.')[1],size:stat.size,duration});
  }
  const list=()=>Array.from(items.values()).reverse();
  function save(){
    fs.writeFileSync(index+'.tmp',JSON.stringify(Object.fromEntries(items)));
    fs.renameSync(index+'.tmp',index);
    notify();
  }
  function label(value){
    const result=String(value??'').replace(/[\x00-\x1f\\/]/g,'').trim().slice(0,160);
    if(!result)throw new InputError('Введіть назву / Enter a name');
    return result;
  }
  function register(id,original,duration=0){
    const asset='/assets/'+id,ext=id.split('.')[1];
    const row={asset,ext,name:label(String(original||id).replace(/\.[^.]+$/,'')||id),size:fs.statSync(path.join(folder,id)).size,duration};
    items.set(asset,row);
    try{save()}catch(error){items.delete(asset);throw error}
    return row;
  }
  function edit({action,asset,name,duration},state){
    const row=items.get(asset);
    if(!row)throw new InputError('Файл не знайдено / File missing');
    if(action==='duration'&&!row.duration&&/\.(webm|mp4)$/.test(row.asset)&&Number.isInteger(duration)&&duration>0&&duration<=86400000){row.duration=duration;save()}else if(action==='rename'){
      const previous=row.name;
      row.name=label(name);
      try{save()}catch(error){row.name=previous;throw error}
    }else if(action==='delete'){
      // Include saved scenes, inactive projects, buttons and an armed countdown.
      const used=p=>[p.scenes,p.presets,p.pads,p.artDraft,p.live?.images,p.live?.design,
        p.live?.slate?.visible&&p.live.slate,p.live?.logo?.visible&&p.live.logo]
        .some(x=>x&&JSON.stringify(x).includes(asset));
      if([state,...Object.values(state.archive||{})].some(used))
        throw new InputError('Файл використовується в ефірі, сцені, проєкті чи кнопці / File in use by output, scene, project or pad');
      fs.unlinkSync(path.join(folder,path.basename(asset)));
      items.delete(asset);
      save();
    }else throw new InputError('Action');
    return list();
  }
  async function uploadMovie(req,url){
    const ext=url.searchParams.get('ext'),duration=Number(url.searchParams.get('duration'));
    if(!['webm','mp4'].includes(ext)||!Number.isFinite(duration)||duration<1||duration>86400000)throw new InputError('MP4 / WebM');
    if(items.size>=100)throw new InputError('100 assets');
    const size=Number(req.headers['content-length']);
    if(!Number.isInteger(size)||size<12||size>movieLimit)throw new InputError('128 MB');
    const id=randomUUID()+'.'+ext,file=path.join(folder,id),temp=file+'.part';
    let written=0;
    try{
      const out=await fs.promises.open(temp,'wx');
      try{
        for await(const chunk of req){
          written+=chunk.length;
          if(written>size)throw new InputError('128 MB');
          await out.writeFile(chunk);
        }
      }finally{await out.close()}
      const head=Buffer.alloc(12);
      const fd=fs.openSync(temp,'r');
      try{fs.readSync(fd,head)}finally{fs.closeSync(fd)}
      if(written!==size||(ext==='mp4'?head.toString('latin1',4,8)!=='ftyp':head.readUInt32BE()!==0x1a45dfa3))
        throw new InputError('Invalid MP4 / WebM');
      if(items.size>=100)throw new InputError('100 assets');
      fs.renameSync(temp,file);
      try{return register(id,url.searchParams.get('name'),duration)}
      catch(error){fs.rmSync(file,{force:true});throw error}
    }finally{fs.rmSync(temp,{force:true})}
  }
  const has=asset=>items.has(asset) && fs.existsSync(path.join(folder,path.basename(asset)));
  return {list,register,edit,uploadMovie,has};
}

// Browsers probe the end of MP4 files for metadata before playback.
export function sendMovie(req,res,file,type){
  const size=fs.statSync(file).size;
  let start=0,end=size-1;
  const range=req.headers.range;
  const headers={'Content-Type':type,'Accept-Ranges':'bytes','Cache-Control':'private, no-cache'};
  if(range){
    const m=/^bytes=(\d*)-(\d*)$/.exec(range);
    if(m){
      start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
      if(m[1]&&m[2])end=Math.min(Number(m[2]),end);
    }
    if(!m||start>end||start>=size){
      res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end();
    }
    headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
  }
  res.writeHead(range?206:200,{...headers,'Content-Length':end-start+1});
  if(req.method==='HEAD')return res.end();
  const stream=fs.createReadStream(file,{start,end});
  res.on('close',()=>stream.destroy());
  stream.on('error',()=>res.destroy()).pipe(res);
}
