export class BloodError extends Error {
  constructor(location, message) {
    super(`${location.file}:${location.line}:${location.column}: ${message}`);
    this.name = 'BloodError';
  }
}

const tokenPattern = /(?:\s+|\/\/[^\n]*|"(?:[^"\\\r\n]|\\[^\r\n])*"|[A-Za-z_][A-Za-z_0-9]*|[0-9]+|->|==|!=|<=|>=|&&|\|\||[(){}:;,=.+*/%<>!\-])/y;

export function lex(source, file) {
  const tokens = [];
  let line = 1;
  let column = 1;
  while (tokenPattern.lastIndex < source.length) {
    const offset = tokenPattern.lastIndex;
    const location = { file, line, column };
    const match = tokenPattern.exec(source);
    if (!match) throw new BloodError(location, `unexpected character ${JSON.stringify(source[offset])}`);
    const [value] = match;
    const lines = value.split('\n');
    line += lines.length - 1;
    column = lines.length > 1 ? lines.at(-1).length + 1 : column + value.length;
    if (/^\s|^\/\//.test(value)) continue;
    const kind = value[0] === '"' ? 'string' : /^[0-9]/.test(value) ? 'int' :
      /^[A-Za-z_]/.test(value) ? 'name' : 'symbol';
    tokens.push({ kind, value, ...location });
  }
  tokenPattern.lastIndex = 0;
  tokens.push({ kind: 'eof', value: '', file, line, column });
  return tokens;
}
