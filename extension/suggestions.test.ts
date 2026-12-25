// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WordSuggestion } from './convert';
import { readField } from './fields';
import { showFieldKeyboard } from './keyboard';
import { showSuggestions } from './suggestions';
import { fakeI18n } from './testI18n';

const api = vi.hoisted(() => ({
  i18n: {} as { getMessage: (key: string, substitutions?: string[]) => string },
  runtime: { sendMessage: vi.fn() },
  storage: { onChanged: { addListener: vi.fn(), removeListener: vi.fn() } },
}));
vi.mock('./api', () => ({ extensionApi: api }));

let session: AbortController;

beforeEach(() => {
  session = new AbortController();
  api.i18n = fakeI18n('de');
});

afterEach(() => {
  session.abort();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

function open(show: (field: NonNullable<ReturnType<typeof readField>>) => void) {
  const element = document.body.appendChild(document.createElement('textarea'));
  element.value = 'سلام خوبی';
  element.focus();
  element.setSelectionRange(0, 0);
  const attach = vi.spyOn(Element.prototype, 'attachShadow');
  show(readField(document)!);
  return { element, panel: attach.mock.results[0].value as ShadowRoot };
}

function word(source: string, value: string, start: number): WordSuggestion {
  return { key: source, source, base: value, value, alternatives: [value, source], start, end: start + value.length, canBeStem: true, stem: false };
}

const openSuggestions = () => open((field) =>
  showSuggestions(field, [word('salam', 'سلام', 0), word('khubi', 'خوبی', 5)], 0, 9, session));

/** What a page sees after the browser updated or reloaded the extension. */
function invalidateExtension() {
  api.i18n = { getMessage: () => { throw new Error('Extension context invalidated.'); } };
}

describe('panels that outlive an extension update', () => {
  it('still switches the layer of the open keyboard', () => {
    const { panel } = open((field) => showFieldKeyboard(field, session));
    invalidateExtension();
    panel.querySelector<HTMLButtonElement>('.keyboard__shift')!.click();
    expect(panel.querySelector('.keyboard__shift')!.getAttribute('aria-label')).toBe('Buchstaben');
    expect(panel.querySelector('button[aria-label="!"]')).not.toBeNull();
  });

  it('still follows the caret to another word', () => {
    const { element, panel } = openSuggestions();
    expect(panel.querySelector('.source')!.textContent).toBe('salam');
    invalidateExtension();
    element.setSelectionRange(6, 6);
    document.dispatchEvent(new Event('selectionchange'));
    expect(panel.querySelector('.source')!.textContent).toBe('khubi');
    expect(panel.querySelector<HTMLInputElement>('.correction')!.value).toBe('خوبی');
    expect(panel.querySelector('button[type="submit"]')!.textContent).toBe('Lernen');
  });
});

it('marks words as Persian or Finglish inside a German panel', () => {
  const { panel } = openSuggestions();
  expect(panel.querySelector('section')!.lang).toBe('de');
  expect([...panel.querySelectorAll<HTMLElement>('.options [aria-pressed]')].map((option) => [option.textContent, option.lang]))
    .toEqual([['سلام', 'fa'], ['salam', 'fa-Latn']]);
  expect(panel.querySelector<HTMLElement>('.correction')!.lang).toBe('fa');
  expect(panel.querySelector<HTMLElement>('.source')!.lang).toBe('fa-Latn');
});

it('marks every character key as Persian inside a German panel', () => {
  const { panel } = open((field) => showFieldKeyboard(field, session));
  const keys = () => [...panel.querySelectorAll<HTMLElement>('.keyboard button:not(.keyboard__fn)')];
  expect(keys().map((key) => key.textContent)).toEqual(expect.arrayContaining(['آ', 'ء', 'ئ', 'ؤ', '،', '؟']));
  expect(keys().filter((key) => key.lang !== 'fa')).toEqual([]);
  panel.querySelector<HTMLButtonElement>('.keyboard__shift')!.click();
  expect(keys().filter((key) => key.lang !== 'fa')).toEqual([]);
});
