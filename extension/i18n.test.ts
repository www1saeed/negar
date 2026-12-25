// @vitest-environment jsdom
import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOCALES, fakeI18n, readMessages } from './testI18n';

const api = vi.hoisted(() => ({
  i18n: {} as { getMessage: (key: string, substitutions?: string[]) => string },
  runtime: { getManifest: () => ({ version: '1.2.3' }), sendMessage: vi.fn() },
  commands: { getAll: vi.fn() },
  tabs: { query: vi.fn() },
}));
vi.mock('./api', () => ({ extensionApi: api }));

const manifestText = readFileSync('extension/manifest.json', 'utf8');
const manifest = JSON.parse(manifestText);
const popupHtml = readFileSync('extension/popup.html', 'utf8');
const english = readMessages('en');

function usedKeys(): Set<string> {
  const sources = readdirSync('extension')
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts') && file !== 'testI18n.ts')
    .map((file) => readFileSync(`extension/${file}`, 'utf8')).join('\n');
  const keys = [
    ...[...manifestText.matchAll(/__MSG_(\w+)__/g)].map((match) => match[1]),
    ...[...popupHtml.matchAll(/data-i18n="(\w+)"/g)].map((match) => match[1]),
    ...[...sources.matchAll(/\btexts\(([^()]*)\)/g)].flatMap(([, list]) => [...list.matchAll(/'(\w+)'/g)].map((match) => match[1])),
    // The key is the first argument, possibly chosen by a condition: t(on ? 'a' : 'b').
    ...[...sources.matchAll(/\bt\(([^,()]*)/g)].flatMap(([, argument]) => [...argument.matchAll(/'(\w+)'/g)].map((match) => match[1])),
  ];
  return new Set(keys);
}

describe('extension messages', () => {
  it('has exactly the supported locales and English as the default', () => {
    expect(readdirSync('extension/_locales').sort()).toEqual([...LOCALES].sort());
    expect(manifest.default_locale).toBe('en');
  });

  it.each(LOCALES)('%s has the same keys and placeholders as English', (locale) => {
    const messages = readMessages(locale);
    expect(Object.keys(messages)).toEqual(Object.keys(english));
    for (const [key, { message, placeholders = {} }] of Object.entries(messages)) {
      expect(key).toMatch(/^[A-Za-z0-9_]+$/);
      expect(message.trim(), key).not.toBe('');
      expect(message, key).toBe(message.trim());
      expect(placeholders, key).toEqual(english[key].placeholders ?? {});
      const used = [...message.matchAll(/\$(\w+)\$/g)].map((match) => match[1].toLowerCase());
      expect(used.sort(), key).toEqual(Object.keys(placeholders).sort());
      expect(message.replace(/\$\w+\$/g, ''), key).not.toContain('$');
    }
    expect(messages.localeCode.message).toBe(locale);
  });

  it('defines every used key and has no unused ones', () => {
    expect([...usedKeys()].sort()).toEqual(Object.keys(english).sort());
  });

  it.each(LOCALES)('%s keeps the store and badge limits', (locale) => {
    const { extensionName, extensionDescription, badgeOff } = readMessages(locale);
    // Chrome allows 75 characters for the name. 45 keeps it safe for stricter stores.
    expect(extensionName.message.length).toBeLessThanOrEqual(45);
    expect(extensionDescription.message.length).toBeLessThanOrEqual(132);
    expect(badgeOff.message.length).toBeLessThanOrEqual(4);
  });

  it('localizes every visible manifest field', () => {
    const fields = [manifest.name, manifest.description, manifest.action.default_title,
      ...Object.values<{ description: string }>(manifest.commands).map(({ description }) => description)];
    for (const field of fields) expect(field).toMatch(/^__MSG_\w+__$/);
  });

  it('has no fixed text in the popup except the example, shortcut and website', () => {
    const page = new DOMParser().parseFromString(popupHtml, 'text/html');
    page.querySelectorAll('style, script').forEach((element) => element.remove());
    const text = page.documentElement.textContent!.split('\n').map((line) => line.trim()).filter(Boolean);
    expect(text).toEqual(['salam khubi', 'Alt+Shift+Y', 'negar.1irani.com']);
  });
});

describe('localized pages', () => {
  beforeEach(() => {
    vi.resetModules();
    api.commands.getAll.mockResolvedValue([{ name: 'convert-field', shortcut: 'Ctrl+K' }]);
    api.tabs.query.mockResolvedValue([{ id: 1 }]);
    api.runtime.sendMessage.mockResolvedValue({ origin: 'https://example.test', disabled: false });
  });
  afterEach(() => document.body.replaceChildren());

  it.each([
    ['en', 'ltr', 'Right-click the field and choose Negar → Convert Finglish to Persian, or press Ctrl+K.', 'Negar is on'],
    ['de', 'ltr', 'Klicke mit der rechten Maustaste in das Feld und wähle Negar → Finglish in Persisch umwandeln oder drücke Ctrl+K.', 'Negar ist an'],
    ['fa', 'rtl', 'روی کادر کلیک راست کنید و نگار ← تبدیل فینگلیش به فارسی را انتخاب کنید یا Ctrl+K را بزنید.', 'نگار روشن است'],
  ])('renders the popup in %s', async (locale, dir, step, state) => {
    api.i18n = fakeI18n(locale);
    const page = new DOMParser().parseFromString(popupHtml, 'text/html');
    document.head.innerHTML = page.head.innerHTML;
    document.body.innerHTML = page.body.innerHTML;

    await import('./popup');
    await vi.waitFor(() => expect(document.getElementById('state')!.textContent).toBe(state));

    expect(document.documentElement.lang).toBe(locale);
    expect(document.documentElement.dir).toBe(dir);
    expect(document.title).toBe(readMessages(locale).brandName.message);
    expect(document.querySelectorAll('li')[1].textContent).toBe(step);
    expect(document.querySelector('li b')!.id).toBe('convert-menu');
    expect(document.querySelectorAll('li')[3].textContent).toContain(readMessages(locale).menuKeyboard.message);
    expect(document.getElementById('info')!.getAttribute('href')).toBe(`https://negar.1irani.com/${locale}/extension/`);
  });

  it('takes the direction from the shown texts, not from the browser', async () => {
    const messages = fakeI18n('en');
    // An Arabic browser: RTL interface, English fallback texts.
    api.i18n = { getMessage: (key, values) => key === '@@bidi_dir' ? 'rtl' : messages.getMessage(key, values) };
    const { textLocale } = await import('./i18n');
    expect(textLocale()).toEqual({ lang: 'en', dir: 'ltr' });
  });
});
