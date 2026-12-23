import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { runnerImport } from 'vite';
import { minimalBuild } from '../tools/minimal-model.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
if (args.some(arg => !['--trace', '--compare'].includes(arg))) {
  throw Error('Usage: npm run bench:external [-- --trace] [--compare]');
}
const trace = args.includes('--trace');
const model = minimalBuild(root);
if (!model) throw Error('External comparison requires the shipping Minimal model');
const { module: suite } = await runnerImport(resolve(root, 'bench/external.ts'), {
  root, configFile: false, ...model, logLevel: 'error',
  plugins: trace ? [(await import('./trace-plugin.mjs')).tracePlugin] : [],
});
suite.run(root, trace, args.includes('--compare'));
