// Erzeugt public/og-image.png (1200 × 630) – das Vorschaubild für Social Media / Messenger.
// Rendert eine HTML-Vorlage mit eingebetteter Vazirmatn-Schrift per Headless-Edge/Chrome.
// Nur bei Änderungen am Bild nötig; das Ergebnis wird eingecheckt.
//   npm run og-image
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const font = (w) =>
  readFileSync(join(root, `node_modules/@fontsource/vazirmatn/files/vazirmatn-arabic-${w}-normal.woff2`)).toString('base64');
const fontLatin = (w) =>
  readFileSync(join(root, `node_modules/@fontsource/vazirmatn/files/vazirmatn-latin-${w}-normal.woff2`)).toString('base64');
const logo = readFileSync(join(root, 'public/logo.svg'), 'utf8');

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:V;font-weight:400;src:url(data:font/woff2;base64,${font(400)}) format('woff2');unicode-range:U+0600-06FF,U+200C-200F,U+FB50-FDFF,U+FE70-FEFF}
@font-face{font-family:V;font-weight:700;src:url(data:font/woff2;base64,${font(700)}) format('woff2');unicode-range:U+0600-06FF,U+200C-200F,U+FB50-FDFF,U+FE70-FEFF}
@font-face{font-family:V;font-weight:400;src:url(data:font/woff2;base64,${fontLatin(400)}) format('woff2')}
@font-face{font-family:V;font-weight:700;src:url(data:font/woff2;base64,${fontLatin(700)}) format('woff2')}
*{box-sizing:border-box}html,body{margin:0;width:1200px;height:630px;overflow:hidden}
body{font-family:V,sans-serif;color:#fff;background:linear-gradient(135deg,#16856e 0%,#0a3b33 100%);padding:64px 72px;display:flex;flex-direction:column;justify-content:space-between}
.top{display:flex;align-items:center;gap:28px}.top svg{width:128px;height:128px;border-radius:30px;box-shadow:0 10px 30px rgb(0 0 0/.25)}
.name{font-size:64px;font-weight:700;line-height:1.1}.name span{color:#bff0e0;margin-left:18px}
.sub{font-size:30px;color:#d4efe6;margin-top:6px}
.demo{display:flex;align-items:center;gap:26px;background:rgb(255 255 255/.1);border:1px solid rgb(255 255 255/.22);border-radius:22px;padding:24px 32px}
.in{font:500 34px ui-monospace,Consolas,monospace;color:#d4efe6}.arrow{font-size:40px;color:#bff0e0}
.out{font-size:46px;font-weight:700;direction:rtl}
.chips{display:flex;gap:14px;font-size:24px;font-weight:700}.chips span{padding:8px 20px;border-radius:999px;background:#fff;color:#0f5f4f}
</style></head><body>
<div class="top">${logo}<div><div class="name">Negar<span>نگار</span></div><div class="sub">Finglish → Persian · تبدیل فینگلیش به فارسی</div></div></div>
<div class="demo"><span class="in">salam, chetori?</span><span class="arrow">→</span><span class="out">سلام، چطوری؟</span></div>
<div class="chips"><span>Free</span><span>Offline</span><span>Private</span><span>رایگان و آفلاین</span></div>
</body></html>`;

const browsers = [
  process.env.CHROME_PATH,
  `${process.env['ProgramFiles(x86)']}\\Microsoft\\Edge\\Application\\msedge.exe`,
  `${process.env.ProgramFiles}\\Microsoft\\Edge\\Application\\msedge.exe`,
  `${process.env.ProgramFiles}\\Google\\Chrome\\Application\\chrome.exe`,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter((p) => p && existsSync(p));
if (!browsers.length) throw new Error('No Edge/Chrome found – set CHROME_PATH.');

const dir = mkdtempSync(join(tmpdir(), 'negar-og-'));
const page = join(dir, 'og.html');
const out = join(root, 'public/og-image.png');
writeFileSync(page, html);
try {
  execFileSync(browsers[0], [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--user-data-dir=${join(dir, 'profile')}`,
    '--window-size=1200,630',
    `--screenshot=${out}`,
    pathToFileURL(page).href,
  ], { stdio: 'inherit' });
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log(`Written: ${out}`);
