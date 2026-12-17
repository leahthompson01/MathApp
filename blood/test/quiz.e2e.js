import assert from 'node:assert/strict';
import { on, once } from 'node:events';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { WebSocket } from 'ws';
import { createNodeRuntime } from '../runtime/node.js';
import { load } from './helpers.js';

const source = new URL('../quiz/server.blood', import.meta.url);

async function start(t, options) {
  const runtime = createNodeRuntime(options);
  const program = await load(await readFile(source, 'utf8'), runtime, { file: source.pathname, entry: true });
  const server = program.start(0);
  const clients = [];
  t.after(async () => {
    for (const socket of clients) socket.terminate();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  await once(server, 'listening');
  const address = `127.0.0.1:${runtime.Http.port(server)}`;
  return {
    get: (path, options) => fetch(`http://${address}${path}`, options),
    async connect() {
      const socket = new WebSocket(`ws://${address}/ws`);
      clients.push(socket);
      const messages = on(socket, 'message', { close: ['close'] });
      await once(socket, 'open');
      return {
        socket,
        send: (data) => socket.send(JSON.stringify(data)),
        async next(type) {
          const { value, done } = await messages.next();
          assert.equal(done, false, `Socket closed before ${type}`);
          const payload = JSON.parse(value[0].toString());
          assert.equal(payload.type, type, JSON.stringify(payload));
          return payload;
        },
      };
    },
  };
}

const operations = {
  addition: ['+', (a, b) => a + b],
  subtraction: ['-', (a, b) => a - b],
  multiplication: ['•', (a, b) => a * b],
  division: ['÷', (a, b) => a / b],
};

function correctAnswers(quiz, operation, standalone = false) {
  assert.equal(quiz.length, 10);
  const [symbol, calculate] = operations[operation];
  return quiz.map((item) => {
    const { question, operand, answerChoices } = item;
    const match = /^What is the result of (-?\d+) ([+•÷-]) (-?\d+)\?$/.exec(question);
    assert.ok(match, question);
    assert.equal(match[2], symbol);
    assert.equal(operand, symbol);
    const left = Number(match[1]);
    const right = Number(match[3]);
    assert.ok(Math.abs(left) <= 25 && Math.abs(right) <= 25);
    if (operation === 'division') {
      assert.notEqual(right, 0);
      assert.ok(left % right === 0);
    }
    const answer = calculate(left, right);
    assert.equal(answerChoices.length, 4);
    assert.equal(new Set(answerChoices).size, 4);
    assert.ok(answerChoices.every((choice) => Number.isInteger(choice) && Math.abs(choice - answer) <= 15));
    assert.ok(answerChoices.includes(answer));
    if (standalone) assert.equal(item.rightAnswer, answer || 0);
    else assert.equal(Object.hasOwn(item, 'rightAnswer'), false);
    return answer || 0;
  });
}

function answersWithScore(quiz, operation, score) {
  return correctAnswers(quiz, operation).map((answer, index) =>
    index < score ? answer : quiz[index].answerChoices.find((choice) => choice !== answer));
}

async function createRoom(client, username, operation) {
  client.send({ type: 'create_room', username, operation });
  const created = await client.next('room_created');
  assert.equal(created.operation, operation);
  assert.ok(created.roomId);
  assert.deepEqual(created.users, [{ username, quizSubmitted: false }]);
  return created;
}

async function joinRoom(client, username, room, members) {
  client.send({ type: 'join_room', username, roomId: room.roomId });
  const joined = await client.next('room_joined');
  assert.equal(joined.roomId, room.roomId);
  assert.equal(joined.operation, room.operation);
  assert.deepEqual(joined.quiz, room.quiz);
  assert.deepEqual(joined.users.map((user) => user.username), [...members.map(([name]) => name), username]);
  for (const listener of [client, ...members.map(([, member]) => member)]) {
    assert.deepEqual(await listener.next('player_joined'), {
      type: 'player_joined', roomId: room.roomId, username, users: joined.users,
    });
  }
}

test('the Blood HTTP server generates 10 valid questions for every operation', { timeout: 5000 }, async (t) => {
  const { get } = await start(t);
  assert.equal((await get('/')).status, 200);
  for (const operation of Object.keys(operations)) {
    const response = await get(`/quiz/${operation}`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8');
    correctAnswers(await response.json(), operation, true);
  }
  assert.equal((await get('/quiz/unknown')).status, 400);
  assert.equal((await get('/users/missing')).status, 404);
  assert.equal((await get('/missing')).status, 404);
  assert.equal((await get('/quiz/addition', { method: 'POST' })).status, 405);
});

test('two players complete a 10-question round and receive the same server-graded rankings', { timeout: 5000 }, async (t) => {
  const { connect, get } = await start(t);
  const [alice, bob] = await Promise.all([connect(), connect()]);
  const room = await createRoom(alice, 'Alice', 'multiplication');
  const { roomId, quiz, operation } = room;
  bob.send({ type: 'submit_answers', roomId, answers: Array(10).fill(0) });
  assert.equal((await bob.next('error')).message, 'Not in this room');
  await joinRoom(bob, 'Bob', room, [['Alice', alice]]);
  alice.send({ type: 'submit_answers', roomId, answers: [1] });
  assert.equal((await alice.next('error')).message, 'Expected 10 integer answers');
  alice.send({ type: 'submit_answers', roomId, answers: Array(10).fill('1') });
  assert.equal((await alice.next('error')).message, 'Expected 10 integer answers');
  alice.send({ type: 'submit_answers', roomId, answers: answersWithScore(quiz, operation, 3), score: 10 });
  assert.deepEqual(await alice.next('answers_submitted'), { type: 'answers_submitted', roomId });
  alice.send({ type: 'submit_answers', roomId, answers: answersWithScore(quiz, operation, 10) });
  assert.equal((await alice.next('error')).message, 'Answers already submitted');
  assert.deepEqual(await (await get(`/users/${roomId}`)).json(), [
    { username: 'Alice', quizSubmitted: true }, { username: 'Bob', quizSubmitted: false },
  ]);
  bob.send({ type: 'submit_answers', roomId, answers: answersWithScore(quiz, operation, 10), score: 0 });
  await bob.next('answers_submitted');
  const results = {
    type: 'results', roomId, rankings: [
      { rank: 1, username: 'Bob', score: 10, total: 10 },
      { rank: 2, username: 'Alice', score: 3, total: 10 },
    ],
  };
  assert.deepEqual(await alice.next('results'), results);
  assert.deepEqual(await bob.next('results'), results);
  bob.send({ type: 'submit_answers', roomId, answers: answersWithScore(quiz, operation, 0) });
  assert.equal((await bob.next('error')).message, 'Answers already submitted');
});

test('tied scores share a rank and the next rank skips the tied places', { timeout: 5000 }, async (t) => {
  const { connect } = await start(t, { random: () => 0 });
  const [alice, bob, carol] = await Promise.all([connect(), connect(), connect()]);
  const room = await createRoom(alice, 'Alice', 'division');
  await joinRoom(bob, 'Bob', room, [['Alice', alice]]);
  await joinRoom(carol, 'Carol', room, [['Alice', alice], ['Bob', bob]]);
  const { roomId, quiz, operation } = room;
  for (const [client, score] of [[alice, 10], [bob, 0], [carol, 10]]) {
    client.send({ type: 'submit_answers', roomId, answers: answersWithScore(quiz, operation, score) });
    await client.next('answers_submitted');
  }
  const rankings = [
    { rank: 1, username: 'Alice', score: 10, total: 10 },
    { rank: 1, username: 'Carol', score: 10, total: 10 },
    { rank: 3, username: 'Bob', score: 0, total: 10 },
  ];
  for (const client of [alice, bob, carol]) assert.deepEqual(await client.next('results'), { type: 'results', roomId, rankings });
  const late = await connect();
  late.send({ type: 'join_room', username: 'Late', roomId });
  assert.equal((await late.next('error')).message, 'Round is already complete');
});

for (const leave of ['message', 'disconnect']) {
  test(`${leave} removes a player, completes the round, and permits empty-room cleanup`, { timeout: 5000 }, async (t) => {
    const { connect, get } = await start(t);
    const [alice, bob] = await Promise.all([connect(), connect()]);
    const room = await createRoom(alice, 'Alice', 'subtraction');
    await joinRoom(bob, 'Bob', room, [['Alice', alice]]);
    const { roomId, quiz, operation } = room;
    const answers = answersWithScore(quiz, operation, 7);
    alice.send({ type: 'submit_answers', roomId, answers });
    await alice.next('answers_submitted');
    if (leave === 'message') bob.send({ type: 'leave_room', roomId });
    else bob.socket.close();
    const users = [{ username: 'Alice', quizSubmitted: true }];
    assert.deepEqual(await alice.next('player_left'), { type: 'player_left', roomId, username: 'Bob', users });
    assert.deepEqual(await alice.next('results'), {
      type: 'results', roomId, rankings: [{ rank: 1, username: 'Alice', score: 7, total: 10 }],
    });
    assert.deepEqual(await (await get(`/users/${roomId}`)).json(), users);
    alice.send({ type: 'leave_room', roomId });
    alice.send({ type: 'join_room', roomId, username: 'Alice' });
    assert.equal((await alice.next('error')).message, 'Room not found');
    assert.equal((await get(`/users/${roomId}`)).status, 404);
    const other = await createRoom(leave === 'message' ? bob : alice, 'New player', 'addition');
    assert.notEqual(other.roomId, roomId);
  });
}

test('the WebSocket server rejects invalid requests without closing the connection', { timeout: 5000 }, async (t) => {
  const { connect } = await start(t);
  const client = await connect();
  client.socket.send('{');
  assert.equal((await client.next('error')).message, 'Unknown or invalid message');
  client.send({ type: 'create_room', username: ' ', operation: 'addition' });
  assert.equal((await client.next('error')).message, 'Username is required');
  client.send({ type: 'create_room', username: 'Player', operation: 'invalid' });
  assert.equal((await client.next('error')).message, 'Unknown operation');
  client.send({ type: 'join_room', username: 'Player', roomId: 'missing' });
  assert.equal((await client.next('error')).message, 'Room not found');
  client.send({ type: 'leave_room', roomId: 'missing' });
  assert.equal((await client.next('error')).message, 'Not in this room');
  await createRoom(client, 'Player', 'addition');
  client.send({ type: 'create_room', username: 'Player', operation: 'addition' });
  assert.equal((await client.next('error')).message, 'Already in a room');
});
