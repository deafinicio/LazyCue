import fs from 'node:fs';
import path from 'node:path';

// First launch only. Publish the copy atomically. Never inherit credentials,
// device automation or network settings from the other installation.
export function copyProjects(from,to) {
  if(fs.existsSync(to)||!fs.existsSync(path.join(from,'state.json')))return false;
  const data=JSON.parse(fs.readFileSync(path.join(from,'state.json'),'utf8'));
  if(data.version!==1||!data.live?.slate||!data.live.timer||!Array.isArray(data.queue))
    throw Error('Unexpected LazyCue 1.x project format');
  fs.mkdirSync(path.dirname(to),{recursive:true});
  const temp=fs.mkdtempSync(to+'.import-');
  try{
    fs.writeFileSync(path.join(temp,'state.json'),JSON.stringify(data));
    for(const file of ['library.json','ballots.json']){
      const src=path.join(from,file);
      if(fs.existsSync(src)&&fs.lstatSync(src).isFile())fs.copyFileSync(src,path.join(temp,file));
    }
    const assets=path.join(from,'assets');
    if(fs.existsSync(assets)&&fs.lstatSync(assets).isDirectory()){
      fs.mkdirSync(path.join(temp,'assets'));
      for(const file of fs.readdirSync(assets,{withFileTypes:true})){
        if(file.isFile()&&/^[a-f0-9-]+\.(png|jpg|webp|gif|webm|mp4|woff2|json|svg)$/.test(file.name))
          fs.copyFileSync(path.join(assets,file.name),path.join(temp,'assets',file.name));
      }
    }
    fs.renameSync(temp,to);
    return true;
  }catch(error){
    fs.rmSync(temp,{recursive:true,force:true});
    throw error;
  }
}
