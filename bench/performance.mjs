// Run after npm run build. Optionally set NEGAR_CHROME to a Chromium executable.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { packedHash, readPacked } from './local-asset.ts';
import { minimalBuild, minimalHash, readMinimal } from '../tools/minimal-model.ts';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdtemp, readdir, readFile, realpath, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';
import { localModelAlias, localModelMode } from './model.ts';
import { profileMedian } from './budgets.ts';

// Only the isolated in-memory benchmark can opt in. Never change app builds.
const { values } = parseArgs({ options: {
  'model-profile': { type: 'boolean' },
  'offline-check': { type: 'boolean' },
  'layout-check': { type: 'boolean' },
  'cache-model': { type: 'boolean' },
  unrounded: { type: 'boolean', default: false },
} });
const profileModel = values['model-profile'];
const smokeOnly = values['offline-check'];
const layoutOnly = values['layout-check'];
const cacheModel = values['cache-model'] ?? false;
if (smokeOnly && profileModel) throw Error('--offline-check cannot be combined with --model-profile');
if (layoutOnly && (smokeOnly || profileModel)) throw Error('--layout-check requires a standard web build');
const modelAlias = profileModel ? localModelAlias(process.cwd(), true) : [];
const embedded = profileModel ? undefined : minimalBuild(process.cwd());
if (profileModel && !modelAlias.length) throw Error('Select a local model for --model-profile');
const minimal = profileModel && localModelMode() === 'minimal';
const model = !profileModel ? undefined : minimal ? readMinimal()
  : process.env.NEGAR_LOCAL_MODEL === 'packed' ? readPacked() : undefined;
const modelUrl = model && '/' + (minimal ? minimalHash : packedHash) + '.bin';
if (cacheModel && !model) throw Error('--cache-model requires --model-profile and NEGAR_LOCAL_MODEL=packed or minimal');
let modelLoads = 0;

const windowsChrome = [process.env.LOCALAPPDATA, process.env.ProgramFiles, process.env['ProgramFiles(x86)']]
  .filter(Boolean)
  .map((directory) => join(directory, 'Google/Chrome/Application/chrome.exe'));
const chrome = process.env.NEGAR_CHROME ?? [
  ...windowsChrome,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].find((path) => path && existsSync(path));
assert(chrome, 'Set NEGAR_CHROME to the path to a Chromium executable.');
const web = resolve('dist-web');
const size = (data) => ({ bytes: Buffer.byteLength(data), gzipBytes: gzipSync(data).length });
const assets = await readdir(join(web, 'assets'));
// The engine is built below, but editor timings and offline checks use
// existing app builds. A different model would invalidate the comparison.
const desktop = await readFile('dist/index.html');
const chunks = await Promise.all(assets.filter(name => name.endsWith('.js')).map(async name =>
  [name, await readFile(join(web, 'assets', name))]));
