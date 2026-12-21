import {execFile} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {InputError} from './state.mjs';

const failure=()=>new InputError('OBS · введіть пароль ще раз / re-enter password or disable Windows password storage');

// A fixed PowerShell program calls Windows DPAPI. Both the password and the
// protected blob travel through pipes, never command arguments or diagnostics.
function transform(protect,bytes){
  const exe=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
  const script=[
    "$ErrorActionPreference='Stop'",
    'Add-Type -AssemblyName System.Security',
    '$data=[Convert]::FromBase64String([Console]::ReadLine())',
    '$scope=[Security.Cryptography.DataProtectionScope]::CurrentUser',
    '$entropy=[Text.Encoding]::UTF8.GetBytes("LazyCue OBS WebSocket")',
    '$outputBytes=[Security.Cryptography.ProtectedData]::'+(protect?'Protect':'Unprotect')+'($data,$entropy,$scope)',
    '[Console]::Write([Convert]::ToBase64String($outputBytes))'
  ].join('\n');
  return new Promise((resolve,reject)=>{
    const child=execFile(exe,['-NoProfile','-NonInteractive','-Command',script],
      {windowsHide:true,timeout:8000,maxBuffer:32768},(error,out)=>{
        if(error||!out)reject(failure());
        else resolve(Buffer.from(out.trim(),'base64'));
      });
    child.stdin.on('error',()=>reject(failure()));
    child.stdin.end(bytes.toString('base64')+'\n');
  });
}

export function obsPassword(dir){
  const file=path.join(dir,'obs.dpapi');
  const available=process.platform==='win32';
  let generation=0;
  return {
    available,
    get saved(){return available&&fs.existsSync(file)},
    clear(){
      generation++;
      if(available)fs.rmSync(file,{force:true});
    },
    async save(port,password){
      if(!available||!password||typeof password!=='string')throw failure();
      const id=++generation;
      const blob=await transform(true,Buffer.from(JSON.stringify({port,password})));
      if(id!==generation)throw failure();
      fs.writeFileSync(file+'.tmp',blob,{mode:0o600});
      fs.renameSync(file+'.tmp',file);
    },
    async read(port){
      if(!this.saved)return '';
      const id=generation;
      try{
        if(fs.statSync(file).size>16384)throw failure();
        const saved=JSON.parse((await transform(false,fs.readFileSync(file))).toString());
        if(id!==generation||saved.port!==port||typeof saved.password!=='string')throw failure();
        return saved.password;
      }catch{throw failure()}
    }
  };
}
