// Generate the store screenshots (1280 × 800) and promotional images (440 × 280 and
// 1400 × 560) in Persian, English and German. The screenshots show the built extension
// on a translated copy of the reviewer demo page, in Edge or Chrome.
//   npm run build:extension && npm run store-images
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const unpacked = resolve(process.argv[2] ?? join(root, 'dist-extension/unpacked'));
const store = join(root, 'extension/store');
if (!existsSync(join(unpacked, 'manifest.json'))) throw new Error(`No built extension in ${unpacked} – run npm run build:extension.`);

const demo = readFileSync(join(root, 'public/extension-review.html'), 'utf8');
const logo = readFileSync(join(root, 'public/logo.svg'), 'utf8');

/** Demo texts are listed in the order of the English page. */
const EN_DEMO = [
  'Negar browser extension</header>',
  'Try Negar in a text field',
  'Right-click either field and choose a command from the Negar menu.',
  'Convert Finglish to Persian',
  'Convert this draft, then move the caret to a word to see alternative spellings.',
  'Type with the Persian keyboard',
  'Open the Persian keyboard here to type directly into the field.',
];
const LANGS = {
  en: {
    dir: 'ltr', demo: EN_DEMO,
    name: 'Negar', title: 'Finglish to Persian', note: 'On-device conversion',
  },
  de: {
    dir: 'ltr',
    demo: [
      'Negar – Browser-Erweiterung</header>',
      'Negar im Textfeld ausprobieren',
      'Klicke mit der rechten Maustaste in ein Feld und wähle einen Befehl aus dem Negar-Menü.',
      'Finglish in Persisch umwandeln',
      'Umwandeln, dann für andere Schreibweisen ein Wort anklicken.',
      'Mit der persischen Tastatur tippen',
      'Öffne hier die persische Tastatur und tippe direkt ins Feld.',
    ],
    name: 'Negar', title: 'Finglish zu Persisch', note: 'Umwandlung auf deinem Gerät',
  },
  fa: {
    dir: 'rtl',
    demo: [
      'افزونهٔ مرورگر نگار</header>',
      'نگار را در کادر متن امتحان کنید',
      'روی یکی از کادرها کلیک راست کنید و از منوی نگار یک فرمان انتخاب کنید.',
      'تبدیل فینگلیش به فارسی',
      'این متن را تبدیل کنید و مکان‌نما را روی یک واژه ببرید تا املاهای دیگر را ببینید.',
      'نوشتن با صفحه‌کلید فارسی',
      'صفحه‌کلید فارسی را اینجا باز کنید و مستقیم در کادر بنویسید.',
    ],
    name: 'نگار', title: 'فینگلیش به فارسی', note: 'تبدیل روی دستگاه شما',
  },
};

const ARABIC = 'unicode-range:U+0600-06FF,U+200C-200F,U+FB50-FDFF,U+FE70-FEFF';
const FONTS = ['arabic', 'latin'].flatMap((set) => [400, 700].map((weight) => {
  const data = readFileSync(join(root, `node_modules/@fontsource/vazirmatn/files/vazirmatn-${set}-${weight}-normal.woff2`)).toString('base64');
  return `@font-face{font-family:V;font-weight:${weight};src:url(data:font/woff2;base64,${data}) format('woff2');${set === 'arabic' ? ARABIC : ''}}`;
})).join('\n');

function demoPage(lang) {
  const { dir, demo: texts } = LANGS[lang];
  // Leave out the website's analytics: the capture must not contact other servers.
  let html = demo.replace(/<script[\s\S]*?<\/script>/g, '').replace('<html lang="en">', `<html lang="${lang}" dir="${dir}">`);
  EN_DEMO.forEach((text, i) => {
    if (!html.includes(text)) throw new Error(`The demo page no longer contains "${text}".`);
    html = html.replace(text, texts[i]);
  });
  // A blinking caret would make the captures differ from run to run. The system font's
  // Persian glyphs are small and differ by platform.
  const css = `textarea{caret-color:transparent}${lang === 'fa' ? `${FONTS}:root,textarea{font-family:V,system-ui,sans-serif}` : ''}`;
  return html.replace('</head>', `<style>${css}</style></head>`);
}

