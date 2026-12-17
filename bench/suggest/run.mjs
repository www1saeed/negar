// Entry point of `npm run bench:suggest`: runs bench/suggest/evaluate.ts through Vite's module
// runner, like bench/run.mjs. Fully offline.
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
try {
  const { module } = await runnerImport(fileURLToPath(new URL('./evaluate.ts', import.meta.url)), {
    root,
    configFile: false,
    logLevel: 'error',
  });
  process.exitCode = module.main();
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 2;
}
