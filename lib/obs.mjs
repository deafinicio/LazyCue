import { createHash, randomUUID } from 'node:crypto';
const hash = s => createHash('sha256').update(s).digest('base64');
const obsError = message => Object.assign(new Error(message), { status: 502 });

// Only the local OBS instance is reachable. Password stays in memory for the handshake.
export class ObsBridge {
  constructor() { this.socket = null; this.connected = false; this.pending = new Map(); this.error = ''; }
  disconnect() {
    this.connected = false;
    this.socket?.close(); this.socket = null;
    for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(obsError('OBS відключено')); }
    this.pending.clear();
  }
  async connect({ port = 4455, password = '' } = {}) {
    this.disconnect(); this.error = '';
    if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Неправильний порт OBS');
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}`, 'obswebsocket.json'); this.socket = ws;
      let settled = false;
      const fail = message => {
        if (this.socket === ws) { this.connected = false; this.error = message; }
        if (!settled) { settled = true; clearTimeout(timeout); reject(obsError(message)); }
      };
      const timeout = setTimeout(() => { fail('OBS не відповідає. Перевірте WebSocket Server Settings.'); ws.close(); }, 6000);
      ws.addEventListener('error', () => fail('Не вдалося підключитися до локального OBS'));
      ws.addEventListener('close', () => {
        fail('З’єднання OBS закрите. Перевірте пароль і повторіть підключення.');
        if (this.socket === ws) for (const [id, p] of this.pending) { clearTimeout(p.timer); p.reject(obsError('OBS відключено')); this.pending.delete(id); }
      });
      ws.addEventListener('message', event => {
        try {
          const msg = JSON.parse(event.data), d = msg.d;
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
        } catch (error) { fail(error.message); }
      });
    });
  }
  status() { return { connected: this.connected, error: this.error }; }
  request(requestType, requestData = {}) {
    if (!this.connected) return Promise.reject(obsError('Спочатку підключіть OBS'));
    return new Promise((resolve, reject) => {
      const requestId = randomUUID();
      const timer = setTimeout(() => { this.pending.delete(requestId); reject(obsError('OBS: час очікування вичерпано')); }, 5000);
      this.pending.set(requestId, { resolve, reject, timer });
      this.socket.send(JSON.stringify({ op: 6, d: { requestType, requestId, requestData } }));
    });
  }
}
