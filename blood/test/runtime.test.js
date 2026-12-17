import assert from 'node:assert/strict';
import test from 'node:test';
import { createBrowserRuntime } from '../runtime/browser.js';
import { createNodeRuntime } from '../runtime/node.js';
import { load } from './helpers.js';

test('programs can use injected Console, Clock, and Random capabilities', async () => {
  const messages = [];
  const runtime = createNodeRuntime({
    console: { log: (message) => messages.push(message) },
    now: () => 100,
    random: () => 0.99,
  });
  const program = await load(`
fn main() -> Int needs { Clock, Console, Random } {
  Console.log("ready");
  return Clock.now() + Random.int(2, 4);
}
`, runtime);
  assert.equal(program.main(), 104);
  assert.deepEqual(messages, ['ready']);
  assert.throws(() => runtime.Random.int(4, 2), /invalid Random.int range/);
});

test('compiled browser programs can read and update DOM text, and register callbacks', async () => {
  const listeners = new Map();
  const button = {
    textContent: 'Start',
    addEventListener: (event, listener) => listeners.set(event, listener),
  };
  const controls = new Map([['play', button], ['answer', { value: '<42>' }]]);
  const runtime = createBrowserRuntime({ document: { getElementById: (id) => controls.get(id) } });
  const program = await load(`
fn clicked() needs { Dom } {
  Dom.setText("play", Dom.value("answer"));
}
fn main() -> String needs { Dom } {
  Dom.onClick("play", clicked);
  return Dom.text("play");
}
`, runtime);
  assert.equal(program.main(), 'Start');
  listeners.get('click')();
  assert.equal(button.textContent, '<42>');
  assert.throws(() => runtime.Dom.text('missing'), /no DOM element/);
});
