import { parse } from './parser.js';
import { check } from './checker.js';
import { BloodError } from './lexer.js';

const variable = (token) => `$v_${token.value}`;
const callable = (token) => `$f_${token.value}`;

function expression(node) {
  const { token } = node;
  switch (node.kind) {
    case 'literal': return JSON.stringify(node.value);
    case 'reference': return node.callback ? callable(token) : variable(token);
    case 'call': {
      const target = node.member ? `$effects.${token.value}.${node.member.value}` : callable(token);
      return `${target}(${node.args.map(expression).join(', ')})`;
    }
    case 'unary': {
      const value = expression(node.value);
      return token.value === '-' ? `$int(-${value})` : `(!${value})`;
    }
    case 'binary': {
      const left = expression(node.left);
      const right = expression(node.right);
      const operator = token.value;
      if (node.integerArithmetic) {
        const value = `(${left} ${operator} ${right})`;
        return `$int(${operator === '/' ? `Math.trunc(${value})` : value})`;
      }
      const js = { '==': '===', '!=': '!==' }[operator] ?? operator;
      return `(${left} ${js} ${right})`;
    }
  }
}

function block(statements, depth) {
  const indent = '  '.repeat(depth);
  const inner = (body) => `{\n${block(body, depth + 1)}${indent}}`;
  return statements.map((stmt) => {
    const { token } = stmt;
    let js;
    switch (stmt.kind) {
      case 'binding':
        js = `${stmt.mutable ? 'let' : 'const'} ${variable(token)} = ${expression(stmt.value)};`;
        break;
      case 'assign':
        js = `${variable(token)} = ${expression(stmt.value)};`;
        break;
      case 'return':
        js = stmt.value ? `return ${expression(stmt.value)};` : 'return;';
        break;
      case 'if':
        js = `if (${expression(stmt.condition)}) ${inner(stmt.body)}`;
        if (stmt.otherwise.length) js += ` else ${inner(stmt.otherwise)}`;
        break;
      case 'while':
        js = `while (${expression(stmt.condition)}) ${inner(stmt.body)}`;
        break;
      case 'expression':
        js = `${expression(stmt.value)};`;
        break;
    }
    return `${indent}${js}\n`;
  }).join('');
}

export function compile(source, { file = '<input>', entry = false } = {}) {
  const functions = parse(source, file);
  check(functions);
  if (entry) {
    const main = functions.find(({ token }) => token.value === 'main');
    if (!main || main.params.length !== 0) {
      throw new BloodError(main?.token ?? { file, line: 1, column: 1 }, 'expected an entry function main()');
    }
  }
  return [
    'function $int(value) {',
    "  if (!Number.isSafeInteger(value)) throw new RangeError('invalid Blood Int arithmetic');",
    '  return value === 0 ? 0 : value;',
    '}',
    'export function createProgram($effects = {}) {',
    ...functions.map(({ token, params, body }) =>
      `  function ${callable(token)}(${params.map(({ token }) => variable(token)).join(', ')}) {\n${block(body, 2)}  }`),
    `  return { ${functions.map(({ token }) => `[${JSON.stringify(token.value)}]: ${callable(token)}`).join(', ')} };`,
    '}',
    '',
  ].join('\n');
}
