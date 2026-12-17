import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createBrowserRuntime } from '../runtime/browser.js';
import { load } from './helpers.js';

test('the Blood client creates and joins rooms, captures and orders answers, and renders rankings', async () => {
  let socket;
  class FakeSocket extends EventTarget {
    static OPEN = 1;
    readyState = 1;
    sent = [];
    constructor(url) {
      super();
      this.url = url.href;
      socket = this;
    }
    send(text) { this.sent.push(JSON.parse(text)); }
    receive(data) {
      this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(data) }));
    }
  }
  class FakeElement extends EventTarget {
    value = '';
    children = [];
    set textContent(text) {
      this.text = text;
      this.children.length = 0;
    }
    get textContent() { return this.text; }
    setAttribute(name, value) { this[name] = value; }
    append(child) { this.children.push(child); }
  }
  const [source, html] = await Promise.all(['client.blood', 'index.html'].map((file) =>
    readFile(new URL(`../quiz/${file}`, import.meta.url), 'utf8')));
  const nodes = new Map(Array.from(html.matchAll(/id="([^"]+)"/g), ([, id]) => [id, new FakeElement()]));
  const element = (id) => nodes.get(id);
  const click = (id) => element(id).dispatchEvent(new Event('click'));
  const text = (id) => element(id).textContent;
  const document = { getElementById: element, createElement: () => new FakeElement() };
  const runtime = createBrowserRuntime({ document, location: new URL('https://example.test/'), WebSocket: FakeSocket });
  (await load(source, runtime, { entry: true })).main();
  assert.equal(socket.url, 'wss://example.test/ws');
  socket.dispatchEvent(new Event('open'));
  click('get-started');
  assert.equal(element('choice').hidden, false);
  click('addition');
  assert.equal(text('status'), 'Enter a username first.');
  assert.deepEqual(socket.sent, []);
  click('nav-home');
  element('username').value = '  <Taylor>  ';
  click('get-started');
  assert.equal(element('create-username').value, '  <Taylor>  ');
  element('create-username').value = '  Host  ';
  click('addition');
  assert.deepEqual(socket.sent.pop(), { type: 'create_room', roomId: '', username: 'Host', operation: 'addition' });
  socket.receive({ type: 'room_created', roomId: '41', users: [{ username: 'Host' }] });
  click('leave');
  assert.deepEqual(socket.sent.pop(), { type: 'leave_room', roomId: '41' });
  element('join-code').value = ' 42 ';
  const submitForm = new Event('submit', { cancelable: true });
  element('join-form').dispatchEvent(submitForm);
  assert.equal(submitForm.defaultPrevented, true);
  assert.deepEqual(socket.sent.pop(), { type: 'join_room', roomId: '42', username: '<Taylor>' });
  socket.receive({ type: 'error', message: 'Room not found' });
  assert.equal(text('status'), 'Room not found');
  element('join-form').dispatchEvent(new Event('submit'));
  socket.receive({
    type: 'room_joined', roomId: '42',
    users: [{ username: '<Taylor>' }, { username: 'Jess' }],
    quiz: Array.from({ length: 10 }, (_, i) => ({
      question: `Question ${i + 1}?`,
      answerChoices: [i + 1, i - 1, i + 2, i],
    })),
  });
  assert.equal(text('room-code'), '42');
  assert.deepEqual(element('roster').children.map((user) => user.textContent), ['<Taylor>', 'Jess']);
  click('start-quiz');
  assert.equal(text('progress'), 'Question 1 of 10');
  assert.equal(element('previous').disabled, true);
  assert.equal(element('submit').hidden, true);
  for (let i = 0; i < 9; i++) click('next');
  assert.equal(element('next').disabled, true);
  for (let i = 9; i >= 0; i--) {
    assert.equal(text('prompt'), `Question ${i + 1}?`);
    assert.equal(text('answer-1'), String(i));
    click('answer-1');
    if (i > 0) click('previous');
  }
  assert.equal(element('submit').hidden, false);
  click('next');
  assert.equal(element('answer-1')['aria-pressed'], 'true');
  click('submit');
  assert.deepEqual(socket.sent.pop(), { type: 'submit_answers', roomId: '42', answers: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] });
  socket.receive({ type: 'answers_submitted', roomId: '42' });
  assert.equal(element('waiting').hidden, false);
  socket.receive({
    type: 'results', roomId: '42',
    rankings: [{ rank: 1, username: 'Jess', score: 10, total: 10 }, { rank: 2, username: '<Taylor>', score: 7, total: 10 }],
  });
  assert.equal(element('results').hidden, false);
  assert.deepEqual(element('rankings').children.map((row) => row.textContent), ['#1 (Winner) — Jess: 10/10', '#2 — <Taylor>: 7/10']);
  click('play-again');
  assert.deepEqual(socket.sent.pop(), { type: 'leave_room', roomId: '42' });
  assert.equal(element('choice').hidden, false);
  assert.equal(element('room').hidden, true);
  socket.dispatchEvent(new Event('close'));
  assert.equal(element('reconnect').hidden, false);
});