function promoPage(lang, wide) {
  const { dir, name, title, note } = LANGS[lang];
  const rings = Array.from({ length: wide ? 9 : 7 }, (_, i) => `<circle r="${wide ? 172 + i * 37 : 105 + i * 19}"/>`).join('');
  const [w, h] = wide ? [1400, 560] : [440, 280];
  const cx = wide ? 1330 : 435;
  return `<!doctype html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8"><style>${FONTS}
*{box-sizing:border-box;margin:0}
body{position:relative;width:${w}px;height:${h}px;overflow:hidden;font-family:V,sans-serif;color:#f0fff8;background:linear-gradient(115deg,#0a302b,#125b4a);display:flex;${wide
    ? 'align-items:center;justify-content:space-between;padding:0 88px 0 80px'
    : 'flex-direction:column;justify-content:space-between;padding:28px'}}
[dir=rtl] body{background:linear-gradient(-115deg,#0a302b,#125b4a);${wide ? 'padding:0 80px 0 88px' : ''}}
.rings{position:absolute;inset:0}.rings circle{fill:none;stroke:#68ddaf;stroke-opacity:.26;stroke-width:1.3}
.brand,.demo,.text{position:relative}
.brand{display:flex;align-items:center;gap:${wide ? 20 : 14}px;font-weight:700;font-size:${wide ? 64 : 40}px;line-height:1.3}
.brand svg{width:${wide ? 98 : 62}px;height:${wide ? 98 : 62}px}
h1{font-size:${wide ? 60 : 20}px;font-weight:${wide ? 700 : 400};line-height:1.4;white-space:nowrap;${wide ? 'margin-top:28px' : 'color:#c7ebdb'}}
/* Vazirmatn sets Latin letters above the middle of the line. */
[dir=ltr] .brand span{padding-top:.25em}.word:not(.fa){padding-top:.2em}
.note{font-size:28px;color:#bde8d6;margin-top:6px}
.demo{display:flex;align-items:center;justify-content:space-between;${wide ? 'gap:26px' : ''}}
.word{display:grid;place-items:center;width:${wide ? 206 : 149}px;height:${wide ? 124 : 76}px;border-radius:${wide ? 25 : 16}px;font-weight:700;font-size:${wide ? 50 : 33}px;border:1.5px solid #38836d;background:#123f36;color:#defaed}
.word.fa{font-size:${wide ? 58 : 38}px;border-color:#e3fff2;background:#d6f4e6;color:#143d34}
.arrow{width:${wide ? 67 : 43}px}[dir=rtl] .arrow{transform:scaleX(-1)}
</style></head><body>
<svg class="rings" width="${w}" height="${h}"><g transform="translate(${dir === 'rtl' ? w - cx : cx} ${wide ? 140 : 12})">${rings}</g></svg>
${wide ? '<div class="text">' : ''}<div class="brand">${logo}<span>${name}</span></div>${wide ? `<h1>${title}</h1><p class="note">${note}</p></div>` : ''}
<div class="demo"><span class="word" lang="fa-Latn" dir="ltr">salam</span>
<svg class="arrow" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#ffc861"/><path d="M29 50h39M53 34l16 16-16 16" fill="none" stroke="#173c30" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
<span class="word fa" lang="fa" dir="rtl">سلام</span></div>
${wide ? '' : `<h1>${title}</h1>`}
</body></html>`;
}

const browser = [
  process.env.CHROME_PATH,
  `${process.env['ProgramFiles(x86)']}\\Microsoft\\Edge\\Application\\msedge.exe`,
  `${process.env.ProgramFiles}\\Microsoft\\Edge\\Application\\msedge.exe`,
  `${process.env.ProgramFiles}\\Google\\Chrome\\Application\\chrome.exe`,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => p && existsSync(p));
if (!browser) throw new Error('No Edge/Chrome found – set CHROME_PATH.');

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
async function until(what, check) {
  for (let i = 0; i < 100; i++) {
    const value = await check();
    if (value) return value;
    await sleep(100);
  }
  throw new Error(`Timed out waiting for ${what}.`);
}

/** Start a browser in one language and control it through the DevTools pipe. */
function launch(lang, profile) {
  const child = spawn(browser, [
    '--headless=new', `--lang=${lang}`, `--user-data-dir=${profile}`, '--remote-debugging-pipe',
    '--enable-unsafe-extension-debugging', '--no-first-run', '--hide-scrollbars', '--force-device-scale-factor=1', 'about:blank',
  // Chromium on Linux and macOS reads the interface language from the environment.
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], env: { ...process.env, LANGUAGE: lang } });
  const waiting = new Map();
  const decoder = new TextDecoder();
  let id = 0;
  let buffer = '';
  child.stdio[4].on('data', (data) => {
    buffer += decoder.decode(data, { stream: true });
    for (let end; (end = buffer.indexOf('\0')) >= 0; buffer = buffer.slice(end + 1)) {
      const message = JSON.parse(buffer.slice(0, end));
      waiting.get(message.id)?.(message);
      waiting.delete(message.id);
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((done, fail) => {
    const call = ++id;
    const timer = setTimeout(() => fail(new Error(`${method} timed out.`)), 15_000);
    waiting.set(call, (message) => {
      clearTimeout(timer);
      if (message.error) fail(new Error(`${method}: ${message.error.message}`));
      else done(message.result);
    });
    child.stdio[3].write(`${JSON.stringify({ id: call, method, params, sessionId })}\0`);
  });
  const open = async (url, width, height) => {
    const { targetId } = await send('Target.createTarget', { url, newWindow: true });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const page = {
      send: (method, params) => send(method, params, sessionId),
      async run(expression) {
        const { result, exceptionDetails } = await page.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value;
      },
      async save(file) {
        await page.run('document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))');
        const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
        writeFileSync(file, Buffer.from(data, 'base64'));
        console.log(`Written: ${file}`);
      },
    };
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
    await page.send('DOM.enable');
    await page.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await until(url, () => page.run(`location.href !== 'about:blank' && document.readyState === 'complete'`));
    return page;
  };
  const close = async () => {
    const exited = new Promise((done) => child.once('exit', done));
    send('Browser.close').catch(() => {});
    await Promise.race([exited, sleep(5000)]);
    child.kill();
  };
  return { send, open, close };
}

/** Click a button in the extension panel, whose shadow root is closed to page scripts. */
async function clickButton(page, label) {
  const node = await until(`the button "${label}"`, async () => {
    const { nodes } = await page.send('DOM.getFlattenedDocument', { depth: -1, pierce: true });
    const parents = new Map(nodes.map((n) => [n.nodeId, n]));
    for (const text of nodes.filter((n) => n.nodeType === 3 && n.nodeValue.trim() === label)) {
      for (let n = text; n; n = parents.get(n.parentId)) if (n.nodeName === 'BUTTON') return n;
    }
  });
  const { model } = await page.send('DOM.getBoxModel', { nodeId: node.nodeId });
  const [x1, y1, , , x2, y2] = model.border;
  const at = { x: (x1 + x2) / 2, y: (y1 + y2) / 2, button: 'left', clickCount: 1 };
  await page.send('Input.dispatchMouseEvent', { ...at, type: 'mousePressed' });
  await page.send('Input.dispatchMouseEvent', { ...at, type: 'mouseReleased' });
  // Move away so that no hover style or tooltip is captured.
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 });
}