if (!profileModel) {
  const payload = embedded && JSON.parse(embedded.define.NEGAR_MINIMAL_BYTES);
  function checkVariant(target, files) {
    // The pinned hash is part of the Minimal notice in every model build.
    const hasNotice = files.some(file => file.includes(minimalHash));
    if (hasNotice !== Boolean(embedded) || (embedded && !files.some(file => file.includes(payload)))) {
      throw Error(target + ' model mismatch. Run npm run build with the same NEGAR_MINIMAL_MODEL setting.');
    }
  }
  checkVariant('Desktop', [desktop]);
  checkVariant('Web', chunks.map(([, data]) => data));
}
const bundles = {
  desktop: size(desktop),
  webJs: Object.fromEntries(chunks.map(([name, data]) => [name, size(data)])),
};
const [{ output }] = await build({
  configFile: false, publicDir: false, logLevel: 'silent',
  resolve: { alias: modelAlias },
  define: model ? { MODEL_URL: JSON.stringify(modelUrl), CACHE_MODEL: JSON.stringify(cacheModel), MINIMAL: JSON.stringify(minimal) } : {},
  ...embedded,
  build: { write: false, lib: { entry: resolve('bench/performance-engine.ts'), formats: ['es'], fileName: 'engine' } },
});
const engine = output.find((entry) => entry.isEntry).code;
// Lazily loaded chunks, such as the Leipzig word pairs, served next to the engine.
const engineChunks = new Map(output.filter((entry) => entry.type === 'chunk' && !entry.isEntry).map((entry) => [`/${entry.fileName}`, entry.code]));
const mime = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };
const server = createServer(async (req, res) => {
  try {
    if (profileModel && (req.headers.host !== new URL(origin).host || req.headers['sec-fetch-site'] === 'cross-site'))
      return res.writeHead(403).end();
    const url = new URL(req.url, 'http://localhost');
    res.setHeader('Cache-Control', 'no-store');
    if (model && url.pathname === modelUrl) {
      modelLoads++;
      if (cacheModel && modelLoads > 1) return res.writeHead(503).end();
      res.setHeader('Content-Type', 'application/octet-stream');
      return res.end(model);
    }
    if (url.pathname === '/_engine.mjs') {
      res.setHeader('Content-Type', 'text/javascript');
      return res.end(engine);
    }
    if (engineChunks.has(url.pathname)) {
      res.setHeader('Content-Type', 'text/javascript');
      return res.end(engineChunks.get(url.pathname));
    }
    if (url.pathname === '/_bench') {
      res.setHeader('Content-Type', 'text/html');
      return res.end('<!doctype html><meta charset="utf-8">');
    }
    const path = resolve(web, '.' + url.pathname, ...(url.pathname.endsWith('/') ? ['index.html'] : []));
    if (!path.startsWith(web + sep)) return res.writeHead(404).end();
    const data = await readFile(path);
    return res.writeHead(200, { 'Content-Type': mime[extname(path)] ?? 'application/octet-stream' }).end(data);
  } catch {
    return res.writeHead(404).end();
  }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = `http://127.0.0.1:${server.address().port}`;
const temp = await realpath(tmpdir());
const profile = await mkdtemp(join(temp, 'negar-perf-'));
assert.equal(dirname(profile), temp);
const browser = spawn(chrome, [
  '--headless=new', '--remote-debugging-pipe', '--disable-background-networking',
  '--no-first-run', '--no-default-browser-check', '--user-data-dir=' + profile, 'about:blank',
], { stdio: ['ignore', 'ignore', 'inherit', 'pipe', 'pipe'], windowsHide: true });
browser.stdio[3].on('error', () => {});

let id = 0;
const pending = new Map();
let messages = '';
browser.stdio[4].setEncoding('utf8').on('data', (data) => {
  messages += data;
  const frames = messages.split('\0');
  messages = frames.pop();
  for (const frame of frames) {
    const message = JSON.parse(frame);
    pending.get(message.id)?.(message);
  }
});
const send = (method, params = {}, sessionId) => new Promise((ok, fail) => {
  const messageId = ++id;
  const timeout = setTimeout(() => {
    pending.delete(messageId);
    fail(new Error(`Timed out: ${method}`));
  }, 45_000);
  pending.set(messageId, ({ error, result }) => {
    clearTimeout(timeout);
    pending.delete(messageId);
    if (error) fail(new Error(`${method}: ${error.message}`));
    else ok(result);
  });
  browser.stdio[3].write(JSON.stringify({ id: messageId, method, params, sessionId }) + '\0');
});

const workload = [
  'salam emruz ba dustam be ketabkhane raftam va ye ketab gereftam.',
  'dare dars mikhune vali man baraye khaneh ghaza dorost mikonam.',
  'esme pedare man ali ast, vali esm e dustam fatemeh ast.',
  'az shiraz ta tehran ba otobus raftim va 25 saat tuye rah budim.',
  'daste rast va daste chap, sale gozashte va ketabhaye jadid.',
  'bade nahar baraye madare bozorg ye payam ferestadam.',
].map((line) => line.split(' '));
const coldSample = workload.flat().join(' ');
const median = samples => profileMedian(samples, values.unrounded);

async function open(path, rate, action, bypassServiceWorker = true, viewport) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const call = (method, args) => send(method, args, sessionId);
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  try {
    await call('Emulation.setCPUThrottlingRate', { rate });
    if (viewport) {
      await call('Emulation.setDeviceMetricsOverride', { ...viewport, deviceScaleFactor: 1, mobile: true });
      await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
      await call('Storage.clearDataForOrigin', { origin, storageTypes: 'local_storage' });
    }
    await call('Network.enable');
    await call('Network.setCacheDisabled', { cacheDisabled: true });
    await call('Network.setBypassServiceWorker', { bypass: bypassServiceWorker });
    const url = new URL(path, origin).href;
    await call('Page.navigate', { url });
    for (let i = 0; i < 200; i++) {
      if (await evaluate(`location.href === ${JSON.stringify(url)} && !!document.body`)) {
        return await action(evaluate, call);
      }
      await delay(50);
    }
    throw new Error(`Page did not load: ${url}`);
  } finally {
    await send('Target.closeTarget', { targetId });
  }
}

async function setup(rate) {
  return open('/_bench', rate, async (evaluate, call) => {
    const time = await evaluate(`(async () => {
      const start = performance.now();
      const engine = await import('/_engine.mjs');
      const afterModule = performance.now();
      engine.getDictionary();
      engine.getVerbStems();
      const afterIndexes = performance.now();
      engine.pinglishToPersian(${JSON.stringify(coldSample)});
      return [afterModule - start, afterIndexes - afterModule, performance.now() - afterIndexes];
    })()`);
    await call('HeapProfiler.collectGarbage');
    const { usedSize } = await call('Runtime.getHeapUsage');
    // Load the lazy Leipzig pairs and build the merged pair index with the next conversion.
    const pairsMs = await evaluate(`(async () => {
      const engine = await import('/_engine.mjs');
      const start = performance.now();
      if (!(await engine.loadLeipzigPairs())) throw new Error('Leipzig pairs do not match the dictionary');
      engine.pinglishToPersian(${JSON.stringify(coldSample)});
      return performance.now() - start;
    })()`);
    await call('HeapProfiler.collectGarbage');
    const after = await call('Runtime.getHeapUsage');
    if (!profileModel) return [...time, usedSize / 1024 / 1024, pairsMs, after.usedSize / 1024 / 1024];
    await setOffline(call);
    const warm = await evaluate(`(async () => {
      const engine = await import('/_engine.mjs');
      const input = ${JSON.stringify(coldSample)};
      const expected = engine.pinglishToPersian(input);
      const start = performance.now();
      for (let i = 0; i < 20; i++) {
        if (engine.pinglishToPersian(input) !== expected) throw Error('Unstable output');
      }
      return (performance.now() - start) / 20;
    })()`);
    await call('HeapProfiler.collectGarbage');
    const memory = await call('Runtime.getHeapUsage');
    assert.ok(Number.isFinite(memory.backingStorageSize));
    return [...time, memory.usedSize / 1048576, pairsMs, memory.backingStorageSize / 1048576, warm];
  });
}

async function editor(rate) {
  return open('/en/', rate, (evaluate) => evaluate(`(async () => {
    while (!document.querySelector('.editor--in')) await new Promise(requestAnimationFrame);
    const ready = performance.now();
    const input = document.querySelector('.editor--in');
    const output = document.querySelector('.editor--out');
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    const lines = ${JSON.stringify(workload)};
    const edit = async (text) => {
      const start = performance.now();
      setValue.call(input, text);
      input.dispatchEvent(new InputEvent('input', { bubbles: true }));
      // Include React's synchronous conversion, override realignment and DOM writes.
      if (input.value !== text) throw new Error('React did not retain the edited input');
      return performance.now() - start;
    };
    const edits = {};
    for (const count of [100, 1000, 10000]) {
      const paragraphs = [];
      for (let n = 0, i = 0; n < count; i++) {
        const words = lines[i % lines.length].slice(0, count - n);
        paragraphs.push(words.join(' '));
        n += words.length;
      }
      const original = paragraphs.join('\\n');
      const at = original.indexOf(' ');
      await edit(original);
      const before = output.value;
      await edit(original.slice(0, at) + '1' + original.slice(at));
      if (!before || output.value === before) throw new Error('Editor update did not change Persian output at ' + count + ' words: ' + before.slice(0, 80));
      edits[count] = [];
      for (const letter of ['2', '3', '4', '5', '6', '7', '8']) {
        edits[count].push(await edit(original.slice(0, at) + letter + original.slice(at)));
      }
    }
    return { ready, edits };
  })()`));
}

const setOffline = (call) => call('Network.emulateNetworkConditions', {
  offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0,
});

async function checkMobileLayout() {
  for (const viewport of [{ width: 320, height: 640 }, { width: 844, height: 390 }]) {
    for (const lang of ['en', 'fa']) {
      await open(`/#lang=${lang}`, 1, async (evaluate) => {
        const header = await evaluate(`(async () => {
          while (!document.querySelector('.topbar .brand')) await new Promise(requestAnimationFrame);
          for (let frame = 0; frame < 60 && !document.querySelector('.toolbar__install'); frame++) {
            window.dispatchEvent(new Event('beforeinstallprompt', { cancelable: true }));
            await new Promise(requestAnimationFrame);
          }
          const bar = document.querySelector('.topbar');
          const brand = bar.querySelector('.brand');
          const tag = brand.querySelector('.brand__tag');
          const install = bar.querySelector('.toolbar__install');
          return {
            name: [...brand.querySelectorAll('span:not(.brand__tag)')].map(node => node.textContent).join(' '),
            tagHidden: getComputedStyle(tag).display === 'none',
            fits: bar.scrollWidth <= bar.clientWidth,
            installWidth: install?.getBoundingClientRect().width,
          };
        })()`);
        assert.deepEqual(header, {
          name: lang === 'fa' ? 'نگار' : 'Negar',
          tagHidden: true,
          fits: true,
          installWidth: 44,
        }, `${lang} header at ${viewport.width} × ${viewport.height}`);
      }, true, viewport);
    }
  }
  for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
    for (const lang of ['en', 'fa']) {
      await open(`/${lang}/`, 1, async (evaluate) => {
        const layout = await evaluate(`(async () => {
          const waitFor = async (selector) => {
            for (let i = 0; i < 100; i++) {
              const node = document.querySelector(selector);
              if (node) return node;
              await new Promise(resolve => setTimeout(resolve, 50));
            }
            throw new Error('Missing ' + selector);
          };
          await waitFor('.editor--in');
          const toolFirst = document.querySelector('#tool').getBoundingClientRect().top <
            document.querySelector('.lang-main > .hero').getBoundingClientRect().top;
          // On iOS the visual viewport resize can outlive a mode switch
          // while the native keyboard is still dismissing.
          const landscape = innerWidth > innerHeight;
          if (landscape) {
            document.documentElement.classList.add('kb-open');
            document.documentElement.style.setProperty('--vvh', '240px');
          }
          (await waitFor('.modeswitch__opt:last-child')).click();
          const head = await waitFor('.pane__head--keyboard');
          const heightDuringDismissal = head.closest('.app--embedded').getBoundingClientRect().height;
          if (landscape) {
            document.documentElement.classList.remove('kb-open');
            document.documentElement.style.removeProperty('--vvh');
          }
          const mode = head.querySelector('.modeswitch').getBoundingClientRect();
          const actions = head.querySelector('.pane__actions').getBoundingClientRect();
          const pane = head.closest('.pane');
          const editor = await waitFor('.editor--fa');
          await waitFor('.inkb button');
          const keyboard = [...document.querySelectorAll('.inkb button')].at(-1);
          keyboard.scrollIntoView({ block: 'end', behavior: 'instant' });
          const visible = pane.getBoundingClientRect();
          const field = editor.getBoundingClientRect();
          const key = keyboard.getBoundingClientRect();
          const editorVisible = Math.min(visible.bottom, field.bottom, innerHeight) -
            Math.max(visible.top, field.top, 0);
          return {
            touch: matchMedia('(pointer: coarse)').matches,
            toolFirst,
            separateRows: actions.top >= mode.bottom - 1,
            fits: head.scrollWidth <= head.clientWidth,
            editorVisible,
            lastKeyVisible: key.bottom <= Math.min(visible.bottom, innerHeight) + 1,
            heightDuringDismissal,
          };
        })()`);
        const { editorVisible, lastKeyVisible, heightDuringDismissal, ...checks } = layout;
        const target = `${lang} at ${viewport.width} × ${viewport.height}`;
        assert.deepEqual(checks, { touch: true, toolFirst: true, separateRows: true, fits: true }, target);
        if (viewport.height < viewport.width) {
          assert.ok(heightDuringDismissal >= 600,
            `${target}: Persian keyboard app shrank to ${heightDuringDismissal}px during native keyboard dismissal`);
          assert.ok(lastKeyVisible && editorVisible >= 70, `${target}: last key visible: ${lastKeyVisible}, editor visible: ${editorVisible}px`);
        }
      }, true, viewport);
    }
  }
  for (const [width, height, keyboardHeight] of [[1000, 600, 280], [1024, 768, 400]]) {
    await open('/en/', 1, async (evaluate, call) => {
      const before = await evaluate(`(async () => {
        while (!document.querySelector('.editor--in')) await new Promise(requestAnimationFrame);
        const editor = document.querySelector('.editor--in');
        editor.focus({ preventScroll: true });
        editor.scrollIntoView({ block: 'start', behavior: 'instant' });
        return document.querySelector('#tool').getBoundingClientRect().top <
          document.querySelector('.lang-main > .hero').getBoundingClientRect().top;
      })()`);
      await call('Emulation.setDeviceMetricsOverride', {
        width, height: keyboardHeight, deviceScaleFactor: 1, mobile: true,
      });
      assert.equal(await evaluate('innerHeight'), keyboardHeight);
      const after = await evaluate(`(() => {
        const editor = document.querySelector('.editor--in').getBoundingClientRect();
        return {
          toolFirst: document.querySelector('#tool').getBoundingClientRect().top <
            document.querySelector('.lang-main > .hero').getBoundingClientRect().top,
          editorVisible: editor.bottom > 0 && editor.top < innerHeight,
        };
      })()`);
      assert.equal(before, true, `Converter before introduction at ${width} × ${height}`);
      assert.deepEqual(after, { toolFirst: true, editorVisible: true },
        `Focused editor after resizing to ${width} × ${keyboardHeight}`);
    }, true, { width, height });
  }
  console.log('Mobile layout verified in portrait, landscape, simulated keyboard resizing and mode switching.');
}

