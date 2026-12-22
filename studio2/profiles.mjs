import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import fs from 'node:fs';

export const profiles=[720,1080].flatMap(height=>[25,30000,30,50,60000,60].map(num=>{
  const den=num>=30000?1001:1,fps=num/den;
  return {id:height+'p'+Number(fps.toFixed(2)),width:height*16/9,height,fps,num,den,
    rate:den===1?String(num):num+'/'+den};
}));
export function profile(id='1080p30'){
  const selected=profiles.find(p=>p.id===id);
  if(!selected)throw Error('Unknown output profile');
  return selected;
}

// Only walk Matroska master elements on the path to Video/Colour. IDs
// inside SeekHead or compressed frame data are not colour declarations.
export function matrix(bytes,override='auto'){
  if(override==='bt709'||override==='bt601')return override;
  const data=Buffer.from(bytes.buffer,bytes.byteOffset,Math.min(bytes.length,65536));
  function read(pos,id){
    if(!data[pos])return null;
    const size=Math.clz32(data[pos])-23;
    if(size>(id?4:8)||pos+size>data.length)return null;
    let value=id?data[pos]:data[pos]&(255>>size);
    for(let i=1;i<size;i++)value=value*256+data[pos+i];
    return {value,end:pos+size};
  }
  function walk(pos,end,depth){
    const path=[0x18538067,0x1654ae6b,0xae,0xe0,0x55b0,0x55b1];
    while(pos<end){
      const id=read(pos,true);
      const size=id&&read(id.end,false);
      if(!size||size.end>end||id.value===0x1f43b675)break;
      const next=Math.min(size.end+size.value,end);
      if(id.value===path[depth]){
        if(depth===path.length-1){
          if(size.value>=1&&size.value<=4&&size.end+size.value<=end)
            return data.readUIntBE(size.end,size.value);
        }else{
          const result=walk(size.end,next,depth+1);
          if(result!==undefined)return result;
        }
      }
      pos=next;
    }
  }
  return walk(0,data.length,0)===1?'bt709':'bt601';
}

export function colorArgs(source){
  // Untagged Chromium software VP8 uses limited-range BT.601 coefficients.
  // Preserve luma range and SDR tone, changing only the YUV matrix if needed.
  return ['-vf',source==='bt709'?'setparams=colorspace=bt709:range=tv:color_primaries=bt709:color_trc=bt709'
    :'colorspace=iall=bt601-6-625:all=bt709:irange=tv:range=tv:fast=1',
    '-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709'];
}

// Only the main process provides a completed recording path. Preserve the
// original WebM even when conversion is interrupted or the disk fills up.
export async function export709(binary,input,override){
  const file=await fs.promises.open(input,'r');
  const header=Buffer.alloc(65536);
  let source;
  try{
    const {bytesRead}=await file.read(header);
    source=matrix(header.subarray(0,bytesRead),override);
  }finally{await file.close()}
  const output=input.replace(/\.webm$/i,'.bt709.mp4');
  await promisify(execFile)(binary,['-nostdin','-n','-loglevel','error','-i',input,
    ...colorArgs(source),'-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p',
    '-c:a','aac','-b:a','192k','-movflags','+faststart',output],{windowsHide:true});
  return output;
}
