import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {networkInterfaces} from 'node:os';
import path from 'node:path';
import {privateIP} from '../lib/lan.mjs';

export function validPort(port){
  return Number.isInteger(port)&&port>=1024&&port<=65535;
}
export function adapters(interfaces){
  if(!interfaces)try{interfaces=networkInterfaces()}catch{return []}
  const seen=new Set(),result=[];
  for(const [name,rows] of Object.entries(interfaces)){
    for(const row of rows||[]){
      if(row.internal||row.family!=='IPv4'||!privateIP(row.address)||seen.has(row.address))continue;
      seen.add(row.address);
      const virtual=/virtual|hyper-v|vethernet|vpn|wsl|vmware|wintun|tun[0-9]|tailscale|docker|zerotier|wireguard/i.test(name);
      result.push({name,ip:row.address,virtual});
    }
  }
  return result.sort((a,b)=>Number(a.virtual)-Number(b.virtual)||
    Number(b.ip.startsWith('192.168.'))-Number(a.ip.startsWith('192.168.')));
}
const rule='LazyCue Studio 3 Alpha - Private LAN TCP 3000';
async function powershell(script,timeout=12000){
  const exe=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
  const {stdout}=await promisify(execFile)(exe,['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,timeout});
  return stdout.trim();
}
export async function diagnose(ip,port){
  if(!privateIP(ip)||!validPort(port)||!adapters().some(a=>a.ip===ip))throw Error('LAN IP');
  const result={profile:'?',rule:'?',ok:false};
  try{
    const response=await fetch('http://'+ip+':'+port+'/api/health',{redirect:'error',signal:AbortSignal.timeout(2200)});
    result.ok=response.ok&&(await response.json()).ok===true;
  }catch{}
  if(process.platform==='win32'){
    try{
      const app=process.execPath.replaceAll("'","''");
      const [profile,allowed]= (await powershell(`
        $i=Get-NetIPAddress -IPAddress '${ip}' -AddressFamily IPv4 | Select-Object -First 1
        $p=Get-NetConnectionProfile -InterfaceIndex $i.InterfaceIndex | Select-Object -First 1
        $status='?'
        try {
          $rules=Get-NetFirewallRule -DisplayName '${rule}' -ErrorAction Stop
          $status='off'
          foreach($r in $rules){
            if(($r | Get-NetFirewallApplicationFilter).Program -eq '${app}' -and
              $r.Enabled -eq 'True' -and $r.Action -eq 'Allow' -and $r.Profile -eq 'Private'){
              $status=($r | Get-NetFirewallPortFilter).LocalPort
            }
          }
        }catch{}
        Write-Output ("$($p.NetworkCategory)|$status")
      `)).split('|');
      result.profile=profile||'?';result.rule=allowed||'?';
    }catch{}
  }
  return result;
}

// The installer owns the rule. Change only its TCP port, retaining Private / LocalSubnet.
export async function matchFirewall(port){
  if(!validPort(port)||process.platform!=='win32')throw Error('LAN port');
  const app=process.execPath.replaceAll("'","''");
  const args='advfirewall firewall set rule name="'+rule+'" program="'+app+'" dir=in protocol=TCP new localport='+port+' profile=private remoteip=LocalSubnet action=allow enable=yes';
  const code=await powershell(`$ErrorActionPreference='Stop'
    $p=Start-Process -FilePath "$env:SystemRoot\\System32\\netsh.exe" -Verb RunAs -WindowStyle Hidden -Wait -PassThru -ArgumentList '${args}'
    Write-Output $p.ExitCode`,60000);
  if(code!=='0')throw Error('LAN rule');
}