async function checkOffline() {
  const checkEditor = async (evaluate) => {
    const converted = await evaluate(`(async () => {
      for (let i = 0; i < 100 && !document.querySelector('.editor--in'); i++) {
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      if (navigator.onLine) throw new Error('Offline emulation did not apply');
      const input = document.querySelector('.editor--in');
      const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setValue.call(input, 'daste rast\\nfatemeh 25\\nfasle bahar');
      input.dispatchEvent(new InputEvent('input', { bubbles: true }));
      // fasle bahar needs the lazily loaded Leipzig pairs, which update the output once loaded.
      const output = document.querySelector('.editor--out');
      for (let i = 0; i < 100 && !output.value.endsWith('فصل بهار'); i++) {
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      return output.value;
    })()`);
    assert.equal(converted, 'دست راست\nفاطمه ۲۵\nفصل بهار');
  };
  await open('/en/', 1, async (evaluate, call) => {
    await evaluate(`(async () => {
      await navigator.serviceWorker.ready;
      for (let i = 0; i < 100 && !navigator.serviceWorker.controller; i++) {
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      if (!navigator.serviceWorker.controller) throw new Error('Service worker did not take control');
    })()`);
    await setOffline(call);
    await call('Page.navigate', { url: origin + '/en/?offline-check' });
    for (let i = 0; i < 100; i++) {
      if (await evaluate("location.search === '?offline-check'")) break;
      await delay(50);
    }
    assert.equal(await evaluate('location.search'), '?offline-check');
    await checkEditor(evaluate);
  }, false);
  assert.deepEqual(await readdir('dist'), ['index.html']);
  const file = pathToFileURL(resolve('dist/index.html')).href;
  await open(file, 1, async (evaluate, call) => {
    await setOffline(call);
    await checkEditor(evaluate);
  });
  console.log('Offline PWA navigation and standalone file conversion passed.');
}

