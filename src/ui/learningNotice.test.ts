// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from './App';
import { CORRECTIONS_STORAGE_KEY } from '../storage/correctionsStore';

let root: ReturnType<typeof createRoot>;
const field = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const input = () => field<HTMLTextAreaElement>('.editor--in');
const output = () => field<HTMLTextAreaElement>('.editor--out');
const notice = () => field('.notice');
const undo = () => act(() => notice().querySelector('button')!.click());
const saved = () => JSON.parse(localStorage.getItem(CORRECTIONS_STORAGE_KEY) ?? '{"entries":[]}').entries as { prev?: string; next?: string; value: string }[];
function typeValue(el: HTMLTextAreaElement, text: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const pick = (text: string) => act(() => {
  [...document.querySelectorAll<HTMLButtonElement>('.candidates__list .chip')].find((c) => c.textContent!.endsWith(text))!.click();
});
const altR = () => act(() => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR', altKey: true, cancelable: true }));
});

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.clear();
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => { root.render(createElement(App)); });
});

afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('announces a picked correction and undoes it completely', () => {
  typeValue(input(), 'kuche ye');
  typeValue(input(), 'kuche ye');
  const before = output().value;
  const other = [...document.querySelectorAll('.candidates__list .chip:not(.chip--active)')][0].textContent!.replace(/^\d/, '');
  pick(other);
  expect(output().value).toBe(other);
  expect(notice().getAttribute('role')).toBe('status');
  expect(notice().textContent).toContain(other);
  undo();
  expect(output().value).toBe(before);
  expect(saved()).toEqual([]);
  expect(notice().textContent).toBe('');
});

it('announces a correction typed in the output and keeps the typed text after undo', () => {
  vi.useFakeTimers();
  typeValue(input(), 'salam');
  typeValue(output(), 'درود');
  act(() => { vi.advanceTimersByTime(1300); });
  expect(notice().textContent).toContain('درود');
  expect(saved()).toHaveLength(1);
  undo();
  expect(saved()).toEqual([]);
  expect(output().value).toBe('درود');
});

it('hides the notice after a while', () => {
  vi.useFakeTimers();
  typeValue(input(), 'salam');
  typeValue(output(), 'درود');
  act(() => { vi.advanceTimersByTime(1300); });
  act(() => { vi.advanceTimersByTime(8000); });
  expect(notice().textContent).toBe('');
  expect(saved()).toHaveLength(1);
});

it('forgets only this context first and offers to undo that', () => {
  const entry = { key: 'tarah', value: 'طراح', updatedAt: 1, hits: 1 };
  act(() => root.unmount());
  localStorage.setItem(CORRECTIONS_STORAGE_KEY, JSON.stringify({ version: 1, entries: [{ ...entry, stem: true }] }));
  vi.resetModules();
  return import('./App').then(async ({ App: Fresh }) => {
    root = createRoot(document.body.appendChild(document.createElement('div')));
    await act(async () => { root.render(createElement(Fresh)); });
    typeValue(input(), 'man tarah');
    pick('طرح');
    expect(saved()).toHaveLength(2);
    altR();
    expect(saved()).toEqual([expect.objectContaining({ value: 'طراح', stem: true })]);
    undo();
    expect(saved()).toHaveLength(2);
    altR();
    altR();
    expect(saved()).toEqual([]);
  });
});
