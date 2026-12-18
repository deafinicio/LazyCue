import os from 'node:os';
import dgram from 'node:dgram';
import {isIPv4} from 'node:net';
export function privateIP(ip){
 return isIPv4(ip)&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
}
export function nearby(ip,interfaces){
 if(ip==='127.0.0.1')return true;
 if(!privateIP(ip))return false;
 if(!interfaces)try{interfaces=os.networkInterfaces()}catch{return false}
 const number=s=>s.split('.').reduce((n,x)=>(n<<8)|Number(x),0);
 return Object.values(interfaces).flat().some(a=>a&&privateIP(a.address)&&isIPv4(a.netmask)&&((number(a.address)^number(ip))&number(a.netmask))===0);
}
export function announce(port,open,onError=()=>{},onReady=()=>{}){
 const udp=dgram.createSocket('udp4');
 udp.on('error',error=>{onError(error);try{udp.close()}catch{}});
 udp.on('message',(msg,r)=>{
  // Respond in the caller's dialect while operator PCs upgrade independently.
  if (msg.length !== 45 && msg.length !== 46) return;
  const match = /^(LAZYCUE|OVERLAZY)_FIND ([a-f0-9]{32})$/.exec(msg.toString());
  if (match && nearby(r.address))
    udp.send(match[1]+' '+match[2]+' '+port+' '+(open?'open':'code'),r.port,r.address,()=>{});
 });
 udp.bind(49315,onReady);udp.unref();
 return ()=>{try{udp.close()}catch{}};
}
