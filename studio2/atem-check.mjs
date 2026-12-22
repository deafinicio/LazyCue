import {createSocket} from 'node:dgram';
import {once} from 'node:events';

// Simulate only the handshake on a private loopback port. No hardware commands.
export async function checkSwitch(device){
  const peer=createSocket('udp4');
  try{
    peer.bind(0,'127.0.0.1');
    await once(peer,'listening');
    let init=false;
    peer.on('message',(packet,remote)=>{
      const reply=hex=>peer.send(Buffer.from(hex,'hex'),remote.port,remote.address);
      if(packet[0]&16)reply('1014800100000000000000000200000000000000');
      else if(!init && packet[0]&128){
        init=true;
        reply('082480010000000000000001000c00005f7665720002001e000c0000496e436d00000000');
      }
    });
    const driver=await device.factory();
    const connect=driver.connect.bind(driver);
    driver.connect=()=>connect('127.0.0.1',peer.address().port);
    device.factory=async()=>driver;
    const ready=once(driver,'connected',{signal:AbortSignal.timeout(4000)});
    await Promise.all([ready,device.connect('192.168.0.100')]);
    if(!init||device.read().status!=='ready')throw Error('ATEM handshake');
  }finally{
    await device.close();
    peer.close();
  }
}
