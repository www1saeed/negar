// Entry point of `npm run bench`: loads bench/cli.ts through Vite's module runner (TypeScript
// without a separate build step or extra dependency) and runs it. Fully offline.
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';
import { localModelAlias } from './model.ts';

const root = fileURLToPath(new URL('..', import.meta.url));

try {
  const { module } = await runnerImport(fileURLToPath(new URL('./cli.ts', import.meta.url)), {
    root,
    configFile: false,
    resolve: { alias: localModelAlias(root) },
    logLevel: 'error',
  });
  process.exitCode = module.main(process.argv.slice(2), root);
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 2;
}
