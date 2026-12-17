#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { compile } from './compiler.js';
import { createNodeRuntime } from './runtime/node.js';

async function main([command, input, flag, output, ...rest]) {
  const build = command === 'build';
  if ((!build && command !== 'run') || !input || rest.length ||
      (flag !== undefined && (!build || flag !== '--out' || !output))) {
    throw new Error('usage: bloodc build <input.blood> [--out <output.mjs>] | bloodc run <input.blood>');
  }
  if (output && resolve(input) === resolve(output)) throw new Error('cannot overwrite input with compiler output');
  const js = compile(await readFile(input, 'utf8'), { file: input, entry: !build });
  if (build) {
    if (output) await writeFile(output, js);
    else process.stdout.write(js);
  } else {
    const { createProgram } = await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
    createProgram(createNodeRuntime()).main();
  }
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
