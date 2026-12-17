import { BloodError } from './lexer.js';
import { effects } from './effects.js';

const types = new Set(['Int', 'String', 'Bool', 'Unit', 'Request', 'Response', 'Server', 'Socket', 'JsonValue']);
const scalarTypes = new Set(['Int', 'String', 'Bool']);
const arithmetic = new Set(['+', '-', '*', '/', '%']);
const comparison = new Set(['<', '<=', '>', '>=']);
const fail = (token, message) => { throw new BloodError(token, message); };

export function check(functions) {
  const definitions = new Map();
  function type(token, fallback) {
    if (!token) return fallback;
    if (!types.has(token.value)) fail(token, `unknown type '${token.value}'`);
    return token.value;
  }
  function requireType(token, expected, actual) {
    if (actual !== expected) fail(token, `expected ${expected}, found ${actual}`);
  }

  for (const fn of functions) {
    const { token } = fn;
    if (definitions.has(token.value)) fail(token, `duplicate function '${token.value}'`);
    const needs = new Set();
    for (const effect of fn.effects) {
      if (!effects.has(effect.value)) fail(effect, `unknown effect '${effect.value}'`);
      if (needs.has(effect.value)) fail(effect, `duplicate effect '${effect.value}'`);
      needs.add(effect.value);
    }
    definitions.set(token.value, {
      params: fn.params.map((param) => type(param.type)),
      result: type(fn.result, 'Unit'),
      needs,
    });
  }

  for (const fn of functions) {
    const signature = definitions.get(fn.token.value);
    const bindings = new Map();
    fn.params.forEach((param, index) => bind(bindings, param.token, signature.params[index], false));

    function bind(scope, token, type, mutable) {
      if (scope.has(token.value)) fail(token, `duplicate binding '${token.value}'`);
      scope.set(token.value, { type, mutable });
    }
    function requireEffect(token, effect) {
      if (!signature.needs.has(effect)) fail(token, `function '${fn.token.value}' needs { ${effect} }`);
    }
    function call(node, scope) {
      const { token, member, args } = node;
      let called;
      const label = member ? `${token.value}.${member.value}` : token.value;
      if (member) {
        const methods = effects.get(token.value);
        called = methods && Object.hasOwn(methods, member.value) ? methods[member.value] : undefined;
        if (!called) fail(member, `unknown effect operation '${label}'`);
        requireEffect(token, token.value);
      } else {
        called = definitions.get(token.value);
        if (!called || scope.has(token.value)) fail(token, `unknown function '${label}'`);
        for (const effect of called.needs) requireEffect(token, effect);
      }
      if (args.length !== called.params.length) {
        fail(token, `'${label}' expects ${called.params.length} arguments, found ${args.length}`);
      }
      args.forEach((arg, index) => {
        const expected = called.params[index];
        if (typeof expected === 'string') {
          requireType(arg.token, expected, expression(arg, scope));
          return;
        }
        const callback = definitions.get(arg.token.value);
        if (arg.kind !== 'reference' || scope.has(arg.token.value) || !callback ||
            callback.result !== expected.result || callback.params.length !== expected.params.length ||
            callback.params.some((param, i) => param !== expected.params[i])) {
          fail(arg.token, `expected a named callback (${expected.params.join(', ')}) -> ${expected.result}`);
        }
        for (const effect of callback.needs) requireEffect(arg.token, effect);
        arg.callback = true;
      });
      return called.result;
    }

    function expression(node, scope) {
      const { token } = node;
      switch (node.kind) {
        case 'literal': return node.type;
        case 'reference': {
          const binding = scope.get(token.value);
          if (!binding) fail(token, `unknown binding '${token.value}'`);
          return binding.type;
        }
        case 'call': return call(node, scope);
        case 'unary': {
          const expected = token.value === '!' ? 'Bool' : 'Int';
          requireType(token, expected, expression(node.value, scope));
          return expected;
        }
        case 'binary': {
          const left = expression(node.left, scope);
          const right = expression(node.right, scope);
          const op = token.value;
          if (op === '==' || op === '!=') {
            if (!scalarTypes.has(left)) fail(token, `cannot compare ${left} for equality`);
            requireType(token, left, right);
            return 'Bool';
          }
          if (op === '+' && left === 'String' && right === 'String') return 'String';
          const expected = op === '&&' || op === '||' ? 'Bool' : 'Int';
          requireType(node.left.token, expected, left);
          requireType(node.right.token, expected, right);
          node.integerArithmetic = arithmetic.has(op);
          return comparison.has(op) ? 'Bool' : expected;
        }
      }
    }

    function block(statements, scope) {
      let returns = false;
      for (const stmt of statements) {
        const { token } = stmt;
        switch (stmt.kind) {
          case 'binding': {
            const actual = expression(stmt.value, scope);
            const declared = type(stmt.type, actual);
            requireType(token, declared, actual);
            bind(scope, token, declared, stmt.mutable);
            break;
          }
          case 'assign': {
            const binding = scope.get(token.value);
            if (!binding?.mutable) fail(token, `'${token.value}' is not a mutable binding`);
            requireType(token, binding.type, expression(stmt.value, scope));
            break;
          }
          case 'return':
            requireType(token, signature.result, stmt.value ? expression(stmt.value, scope) : 'Unit');
            returns = true;
            break;
          case 'if': {
            requireType(token, 'Bool', expression(stmt.condition, scope));
            const bodyReturns = block(stmt.body, new Map(scope));
            const otherwiseReturns = block(stmt.otherwise, new Map(scope));
            returns ||= bodyReturns && otherwiseReturns;
            break;
          }
          case 'while':
            requireType(token, 'Bool', expression(stmt.condition, scope));
            block(stmt.body, new Map(scope));
            break;
          case 'expression':
            expression(stmt.value, scope);
            break;
        }
      }
      return returns;
    }

    if (!block(fn.body, bindings) && signature.result !== 'Unit') {
      fail(fn.token, `function '${fn.token.value}' does not return ${signature.result} on every path`);
    }
  }
}
