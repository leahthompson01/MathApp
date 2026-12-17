import { BloodError, lex } from './lexer.js';

const reserved = new Set(['fn', 'needs', 'let', 'var', 'return', 'if', 'else', 'while', 'true', 'false']);
const precedence = new Map([
  ['||', 1], ['&&', 2], ['==', 3], ['!=', 3], ['<', 4], ['<=', 4], ['>', 4], ['>=', 4],
  ['+', 5], ['-', 5], ['*', 6], ['/', 6], ['%', 6],
]);

export function parse(source, file = '<input>') {
  const tokens = lex(source, file);
  let index = 0;
  const peek = () => tokens[index];
  const take = () => tokens[index++];
  const accept = (value) => peek().value === value ? take() : undefined;
  const fail = (token, message) => { throw new BloodError(token, message); };
  const expect = (value) => accept(value) ?? fail(peek(), `expected '${value}'`);
  const name = () => peek().kind === 'name' && !reserved.has(peek().value) ? take() :
    fail(peek(), 'expected a name');

  function list(end, item) {
    const items = [];
    if (!accept(end)) {
      do { items.push(item()); } while (accept(',') && peek().value !== end);
      expect(end);
    }
    return items;
  }

  function fn() {
    expect('fn');
    const token = name();
    expect('(');
    const params = list(')', () => {
      const param = name();
      expect(':');
      return { token: param, type: name() };
    });
    const result = accept('->') ? name() : undefined;
    const effects = accept('needs') ? (expect('{'), list('}', name)) : [];
    return { token, params, result, effects, body: block() };
  }

  function block() {
    expect('{');
    const statements = [];
    while (!accept('}')) statements.push(statement());
    return statements;
  }

  function statement() {
    const token = peek();
    if (accept('let') || accept('var')) {
      const binding = name();
      const type = accept(':') ? name() : undefined;
      expect('=');
      const value = expression();
      expect(';');
      return { kind: 'binding', token: binding, mutable: token.value === 'var', type, value };
    }
    if (accept('return')) {
      const value = peek().value === ';' ? undefined : expression();
      expect(';');
      return { kind: 'return', token, value };
    }
    if (accept('if')) {
      const condition = expression();
      const body = block();
      const otherwise = accept('else') ? block() : [];
      return { kind: 'if', token, condition, body, otherwise };
    }
    if (accept('while')) {
      const condition = expression();
      return { kind: 'while', token, condition, body: block() };
    }
    if (token.kind === 'name' && tokens[index + 1].value === '=') {
      const binding = name();
      expect('=');
      const value = expression();
      expect(';');
      return { kind: 'assign', token: binding, value };
    }
    const value = expression();
    expect(';');
    return { kind: 'expression', token, value };
  }

  function expression(minimum = 1) {
    let left = primary();
    while ((precedence.get(peek().value) ?? 0) >= minimum) {
      const token = take();
      left = { kind: 'binary', token, left, right: expression(precedence.get(token.value) + 1) };
    }
    return left;
  }

  function primary() {
    const token = peek();
    if (accept('(')) {
      const value = expression();
      expect(')');
      return value;
    }
    if (accept('!') || accept('-')) return { kind: 'unary', token, value: primary() };
    if (token.kind === 'string') {
      take();
      try {
        return { kind: 'literal', token, type: 'String', value: JSON.parse(token.value) };
      } catch {
        return fail(token, 'invalid string literal');
      }
    }
    if (token.kind === 'int') {
      take();
      const value = Number(token.value);
      if (!Number.isSafeInteger(value)) fail(token, 'integer literal is outside the safe range');
      return { kind: 'literal', token, type: 'Int', value };
    }
    if (accept('true') || accept('false')) {
      return { kind: 'literal', token, type: 'Bool', value: token.value === 'true' };
    }
    name();
    const member = accept('.') ? name() : undefined;
    if (member || peek().value === '(') {
      expect('(');
      return { kind: 'call', token, member, args: list(')', () => expression()) };
    }
    return { kind: 'reference', token };
  }

  const functions = [];
  while (peek().kind !== 'eof') functions.push(fn());
  return functions;
}