async function measure() {
  const { product } = await send('Browser.getVersion');
  const profiles = {};
  for (const [name, rate] of [['desktop', 1], ['mobileCpu', 4]]) {
    const setups = [];
    for (let i = 0; i < 5; i++) setups.push(await setup(rate));
    const metric = (i) => median(setups.map((sample) => sample[i]));
    if (profileModel) {
      profiles[name] = {
        moduleMs: metric(0), indexesMs: metric(1), firstMs: metric(2),
        heapMiB: metric(3), pairsMs: metric(4), backingMiB: metric(5), warmMs: metric(6),
      };
      continue;
    }
    const editors = [];
    for (let i = 0; i < 3; i++) editors.push(await editor(rate));
    profiles[name] = {
      cpuThrottle: rate, moduleMs: metric(0), indexesMs: metric(1),
      firstConversionMs: metric(2), heapMiB: metric(3),
      leipzigPairsMs: metric(4), heapWithLeipzigPairsMiB: metric(5),
      editorReadyMs: median(editors.map(({ ready }) => ready)),
      editMs: Object.fromEntries([100, 1000, 10000].map((count) =>
        [count, median(editors.flatMap(({ edits }) => edits[count]))],
      )),
    };
  }
  if (model) assert.equal(modelLoads, cacheModel ? 1 : 10);
  const measured = profileModel ? { engine: size(engine), asset: model && size(model), modelLoads } : bundles;
  console.log(JSON.stringify({ browser: product, bundles: measured, profiles }, null, 2));
}

try {
  if (smokeOnly) await checkOffline();
  else if (layoutOnly) await checkMobileLayout();
  else await measure();
} finally {
  browser.kill();
  server.close();
  await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 }).catch(() => {});
}