async function capture(lang, origin, temp) {
  const extension = join(temp, `extension-${lang}`);
  cpSync(unpacked, extension, { recursive: true });
  // Only in this copy: a host permission replaces the user gesture that grants activeTab.
  const manifestFile = join(extension, 'manifest.json');
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  manifest.host_permissions = ['http://127.0.0.1/*'];
  writeFileSync(manifestFile, JSON.stringify(manifest));
  const messages = JSON.parse(readFileSync(join(unpacked, `_locales/${lang}/messages.json`), 'utf8'));

  const { send, open, close } = launch(lang, join(temp, `profile-${lang}`));
  try {
    const { id } = await send('Extensions.loadUnpacked', { path: extension });
    const popup = await open(`chrome-extension://${id}/popup.html`, 340, 480);
    const locale = await popup.run('chrome.i18n.getUILanguage()');
    if (locale.split('-')[0] !== lang) throw new Error(`The browser started in ${locale} instead of ${lang}.`);
    const url = `${origin}/${lang}/demo`;
    const page = await open(url, 1280, 800);
    const inject = (file) => popup.run(`(async () => {
      const tab = (await chrome.tabs.query({})).find((t) => t.url === ${JSON.stringify(url)});
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['${file}'] });
    })()`);
    const shots = join(store, 'screenshots', lang);
    mkdirSync(shots, { recursive: true });

    await page.run('draft.focus()');
    await inject('adapter.js');
    await until('the conversion', () => page.run(`draft.value === 'سلام، امروز چطوری؟'`));
    await page.run('draft.setSelectionRange(2, 2)');
    await sleep(500);
    await page.save(join(shots, '01-conversion-and-suggestions.png'));

    await clickButton(page, messages.persianKeyboard.message);
    await sleep(300);
    await page.save(join(shots, '02-correction-keyboard.png'));

    await page.run('keyboard.focus()');
    await inject('keyboard-entry.js');
    for (const key of 'سلام دوستم') await clickButton(page, key === ' ' ? messages.keySpace.message : key);
    await until('the typed text', () => page.run(`keyboard.value === 'سلام دوستم'`));
    await page.save(join(shots, '03-typing-with-the-persian-keyboard.png'));

    const promo = join(store, 'promo', lang);
    mkdirSync(promo, { recursive: true });
    await (await open(`${origin}/${lang}/tile`, 440, 280)).save(join(promo, 'small-tile-440x280.png'));
    await (await open(`${origin}/${lang}/marquee`, 1400, 560)).save(join(promo, 'marquee-1400x560.png'));
  } finally {
    await close();
  }
}

const server = createServer((request, response) => {
  const [, lang, name] = request.url.split('/');
  if (name === 'logo.svg') return response.setHeader('content-type', 'image/svg+xml').end(logo);
  if (!LANGS[lang]) return response.writeHead(404).end();
  response.setHeader('content-type', 'text/html; charset=utf-8').end(name === 'demo' ? demoPage(lang) : promoPage(lang, name === 'marquee'));
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const temp = mkdtempSync(join(tmpdir(), 'negar-store-'));
try {
  for (const lang of Object.keys(LANGS)) await capture(lang, `http://127.0.0.1:${server.address().port}`, temp);
} finally {
  server.closeAllConnections();
  server.close();
  rmSync(temp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
