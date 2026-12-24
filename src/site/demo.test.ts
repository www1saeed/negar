// @vitest-environment jsdom

import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, saveDraft, saveSettings } from '../storage/settingsStore';
import { browserKV } from '../storage/kv';
import { App, type AppProps } from '../ui/App';
import { renderLangPage, renderRootPage } from './render';

const assets = { head: '' };
const preview = (html: string) => new DOMParser().parseFromString(html, 'text/html');

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.clear();
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it('serves the source and converted example before the JavaScript app mounts', () => {
  for (const [html, label] of [
    [renderRootPage(assets), 'Try example'],
    [renderLangPage('de', assets), 'Beispiel ausprobieren'],
  ]) {
    const doc = preview(html);
    expect(doc.querySelector('.demo [lang="fa-Latn"]')?.textContent).toBe('salam, chetori?');
    expect(doc.querySelector('.demo [lang="fa"][dir="rtl"]')?.textContent).toBe('سلام، چطوری؟');
    expect(doc.getElementById('converter-demo')?.dataset.label).toBe(label);
  }
});

it.each(['', 'man ketab daram'])('runs the example with the existing draft %j', async (draft) => {
  const kv = browserKV();
  saveSettings(kv, { ...DEFAULT_SETTINGS, inputMode: 'keyboard' });
  saveDraft(kv, draft);
  saveDraft(kv, 'متن فارسی', 'persian');

  document.body.innerHTML = preview(renderLangPage('de', assets)).body.innerHTML;
  const demoTarget = document.getElementById('converter-demo')!;
  const root = createRoot(document.getElementById('root')!);

  try {
    await act(async () => root.render(createElement<AppProps>(App, { page: { lang: 'de' }, demoTarget })));
    const button = demoTarget.querySelector('button')!;
    expect(button.textContent).toBe('Beispiel ausprobieren');

    await act(async () => button.click());
    const input = document.querySelector<HTMLTextAreaElement>('.editor--in')!;
    const output = document.querySelector<HTMLTextAreaElement>('.editor--out')!;
    const expected = draft ? `${draft}\nsalam, chetori?` : 'salam, chetori?';
    expect(input.value).toBe(expected);
    expect(output.value.split('\n').at(-1)).toBe('سلام، چطوری؟');
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(input);
      expect(input.value.slice(input.selectionStart, input.selectionEnd)).toBe('salam, chetori?');
    });

    await act(async () => button.click());
    expect(input.value).toBe(expected);
    expect(localStorage.getItem('pinglish.draft-fa.v1')).toBe('متن فارسی');
  } finally {
    await act(async () => root.unmount());
  }
});
