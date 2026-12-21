// 3D .cube data is red-fastest, matching the texture x/y/z order.
export function parseCube(text){
  if(typeof text!=='string'||text.length>12000000)throw Error('LUT size');
  let size,bytes,n=0;
  for(const raw of text.split('\n')){
    const line=raw.split('#')[0].trim();
    if(!line||line.startsWith('TITLE '))continue;
    const fields=line.split(/\s+/);
    if(fields[0]==='LUT_3D_SIZE'){
      size=Number(fields[1]);
      if(bytes||!Number.isInteger(size)||size<2||size>65)throw Error('LUT size 2–65');
      bytes=new Uint8Array(size**3*3);
      continue;
    }
    if(/^DOMAIN_(MIN|MAX)$/.test(fields[0])){
      if(fields.length!==4||fields.slice(1).some(x=>Number(x)!==Number(fields[0]==='DOMAIN_MAX')))throw Error('LUT domain 0–1');
      continue;
    }
    if(!bytes||fields.length!==3||n>=bytes.length)throw Error('3D .cube');
    for(const field of fields){
      const v=Number(field);
      if(!Number.isFinite(v))throw Error('LUT number');
      bytes[n++]=Math.round(255*Math.max(0,Math.min(v,1)));
    }
  }
  if(!bytes||n!==bytes.length)throw Error('Incomplete LUT');
  return {size,bytes};
}
