import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { ObsBridge } from '../lib/obs.mjs';
const hash=s=>createHash('sha256').update(s).digest('base64');

// Minimal OBS protocol peer, not a production WebSocket implementation.
async function fakeObs(t) {
  const sockets=new Set(),calls=[],server=http.createServer();
  const send=(socket,data)=>{const body=Buffer.from(JSON.stringify(data));let header;if(body.length<126)header=Buffer.from([129,body.length]);else{header=Buffer.alloc(4);header[0]=129;header[1]=126;header.writeUInt16BE(body.length,2);}socket.write(Buffer.concat([header,body]));};
  server.on('upgrade',(req,socket)=>{
    sockets.add(socket);socket.on('close',()=>sockets.delete(socket));socket.on('error',()=>{});
    const accept=createHash('sha1').update(req.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\nSec-WebSocket-Protocol: obswebsocket.json\r\n\r\n`);
    send(socket,{op:0,d:{rpcVersion:1,obsWebSocketVersion:'5.6.0',authentication:{salt:'test-salt',challenge:'test-challenge'}}});
    let buffer=Buffer.alloc(0);
    socket.on('data',chunk=>{
      buffer=Buffer.concat([buffer,chunk]);
      while(buffer.length>=2){
        const op=buffer[0]&15,masked=!!(buffer[1]&128);let len=buffer[1]&127,offset=2;
        if(len===126){if(buffer.length<4)return;len=buffer.readUInt16BE(2);offset=4;}
        if(len===127){socket.destroy();return;}
        if(buffer.length<offset+(masked?4:0)+len)return;
        const mask=masked?buffer.subarray(offset,offset+4):null;offset+=masked?4:0;
        const body=Buffer.from(buffer.subarray(offset,offset+len));buffer=buffer.subarray(offset+len);
        if(mask)for(let i=0;i<body.length;i++)body[i]^=mask[i%4];
        if(op===8){socket.end(Buffer.from([136,0]));return;}
        if(op!==1)continue;
        const message=JSON.parse(body.toString());
        if(message.op===1){assert.equal(message.d.authentication,hash(hash('test-passwordtest-salt')+'test-challenge'));send(socket,{op:2,d:{negotiatedRpcVersion:1}});}
        if(message.op===6){calls.push(message.d);const data=message.d.requestType==='GetInputList'?{inputs:[{inputName:'ATEM',inputKind:'dshow_input'}]}:{};send(socket,{op:7,d:{requestId:message.d.requestId,requestStatus:{result:true,code:100},responseData:data}});}
      }
    });
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{for(const s of sockets)s.destroy();await new Promise(resolve=>server.close(resolve));});
  return {port:server.address().port,calls};
}
test('OBS bridge authenticates with protocol 5 challenge and sends real filter RPCs',async t=>{
  const peer=await fakeObs(t),obs=new ObsBridge();t.after(()=>obs.disconnect());
  await obs.connect({port:peer.port,password:'test-password'});
  assert.equal(obs.status().connected,true);
  const inputs=await obs.request('GetInputList');assert.equal(inputs.inputs[0].inputName,'ATEM');
  await obs.request('SetSourceFilterSettings',{sourceName:'ATEM',filterName:'Освітній LUT',filterSettings:{clut_amount:.5},overlay:true});
  assert.equal(peer.calls[1].requestType,'SetSourceFilterSettings');assert.equal(peer.calls[1].requestData.filterSettings.clut_amount,.5);
  obs.disconnect();assert.equal(obs.status().connected,false);
});
test('OBS retry is opt-in on an initial error, and disconnect cancels it',async t=>{
  const original=globalThis.WebSocket;
  t.after(()=>{globalThis.WebSocket=original});
  globalThis.WebSocket=class extends EventTarget{
    constructor(){super();queueMicrotask(()=>this.dispatchEvent(new Event('error')))}
    close(){}
  };
  const obs=new ObsBridge();
  await assert.rejects(obs.connect({port:4455}));
  assert.ok(!obs.retry);
  obs.setReconnect(true);assert.ok(obs.retry);
  obs.setReconnect(false);assert.ok(!obs.retry);
  await assert.rejects(obs.connect({reconnect:true}));assert.ok(obs.retry);
  obs.disconnect();assert.ok(!obs.retry);
});
