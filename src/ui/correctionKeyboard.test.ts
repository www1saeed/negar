// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from './App';

let root: ReturnType<typeof createRoot>;
const field = (selector: string) => document.querySelector<HTMLElement>(selector)!;
function typeValue(el: HTMLTextAreaElement | HTMLInputElement, text: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
function key(code: string, repeat = false) {
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', {
    key: code, code, repeat, altKey: code === 'KeyT', bubbles: true, cancelable: true,
  }));
}

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.clear();
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => { root.render(createElement(App)); });
});

afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it.each(['apply', 'Enter', 'virtualEnter', 'toggle', 'KeyT', 'Escape', 'close', 'refocus'])(
  'keeps typing in Pinglish after leaving a correction via %s', exit => {
    const input = document.querySelector<HTMLTextAreaElement>('.editor--in')!;
    typeValue(input, 'salam');
    act(() => field('.kb-toggle').click());
    const correction = document.querySelector<HTMLInputElement>('.kb__field')!;
    expect(document.activeElement).toBe(correction);
    const original = correction.value;
    const replacement = original === 'درود' ? 'سلامت' : 'درود';
    typeValue(correction, replacement);
    act(() => {
      if (exit === 'refocus') input.focus();
      else if (exit === 'virtualEnter') field('.key--enter-apply').click();
      else if (exit === 'apply' || exit === 'close') field('.kb__' + exit).click();
      else if (exit === 'toggle') field('.kb-toggle').click();
      else key(exit);
    });
    expect(document.activeElement).toBe(input);
    const applied = ['apply', 'Enter', 'virtualEnter'].includes(exit);
    expect(document.querySelector<HTMLTextAreaElement>('.editor--out')!.value)
      .toBe(applied ? replacement : original);
    typeValue(input, 'salam ');
    typeValue(input, 'salam k');
    expect(document.activeElement).toBe(input);
    expect(document.querySelector('.kb__field')).toBeNull();
  },
);

it('dismisses the draft with Escape after tabbing to Apply', () => {
  const input = document.querySelector<HTMLTextAreaElement>('.editor--in')!;
  typeValue(input, 'ketab');
  const output = document.querySelector<HTMLTextAreaElement>('.editor--out')!;
  const original = output.value;
  act(() => key('KeyT'));
  typeValue(document.querySelector<HTMLInputElement>('.kb__field')!, 'دفتر');
  act(() => field('.kb__apply').focus());
  act(() => key('Escape'));
  expect(document.querySelector('.kb__field')).toBeNull();
  expect(document.activeElement).toBe(input);
  expect(output.value).toBe(original);
});

it('returns focus to the output editor when the correction started there', () => {
  typeValue(document.querySelector<HTMLTextAreaElement>('.editor--in')!, 'baran');
  const output = document.querySelector<HTMLTextAreaElement>('.editor--out')!;
  act(() => {
    output.focus();
    output.setSelectionRange(1, 1);
    output.click();
  });
  act(() => key('KeyT'));
  expect(document.activeElement).toBe(field('.kb__field'));
  act(() => key('KeyT'));
  expect(document.activeElement).toBe(output);
  expect(output.selectionStart).toBe(1);
});

it('toggles only once per Alt+T press even when the key repeats', () => {
  const input = document.querySelector<HTMLTextAreaElement>('.editor--in')!;
  typeValue(input, 'baran');
  act(() => key('KeyT'));
  const draft = document.querySelector<HTMLInputElement>('.kb__field')!;
  typeValue(draft, 'بارانی');
  act(() => key('KeyT', true));
  expect(document.activeElement).toBe(draft);
  expect(draft.value).toBe('بارانی');
  act(() => key('KeyT'));
  act(() => key('KeyT', true));
  expect(document.querySelector('.kb__field')).toBeNull();
  expect(document.activeElement).toBe(input);
});

it('does not arm a correction when Alt+T is pressed without a word', () => {
  const input = document.querySelector<HTMLTextAreaElement>('.editor--in')!;
  act(() => key('KeyT'));
  typeValue(input, 's');
  expect(document.activeElement).toBe(input);
  expect(document.querySelector('.kb__field')).toBeNull();
});
