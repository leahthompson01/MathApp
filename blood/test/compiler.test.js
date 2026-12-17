import assert from 'node:assert/strict';
import test from 'node:test';
import { compile } from '../compiler.js';
import { parse } from '../parser.js';
import { load } from './helpers.js';

test('parses typed functions, comments, effects, and operator precedence', () => {
  const [fn] = parse(`// example
fn quiz(n: Int,) -> Int needs { Random, Clock, } {
  return n + 2 * 3;
}`);
  assert.equal(fn.token.value, 'quiz');
  assert.equal(fn.token.line, 2);
  assert.equal(fn.params[0].type.value, 'Int');
  assert.deepEqual(fn.effects.map((effect) => effect.value), ['Random', 'Clock']);
  assert.equal(fn.body[0].value.token.value, '+');
  assert.equal(fn.body[0].value.right.token.value, '*');
});

test('reports source diagnostics for lexer and parser errors', () => {
  assert.throws(() => compile('fn main() {\n  @\n}', { file: 'quiz.blood' }),
    /quiz\.blood:2:3: unexpected character "@"/);
  assert.throws(() => compile('fn main() { return }'), /expected a name/);
  assert.throws(() => compile(String.raw`fn example() { let x = "\q"; }`), /invalid string literal/);
  assert.throws(() => compile('fn example() { let x = 9007199254740992; }'), /outside the safe range/);
  assert.throws(() => compile('fn main(value: Int) {}', { entry: true }), /expected an entry function main\(\)/);
});

test('rejects invalid types, calls, and mutations', () => {
  const invalid = [
    ['fn f() -> Int { return "no"; }', /expected Int, found String/],
    ['fn f(flag: Bool) -> Int { if flag { return 1; } }', /does not return Int on every path/],
    ['fn f() { let x = 1; x = 2; }', /not a mutable binding/],
    ['fn f() { var x = 1; x = false; }', /expected Int, found Bool/],
    ['fn f() { if 1 { return; } }', /expected Bool, found Int/],
    ['fn f() { return f(1); }', /expects 0 arguments, found 1/],
    ['fn f(x: Other) {}', /unknown type 'Other'/],
    ['fn f() { missing(); }', /unknown function 'missing'/],
    ['fn f() { let x = missing; }', /unknown binding 'missing'/],
    ['fn f() {} fn f() {}', /duplicate function 'f'/],
    ['fn f(x: Int) { let x = 2; }', /duplicate binding 'x'/],
  ];
  for (const [source, diagnostic] of invalid) assert.throws(() => compile(source), diagnostic);
});

test('requires declared effects for direct calls, indirect calls, and callbacks', () => {
  const invalid = [
    ['fn main() { Clock.now(); }', /main.*needs \{ Clock \}/],
    ['fn main() needs { Clock } { report(); } fn report() needs { Console } { Console.log("hi"); }',
      /main.*needs \{ Console \}/],
    ['fn main() needs { Dom } { Dom.onClick("go", clicked); } fn clicked() needs { Clock } { Clock.now(); }',
      /main.*needs \{ Clock \}/],
    ['fn main() needs { Console } { Console.toString(); }', /unknown effect operation 'Console.toString'/],
    ['fn main() needs { Dom } { Dom.onClick("go", clicked); } fn clicked(id: String) {}',
      /expected a named callback \(\) -> Unit/],
    ['fn main() needs { Unknown } {}', /unknown effect 'Unknown'/],
    ['fn main() needs { Clock, Clock } {}', /duplicate effect 'Clock'/],
  ];
  for (const [source, diagnostic] of invalid) assert.throws(() => compile(source), diagnostic);
});

test('checks JSON value types and requires the new effects', () => {
  const invalid = [
    ['fn main() { Json.object(); }', /needs \{ Json \}/],
    ['fn main() { State.get("quiz"); }', /needs \{ State \}/],
    ['fn main() { Text.fromInt(42); }', /needs \{ Text \}/],
    ['fn main(socket: Socket) { WebSocket.id(socket); }', /needs \{ WebSocket \}/],
    ['fn main() needs { Json } { Json.stringify(42); }', /expected JsonValue, found Int/],
    ['fn main(socket: Socket) needs { WebSocket } { WebSocket.sendTo(socket, "hello"); }',
      /expected String, found Socket/],
  ];
  for (const [source, diagnostic] of invalid) assert.throws(() => compile(source), diagnostic);
});

test('emits executable JS with scalar operations, control flow, and safe names', async () => {
  const program = await load(`
fn total(limit: Int) -> Int {
  var sum = 0;
  var index = 1;
  while index <= limit {
    sum = sum + index;
    index = index + 1;
  }
  return sum;
}
fn default(class: String, flag: Bool) -> String {
  if !flag || total(4) == 10 && 7 % 3 != 0 { return class + "!"; }
  else { return "wrong"; }
}
fn div() -> Int { return -7 / 2; }
fn __proto__() {}
`);
  assert.equal(program.total(5), 15);
  assert.equal(program.default('quiz', true), 'quiz!');
  assert.equal(program.div(), -3);
  assert.equal(program.__proto__(), undefined);
});

test('guards invalid Int arithmetic', async () => {
  const program = await load(`
fn overflow() -> Int { return 9007199254740991 + 1; }
fn divide() -> Int { return 4 / 0; }
fn remainder() -> Int { return 4 % 0; }
fn zero() -> Int { return -0; }
`);
  for (const fn of [program.overflow, program.divide, program.remainder]) {
    assert.throws(fn, /invalid Blood Int arithmetic/);
  }
  assert.equal(program.zero(), 0);
});
