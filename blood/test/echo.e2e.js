import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { EventEmitter, once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { WebSocket } from 'ws';
import { createNodeRuntime } from '../runtime/node.js';

const cli = fileURLToPath(new URL('../bloodc.js', import.meta.url));
const source = fileURLToPath(new URL('../examples/echo.blood', import.meta.url));
const bloodc = (...args) => promisify(execFile)(process.execPath, [cli, ...args], { timeout: 5000 });

test('CLI compiles Blood to an HTTP and WebSocket echo server for two clients', { timeout: 10000 }, async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'blood-echo-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const output = join(directory, 'echo.mjs');
  await bloodc('build', source, '--out', output);
  const { createProgram } = await import(pathToFileURL(output));
  const events = [];
  const lifecycle = new EventEmitter();
  const runtime = createNodeRuntime({ console: { log(message) {
    events.push(message);
    if (events.length === 2) lifecycle.emit('disconnected');
  } } });
  const server = createProgram(runtime).start(0);
  const clients = [];
  t.after(async () => {
    for (const client of clients) client.terminate();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });

  await once(server, 'listening');
  const authority = `127.0.0.1:${runtime.Http.port(server)}`;
  const response = await fetch(`http://${authority}/echo?unused=1`, { method: 'POST', body: 'hello' });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(await response.text(), 'POST: hello');
  assert.equal((await fetch(`http://${authority}/missing`)).status, 404);
  const oversized = await fetch(`http://${authority}/echo`, {
    method: 'POST',
    body: 'x'.repeat(1024 * 1024 + 1),
  });
  assert.equal(oversized.status, 413);

  const connect = async () => {
    const client = new WebSocket(`ws://${authority}/echo`);
    clients.push(client);
    const [greeting] = await once(client, 'message');
    assert.equal(greeting.toString(), 'ready');
    return client;
  };
  const ready = await Promise.all([connect(), connect()]);
  const disconnected = once(lifecycle, 'disconnected');
  await Promise.all(ready.map(async (client, index) => {
    const text = `player ${index + 1}`;
    const reply = once(client, 'message');
    client.send(text);
    assert.equal((await reply)[0].toString(), text);
    const closed = once(client, 'close');
    client.send('bye');
    await closed;
  }));
  await disconnected;
  assert.deepEqual(events, ['socket closed', 'socket closed']);
});

test('CLI runs an entry point and reports compile errors instead of emitting output', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'blood-cli-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const input = join(directory, 'hello.blood');
  await writeFile(input, 'fn main() needs { Console } { Console.log("hello"); }');
  assert.equal((await bloodc('run', input)).stdout, 'hello\n');
  assert.match((await bloodc('build', input)).stdout, /export function createProgram/);
  await writeFile(input, 'fn main() { Console.log("hello"); }');
  const output = join(directory, 'invalid.mjs');
  await assert.rejects(bloodc('build', input, '--out', output),
    (error) => error.code === 1 && /hello\.blood:1:13:.*needs \{ Console \}/.test(error.stderr));
  await assert.rejects(readFile(output), { code: 'ENOENT' });
});
