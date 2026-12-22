import { createHash, randomUUID } from 'node:crypto';
const hash = s => createHash('sha256').update(s).digest('base64');
const obsError = message => Object.assign(new Error(message), { status: 502 });

// Only the local OBS instance is reachable. Password stays in memory for the handshake.
export class ObsBridge {
  constructor() { this.socket = null; this.connected = false; this.pending = new Map(); this.error = ''; }
  levels(){
    if(!this.connected||this.socket?.readyState!==1)return [];
    if(!this.meterTimeout)this.socket.send(JSON.stringify({op:3,d:{eventSubscriptions:1<<16}}));
    clearTimeout(this.meterTimeout);
    this.meterTimeout=setTimeout(()=>{
      this.meterTimeout=null;this.meters=[];
      if(this.connected&&this.socket?.readyState===1)this.socket.send(JSON.stringify({op:3,d:{eventSubscriptions:0}}));
    },2500);
    return this.meters||[];
  }
  setReconnect(enabled){
    this.reconnect=enabled;
    if(!enabled){clearTimeout(this.retry);this.retry=null}
    else if(this.error)this.scheduleRetry?.();
  }
  disconnect() {
    this.onDisconnect?.();
    this.reconnect=false;this.error='';this.scheduleRetry=null;
    clearTimeout(this.retry);this.retry=null;
    clearTimeout(this.meterTimeout);this.meterTimeout=null;this.meters=[];
    this.connected = false;
    this.socket?.close(); this.socket = null;
    for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(obsError('OBS відключено')); }
    this.pending.clear();
  }
  async connect({ port = 4455, password = '',reconnect=false } = {}) {
    const retry={port,password,reconnect:true};
    this.disconnect(); this.reconnect=reconnect===true;
    if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Неправильний порт OBS');
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}`, 'obswebsocket.json'); this.socket = ws;
      let settled = false;
      this.scheduleRetry=()=>{
        if(!this.reconnect||this.socket!==ws||this.retry)return;
        this.retry=setTimeout(()=>this.connect(retry).catch(()=>{}),4000);
        this.retry.unref();
      };
      const fail = message => {
        if (this.socket === ws) { if(!this.error)this.log?.('obs','offline · check WebSocket port and password'); this.connected = false; this.error = message; this.scheduleRetry?.(); }
        if (!settled) { settled = true; clearTimeout(timeout); reject(obsError(message)); }
      };
      const timeout = setTimeout(() => { fail('OBS не відповідає. Перевірте WebSocket Server Settings.'); ws.close(); }, 6000);
      ws.addEventListener('error', () => fail('OBS · перевірте WebSocket / check local WebSocket'));
      ws.addEventListener('close', () => {
        if (this.socket === ws) this.onDisconnect?.();
        fail('OBS · перевірте порт і пароль / check WebSocket port and password');
        if (this.socket === ws) for (const [id, p] of this.pending) { clearTimeout(p.timer); p.reject(obsError('OBS відключено')); this.pending.delete(id); }
      });
      ws.addEventListener('message', event => {
        try {
          const msg = JSON.parse(event.data), d = msg.d;
          if(this.socket!==ws)return;
          if(msg.op===5&&d.eventType==='InputVolumeMeters'){
            this.meters=(d.eventData.inputs||[]).slice(0,24).map(i=>({
              name:i.inputName,peak:Math.max(0,...(i.inputLevelsMul||[]).map(channel=>channel[1]||0))
            }));
            return;
          }
          if (msg.op === 0) {
            const identify = { rpcVersion: 1, eventSubscriptions: 0 };
            if (d.authentication) identify.authentication = hash(hash(password + d.authentication.salt) + d.authentication.challenge);
            ws.send(JSON.stringify({ op: 1, d: identify })); password = '';
          } else if (msg.op === 2 && !settled) {
            settled = true; clearTimeout(timeout); this.connected = true; this.error = ''; resolve(this.status());
          } else if (msg.op === 7) {
            const p = this.pending.get(d.requestId);
            if (!p) return;
            clearTimeout(p.timer); this.pending.delete(d.requestId);
            if (d.requestStatus.result) p.resolve(d.responseData || {});
            else p.reject(obsError(d.requestStatus.comment || `OBS: ${d.requestStatus.code}`));
          }
        } catch { fail('OBS · перевірте версію WebSocket / check WebSocket protocol');ws.close(); }
      });
    });
  }
  status() { return { connected: this.connected, error: this.error }; }
  request(requestType, requestData = {}) {
    if (!this.connected || this.socket?.readyState !== 1) return Promise.reject(obsError('Спочатку підключіть OBS'));
    return new Promise((resolve, reject) => {
      const requestId = randomUUID();
      const timer = setTimeout(() => { this.pending.delete(requestId); reject(obsError('OBS: час очікування вичерпано')); }, 5000);
      this.pending.set(requestId, { resolve, reject, timer });
      try {
        this.socket.send(JSON.stringify({ op: 6, d: { requestType, requestId, requestData } }));
      } catch {
        clearTimeout(timer);
        this.pending.delete(requestId);
        reject(obsError('OBS відключено / disconnected'));
      }
    });
  }
}
