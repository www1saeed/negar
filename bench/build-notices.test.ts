import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { zipSync } from 'fflate';
import { expect, it, vi } from 'vitest';
import { minimalBuild, minimalNotice, readMinimal } from '../tools/minimal-model';

it.each(['web', 'extension'])('rejects an extra raw model in the %s distribution', target => {
  const root = mkdtempSync(join(tmpdir(), 'negar-model-'));
  try {
    vi.stubEnv('NEGAR_MINIMAL_MODEL', undefined);
    const raw = readMinimal();
    const encoded = JSON.parse(minimalBuild('.')!.define.NEGAR_MINIMAL_BYTES);
    const notice = Buffer.from('Minimal notice');
    const write = (name: string, data: Uint8Array | string) => {
      const path = join(root, name);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, data);
    };
    write('src/engine/ngramData/minimal.bin', raw);
    write(minimalNotice, notice);
    write('dist/index.html', notice + encoded);
    write('dist-web/assets/index.js', notice + encoded);
    const files = { 'worker.js': Buffer.from(encoded), [minimalNotice]: notice };
    const archive = zipSync(files, { level: 0 });
    write('dist-extension/negar-extension.zip', archive);
    write('dist-extension/negar-firefox.zip', archive);
    const check = () => spawnSync(process.execPath, [
      resolve(__dirname, '../scripts/check-default-model.mjs'),
    ], { cwd: root, encoding: 'utf8' });
    expect(check().status).toBe(0);
    if (target === 'web') write('dist-web/data/minimal.bin', raw);
    else write('dist-extension/negar-firefox.zip', zipSync({ ...files, 'extra.bin': raw }, { level: 0 }));
    const result = check();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Uncompressed model');
  } finally {
    vi.unstubAllEnvs();
    rmSync(root, { recursive: true, force: true });
  }
});

it.each(['desktop', 'web'])('checks the %s build independently of the other target', target => {
  const root = mkdtempSync(join(tmpdir(), 'negar-notices-'));
  const check = () => spawnSync(process.execPath, [
    resolve(__dirname, '../scripts/check-build-notices.mjs'), target,
  ], { cwd: root, encoding: 'utf8' });
  try {
    mkdirSync(join(root, 'licenses'));
    const notices = ['LICENSE', 'licenses/hazm.txt', 'licenses/common-voice.txt',
      'licenses/leipzig-corpora.txt', 'licenses/colloquial.txt', 'licenses/vazirmatn.txt',
      'licenses/v5-minimal.txt'];
    for (const path of notices) writeFileSync(join(root, path), path);
    const dir = join(root, target === 'web' ? 'dist-web/assets' : 'dist');
    mkdirSync(dir, { recursive: true });
    const output = join(dir, target === 'web' ? 'index.js' : 'index.html');
    writeFileSync(output, notices.join('\n'));
    expect(check().status).toBe(0);
    if (target === 'web') mkdirSync(join(dir, 'lazy'));
    writeFileSync(target === 'web' ? join(dir, 'lazy/data.js') : output, notices.slice(1).join('\n'));
    const failed = check();
    expect(failed.status).toBe(1);
    expect(failed.stderr).toContain('missing the complete notice from LICENSE');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
