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

test('compiled programs can store typed JSON values and each runtime has independent state', async () => {
  const source = `
fn save() needs { Json, State, Text } {
  let item: JsonValue = Json.object();
  let data = Json.array();
  Json.push(data, Json.fromInt(42));
  Json.push(data, Json.fromBool(true));
  Json.set(item, "__proto__", data);
  Json.set(item, "label", Json.fromString(Text.trim("  answer ") + Text.fromInt(42)));
  State.set("item", item);
}
fn read() -> String needs { Json, State } {
  return Json.stringify(State.get("item"));
}
fn remove() needs { State } {
  State.remove("item");
}
`;
  const runtime = createNodeRuntime();
  const first = await load(source, runtime);
  const shared = await load(source, runtime);
  const separate = await load(source, createNodeRuntime());
  assert.equal(first.read(), 'null');
  first.save();
  assert.equal(first.read(), '{"__proto__":[42,true],"label":"answer42"}');
  assert.equal(shared.read(), first.read());
  assert.equal(separate.read(), 'null');
  first.remove();
  assert.equal(shared.read(), 'null');
});

test('JSON reads handle missing, malformed, and mismatched values', () => {
  const { Json, Text } = createBrowserRuntime();
  const value = Json.parse('{"items":[42,"42",1.5,9007199254740992,null]}');
  const items = Json.get(value, 'items');
  assert.equal(Json.length(items), 5);
  assert.equal(Json.length(value), -1);
  assert.equal(Json.int(Json.at(items, 0)), 42);
  assert.equal(Json.string(Json.at(items, 1)), '42');
  assert.equal(Json.string(Json.at(items, 0)), '');
  assert.equal(Json.int(Json.at(items, 1)), 0);
  assert.equal(Json.isInt(Json.at(items, 2)), false);
  assert.equal(Json.isInt(Json.at(items, 3)), false);
  assert.equal(Json.isInt(Json.at(items, 4)), false);
  for (const missing of [Json.at(items, -1), Json.at(items, 5), Json.at(value, 0),
    Json.get(value, 'constructor'), Json.get(null, 'items'), Json.parse('{')]) {
    assert.equal(Json.isNull(missing), true);
  }
  assert.throws(() => Json.push(value, 42), /expects an array/);
  assert.throws(() => Json.set(items, 'extra', 42), /expects an object/);
  assert.equal(Text.startsWith('/quiz/addition', '/quiz/'), true);
  assert.equal(Text.stripPrefix('/quiz/addition', '/quiz/'), 'addition');
  assert.equal(Text.stripPrefix('/quiz/addition', '/users/'), '/quiz/addition');
});
