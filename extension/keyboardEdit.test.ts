// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { keyboardEdit, persianKeyboard } from './keyboard';

vi.mock('./api', async () => ({ extensionApi: { i18n: (await import('./testI18n')).fakeI18n('en') } }));

describe('virtual keyboard edits', () => {
  it('inserts common punctuation directly from the letters layer', () => {
    const typed: (string | null)[] = [];
    const keyboard = persianKeyboard((key) => typed.push(key));

    expect(keyboard.querySelector('.keyboard__shift')?.getAttribute('aria-pressed')).toBe('false');
    for (const mark of ['،', '؟']) {
      keyboard.querySelector<HTMLButtonElement>(`button[aria-label="${mark}"]`)!.click();
    }
    expect(typed).toEqual(['،', '؟']);
    expect(keyboard.querySelector('button[aria-label="."], button[aria-label="!"]')).toBeNull();
    keyboard.querySelector<HTMLButtonElement>('button[aria-label="Numbers and symbols"]')!.click();
    for (const mark of ['.', '!']) {
      keyboard.querySelector<HTMLButtonElement>(`button[aria-label="${mark}"]`)!.click();
    }
    expect(typed).toEqual(['،', '؟', '.', '!']);
  });

  it('replaces the selected part of the word', () => {
    expect(keyboardEdit('x سلام y', 2, 6, 'آ')).toEqual({ start: 2, end: 6, text: 'آ' });
  });

  it('inserts a half-space without changing the existing text range', () => {
    expect(keyboardEdit('میروم', 2, 2, '\u200c')).toEqual({ start: 2, end: 2, text: '\u200c' });
  });

  it('deletes a complete supplementary character before the caret', () => {
    expect(keyboardEdit('آ😃ب', 3, 3, null)).toEqual({ start: 1, end: 3, text: '' });
    expect(keyboardEdit('آ😃ب', 1, 4, null)).toEqual({ start: 1, end: 4, text: '' });
    expect(keyboardEdit('آ', 0, 0, null)).toEqual({ start: 0, end: 0, text: '' });
  });
});
