import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { compile } from '../compiler.js';
import { createNodeRuntime } from '../runtime/node.js';

const javascript = 'text/javascript; charset=utf-8';
const files = [
  ['/', './index.html', 'text/html; charset=utf-8'],
  ['/App.css', '../../src/App.css', 'text/css; charset=utf-8'],
  ['/quiz.css', './quiz.css', 'text/css; charset=utf-8'],
  ['/logo.png', '../../src/components/Logo2.png', 'image/png'],
  ['/runtime/browser.js', '../runtime/browser.js', javascript],
  ['/runtime/shared.js', '../runtime/shared.js', javascript],
];

async function compileQuiz(name, entry = false) {
  const file = new URL(`./${name}.blood`, import.meta.url);
  return compile(await readFile(file, 'utf8'), { file: file.pathname, entry });
}

const port = Number(process.env.PORT ?? '8080');
if (!/^\d+$/.test(process.env.PORT ?? '8080') || port > 65535) {
  throw new Error('PORT must be an integer between 0 and 65535');
}

const [serverJs, clientJs, ...staticFiles] = await Promise.all([
  compileQuiz('server', true),
  compileQuiz('client', true),
  ...files.map(async ([path, file, contentType]) =>
    [path, { contentType, body: await readFile(new URL(file, import.meta.url)) }]),
]);
const assets = new Map(staticFiles);
assets.set('/client.js', { contentType: javascript, body: clientJs });
const { createProgram } = await import(`data:text/javascript;base64,${Buffer.from(serverJs).toString('base64')}`);
const runtime = createNodeRuntime({ host: '0.0.0.0', assets });
const server = createProgram(runtime).start(port);
await once(server, 'listening');
console.log(`Blood quiz listening on port ${runtime.Http.port(server)}`);
