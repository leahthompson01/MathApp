import { compile } from '../compiler.js';

export async function load(source, runtime, options) {
  const js = compile(source, options);
  const { createProgram } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
  return createProgram(runtime);
}
