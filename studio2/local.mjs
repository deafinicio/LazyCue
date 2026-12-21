// Use the same API, parsers, media ranges and SSE streams without opening a port.
import http from 'node:http';
import { duplexPair, Readable } from 'node:stream';

export const origin = 'http://127.0.0.1';

export function localTransport(studio) {
  const router = http.createServer(studio.server.listeners('request')[0]);
  const credentials = studio.desktopSession();
  function serve(request) {
    const url = new URL(request.url);
    if (url.origin !== origin || !['GET','POST','HEAD'].includes(request.method))
      return new Response(null, {status:403});
    const headers = {host:url.host, cookie:credentials};
    for (const key of ['origin','content-type','range','last-event-id']) {
      if (request.headers.has(key)) headers[key] = request.headers.get(key);
    }
    return new Promise((resolve,reject) => {
      const out = http.request(url, {
        method:request.method, headers, signal:request.signal,
        createConnection() {
          const [client, peer] = duplexPair();
          Object.defineProperty(peer,'remoteAddress',{value:'127.0.0.1'});
          router.emit('connection',peer);
          return client;
        }
      }, res => {
        const headers = new Headers();
        for (const [key,val] of Object.entries(res.headers)) {
          if (!['connection','keep-alive','transfer-encoding','set-cookie'].includes(key)) headers.set(key,val);
        }
        const empty = request.method === 'HEAD' || [204,304].includes(res.statusCode);
        if (empty) res.resume();
        resolve(new Response(empty ? null : Readable.toWeb(res),{status:res.statusCode,headers}));
      });
      out.on('error',reject);
      if (request.body) Readable.fromWeb(request.body).on('error',e=>out.destroy(e)).pipe(out);
      else out.end();
    });
  }
  return {serve, close:()=>router.closeAllConnections()};
}
