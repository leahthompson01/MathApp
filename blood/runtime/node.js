import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { commonEffects } from './shared.js';

const maxPayload = 1024 * 1024;

function send(socket, text) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(text);
}

export function createNodeRuntime({ host = '127.0.0.1', assets = new Map(), ...options } = {}) {
  const attached = new WeakSet();
  const handles = new WeakMap();
  const sockets = new Map();
  return {
    ...commonEffects(options),
    Http: {
      listen(port, handler) {
        const server = createServer(async (incoming, outgoing) => {
          try {
            const chunks = [];
            let bytes = 0;
            for await (const chunk of incoming.iterator({ destroyOnReturn: false })) {
              bytes += chunk.length;
              if (bytes > maxPayload) {
                outgoing.writeHead(413, { Connection: 'close' }).end();
                return;
              }
              chunks.push(chunk);
            }
            const request = {
              method: incoming.method,
              path: incoming.url.split('?', 1)[0],
              body: Buffer.concat(chunks).toString('utf8'),
            };
            const asset = assets.get(request.path);
            const response = asset && (request.method === 'GET' || request.method === 'HEAD')
              ? { status: 200, ...asset }
              : handler(request);
            outgoing.writeHead(response.status, { 'Content-Type': response.contentType }).end(response.body);
          } catch {
            if (!outgoing.headersSent) outgoing.writeHead(500).end();
            else outgoing.destroy();
          }
        });
        return server.listen(port, host);
      },
      port(server) {
        const address = server.address();
        if (!address) throw new Error('HTTP server is not listening yet');
        return address.port;
      },
      method: (request) => request.method,
      path: (request) => request.path,
      body: (request) => request.body,
      response(status, contentType, body) {
        if (status < 200 || status > 599) throw new RangeError('invalid HTTP response status');
        return { status, contentType, body };
      },
    },
    WebSocket: {
      attach(server, path, onOpen, onMessage, onClose) {
        if (attached.has(server)) throw new Error('only one WebSocket endpoint per server is supported');
        attached.add(server);
        const endpoint = new WebSocketServer({ server, path, maxPayload });
        endpoint.on('error', () => endpoint.close());
        endpoint.on('connection', (socket) => {
          const id = randomUUID();
          handles.set(socket, id);
          sockets.set(id, socket);
          const notify = (callback, ...args) => {
            try { callback(socket, ...args); }
            catch { socket.close(1011); }
          };
          socket.on('error', () => socket.terminate());
          socket.once('close', () => {
            sockets.delete(id);
            notify(onClose);
            handles.delete(socket);
          });
          socket.on('message', (data, binary) => {
            if (binary) socket.close(1003);
            else notify(onMessage, data.toString('utf8'));
          });
          notify(onOpen);
        });
      },
      send,
      id: (socket) => handles.get(socket) ?? '',
      sendTo(id, text) {
        send(sockets.get(id), text);
      },
      close(socket) {
        socket.close();
      },
    },
  };
}
