// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, beforeEach, expect, it, vi } from 'vitest';
import { CORRECTIONS_STORAGE_KEY } from '../storage/correctionsStore';

let root: ReturnType<typeof createRoot>;
const field = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const input = () => field<HTMLTextAreaElement>('.editor--in');
const output = () => field<HTMLTextAreaElement>('.editor--out');
const notice = () => field('.notice');
const undo = () => act(() => notice().querySelector('button')!.click());
const saved = () => JSON.parse(localStorage.getItem(CORRECTIONS_STORAGE_KEY) ?? '{"entries":[]}').entries as { key: string; prev?: string; next?: string; value: string }[];
function typeValue(el: HTMLTextAreaElement, text: string, caret = text.length) {
  act(() => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, text);
    el.setSelectionRange(caret, caret);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const pick = (text: string) => act(() => {
  [...document.querySelectorAll<HTMLButtonElement>('.candidates__list .chip')].find((c) => c.textContent!.endsWith(text))!.click();
});
const altKey = (code: string) => act(() => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code, altKey: true, cancelable: true }));
});

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.clear();
  // The corrections store lives as long as the module, so load a fresh one.
  vi.resetModules();
  const { App } = await import('./App');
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
    altKey('KeyR');
    expect(saved()).toEqual([expect.objectContaining({ value: 'طراح', stem: true })]);
    undo();
    expect(saved()).toHaveLength(2);
    altKey('KeyR');
    altKey('KeyR');
    expect(saved()).toEqual([]);
  });
});

it('undo keeps text typed after the pick', () => {
  typeValue(input(), 'salam man tarah');
  act(() => { input().setSelectionRange(12, 12); input().click(); });
  const before = output().value;
  pick('طراح');
  typeValue(output(), output().value + ' ادامه‌ی متن');
  undo();
  expect(output().value).toBe(before + ' ادامه‌ی متن');
});

it('undo keeps the typed word after another edit', () => {
  vi.useFakeTimers();
  typeValue(input(), 'salam man');
  typeValue(output(), 'درود من');
  act(() => { vi.advanceTimersByTime(1300); });
  typeValue(output(), 'درود من و تو');
  undo();
  expect(output().value).toBe('درود من و تو');
  expect(saved()).toEqual([]);
});

it('undo does not touch a new text', () => {
  typeValue(input(), 'man tarah');
  pick('طراح');
  typeValue(input(), 'ketab');
  undo();
  expect(output().value).toBe('کتاب');
});

it('undo cancels queued learning for the same word', () => {
  vi.useFakeTimers();
  typeValue(input(), 'man tarah');
  pick('طراح');
  typeValue(output(), 'من ترانه');
  undo();
  act(() => { vi.advanceTimersByTime(1500); });
  expect(saved()).toEqual([]);
});

it('says what was forgotten', () => {
  typeValue(input(), 'tarah');
  pick('طراح');
  pick('طرح');
  expect(notice().textContent).toContain('everywhere');
  for (const src of ['man tarah', 'in tarah', 'un tarah']) {
    altKey('KeyL');
    typeValue(input(), src);
    if (!output().value.endsWith('طراح')) pick('طراح');
  }
  altKey('KeyR');
  expect(output().value).not.toContain('طراح');
  expect(notice().textContent).toContain('General');
});

it('saves a word part with positions and an exception from the preview', () => {
  const button = (text: string) => [...document.querySelectorAll<HTMLButtonElement>('.candidates button, .scope button')].find((b) => b.textContent!.includes(text))!;
  typeValue(input(), 'hamtarahi tarah');
  pick('طراح');
  act(() => button('Applies to').click());
  act(() => button('Word part').click());
  act(() => [...document.querySelectorAll<HTMLInputElement>('.scope input[type=checkbox]')][2].click());
  expect(button('hamtarahi').textContent).toContain('همطراحی');
  act(() => button('tarahha').click());
  act(() => button('Save').click());
  expect(document.querySelector('.scope')).toBeNull();
  expect(output().value).toBe('همطراحی طراح');
  expect(saved()).toEqual([expect.objectContaining({ key: 'tarah', stem: true, end: true, except: ['tarahha'] })]);
  expect(notice().textContent).toContain('Word part');
  undo();
  expect(output().value).not.toContain('همطراحی');
});

it('creates and edits corrections in the list', () => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
  const dialog = () => [...document.querySelectorAll('dialog')].find((d) => d.querySelector('.search'))!;
  const button = (text: string) => [...dialog().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.includes(text))!;
  const fields = () => [...dialog().querySelectorAll<HTMLTextAreaElement>('.entry__fields input')];
  altKey('KeyK');
  act(() => button('Add').click());
  typeValue(fields()[0], 'Dafe ye');
  typeValue(fields()[1], 'دفعهٔ');
  act(() => button('Save').click());
  expect(saved()).toEqual([expect.objectContaining({ key: 'dafeye' })]);
  act(() => button('Add').click());
  typeValue(fields()[0], 'tarah');
  typeValue(fields()[1], 'طراح');
  act(() => button('Word part').click());
  act(() => button('Save').click());
  expect(dialog().querySelector('.entry')).toBeNull();
  act(() => dialog().querySelector<HTMLButtonElement>('[aria-label="Edit: tarah"]')!.click());
  typeValue(fields()[1], 'طرّاح');
  act(() => button('Save').click());
  expect(saved()).toContainEqual(expect.objectContaining({ key: 'tarah', value: 'طرّاح', stem: true }));
  typeValue(input(), 'tarahi');
  expect(output().value).toBe('طرّاحی');
  // Text the converter would never look up cannot be saved.
  for (const src of ['طراح', '123', 'salam khubi']) {
    act(() => button('Add').click());
    typeValue(fields()[0], src);
    typeValue(fields()[1], 'طراح');
    expect(button('Save').disabled).toBe(true);
    expect(dialog().textContent).toContain('Latin letters');
    act(() => button('Close').click());
  }
});

it('keeps the key and hidden settings of an edited entry', async () => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  const entry = { updatedAt: 1, hits: 1 };
  act(() => root.unmount());
  localStorage.setItem(CORRECTIONS_STORAGE_KEY, JSON.stringify({ version: 1, entries: [
    { ...entry, key: 'tupha', value: 'توپا' },
    { ...entry, key: 'tarah', value: 'طراح', end: true, partOnly: true },
    { ...entry, key: 'pa', value: 'پا', stem: true },
  ] }));
  vi.resetModules();
  const { App: Fresh } = await import('./App');
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => { root.render(createElement(Fresh)); });
  altKey('KeyK');
  for (const key of ['tupha', 'tarah', 'pa']) {
    act(() => document.querySelector<HTMLButtonElement>(`[aria-label="Edit: ${key}"]`)!.click());
    typeValue([...document.querySelectorAll<HTMLTextAreaElement>('.entry__fields input')][1], 'نو');
    act(() => [...document.querySelectorAll<HTMLButtonElement>('.entry .scope button')].find((b) => b.textContent === 'Save')!.click());
  }
  expect(saved()).toHaveLength(3);
  expect(saved()).toContainEqual(expect.objectContaining({ key: 'tupha', value: 'نو' }));
  expect(saved()).toContainEqual(expect.objectContaining({ key: 'tarah', value: 'نو', end: true, partOnly: true }));
  expect(saved()).toContainEqual(expect.objectContaining({ key: 'pa', value: 'نو', stem: true }));
});

async function openWith(entries: object[]) {
  act(() => root.unmount());
  localStorage.setItem(CORRECTIONS_STORAGE_KEY, JSON.stringify({ version: 1, entries: entries.map((e) => ({ updatedAt: 1, hits: 1, ...e })) }));
  vi.resetModules();
  const { App: Fresh } = await import('./App');
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => { root.render(createElement(Fresh)); });
}
const barButton = (text: string) => [...document.querySelectorAll<HTMLButtonElement>('.candidates .btn')].find((b) => b.textContent === text)!;

it.each([
  ['in daneshju', { key: 'daneshju', value: 'دانش\u200cجو' }],
  ['daneshju', { key: 'daneshju', value: 'دانش\u200cجو' }],
  ['ketabkhane', { key: 'ketabkhane', value: 'کتابخانه', stem: true, end: true, except: ['ketabkhanei'] }],
])('split and join restore the saved correction: %s', async (src, entry) => {
  await openWith([entry]);
  typeValue(input(), src);
  const before = [output().value, saved()];
  act(() => barButton('Split').click());
  expect(output().value).not.toBe(before[0]);
  if ('stem' in entry) expect(notice().textContent).toContain('word part removed');
  act(() => barButton('Join').click());
  expect([output().value, saved()]).toEqual(before);
  undo();
  expect(output().value).not.toBe(before[0]);
});

it('explains why an article cannot be added and closes the editor of a deleted entry', async () => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  await openWith([{ key: 'tarah', value: 'طراح', prev: 'in' }]);
  altKey('KeyK');
  const button = (text: string) => [...document.querySelectorAll<HTMLButtonElement>('dialog button')].find((b) => b.textContent === text)!;
  act(() => button('Edit').click());
  expect(document.querySelector('.entry')).not.toBeNull();
  act(() => button('Delete').click());
  expect(document.querySelector('.entry')).toBeNull();
  act(() => button('+ Add').click());
  const [key, value] = document.querySelectorAll<HTMLTextAreaElement>('.entry__fields input');
  typeValue(key, 'dafe ye');
  typeValue(value, 'دفعه یه');
  expect(document.querySelector('.entry')!.textContent).toContain('depends on the next word');
});

const joined = 'دانش\u200cجو';
const placeCaret = (field: HTMLTextAreaElement, pos: number) => {
  act(() => field.focus());
  field.setSelectionRange(pos, pos);
  act(() => { field.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft', bubbles: true })); });
};
const barWord = () => document.querySelector('.candidates__src')!.textContent;

it('keeps letters typed after a split', async () => {
  await openWith([{ key: 'daneshju', value: joined }]);
  typeValue(input(), 'daneshju');
  act(() => barButton('Split').click());
  typeValue(output(), 'دانش جوی');
  act(() => barButton('Join').click());
  expect(output().value).toBe(`${joined}ی`);
});

it('restores the correction after a neighbour changed and after an undone join', async () => {
  await openWith([{ key: 'daneshju', value: joined, stem: true }]);
  const before = saved();
  typeValue(input(), 'daneshju');
  act(() => barButton('Split').click());
  act(() => barButton('Join').click());
  undo();
  typeValue(input(), 'daneshju hastam');
  placeCaret(input(), 2);
  expect(barWord()).toBe('daneshju');
  act(() => barButton('Join').click());
  expect(output().value).toBe(`${joined} هستم`);
  expect(saved()).toEqual(before);
});

it('keeps the joined word active in the output', async () => {
  await openWith([{ key: 'ketabkhane', value: 'کتابخانه', stem: true }]);
  typeValue(input(), 'ketabkhane man');
  placeCaret(output(), 3);
  act(() => barButton('Split').click());
  act(() => barButton('Join').click());
  expect(output().value).toBe('کتابخانه من');
  expect(barWord()).toBe('ketabkhane');
});

it('does not join with a spelling saved for another context', async () => {
  const other = { key: 'daneshju', value: joined, prev: 'in' };
  await openWith([other]);
  typeValue(input(), 'man daneshju');
  typeValue(output(), 'من دانش جو');
  act(() => barButton('Join').click());
  expect(output().value).toBe('من دانشجو');
  expect(saved()).toContainEqual(expect.objectContaining(other));
});

it('joins the chosen one of two equal words', async () => {
  await openWith([{ key: 'daneshju', value: joined, stem: true }]);
  const src = 'in daneshju khub ast vali man daneshju';
  typeValue(input(), src);
  const at = (pos: number, label: string) => { placeCaret(input(), pos); act(() => barButton(label).click()); };
  at(5, 'Split');
  const one = output().value;
  at(src.length - 2, 'Split');
  at(src.length - 2, 'Join');
  expect(output().value).toBe(one);
  at(src.length - 2, 'Split');
  at(5, 'Join');
  expect(output().value.startsWith(`این ${joined} `)).toBe(true);
  expect(output().value.endsWith('من دانش جو')).toBe(true);
  expect(saved().some((e: { prev?: string; value: string }) => e.prev === 'in' && e.value === 'دانش جو')).toBe(false);
  expect(saved().some((e: { prev?: string; value: string }) => e.prev === 'man' && e.value === 'دانش جو')).toBe(true);
});

it('joins with the correction for the new neighbour', async () => {
  await openWith([{ key: 'daneshju', value: joined, prev: 'in' }, { key: 'daneshju', value: 'دانشجو' }]);
  const before = saved();
  typeValue(input(), 'in daneshju');
  act(() => barButton('Split').click());
  typeValue(input(), 'man daneshju');
  act(() => barButton('Join').click());
  expect(output().value).toBe('من دانشجو');
  expect(saved()).toEqual(before);
});

it('keeps a split from an earlier text', async () => {
  await openWith([{ key: 'daneshju', value: joined, stem: true }]);
  typeValue(input(), 'in daneshju khub ast');
  placeCaret(input(), 5);
  act(() => barButton('Split').click());
  altKey('KeyL');
  typeValue(input(), 'in daneshju ast');
  placeCaret(input(), 5);
  act(() => barButton('Join').click());
  expect(saved()).toContainEqual(expect.objectContaining({ next: 'khub', value: 'دانش جو' }));
});

it('joins the clicked word after the neighbours of two split words changed', async () => {
  await openWith([{ key: 'daneshju', value: joined, stem: true }]);
  typeValue(input(), 'in daneshju khub ast vali man daneshju');
  for (const pos of [5, 33]) {
    placeCaret(input(), pos);
    act(() => barButton('Split').click());
  }
  typeValue(input(), 'un daneshju khub ast vali un daneshju');
  placeCaret(input(), 5);
  act(() => barButton('Join').click());
  expect(output().value.startsWith(`اون ${joined} خوب`)).toBe(true);
});

it.each([{}, { stem: true, end: true }])('joins equal words in any order without losing the correction: %j', async (part) => {
  const src = 'in daneshju khub ast vali man daneshju';
  for (const order of [[5, 33], [33, 5]]) {
    await openWith([{ key: 'daneshju', value: joined, ...part }]);
    typeValue(input(), src);
    const before = [output().value, saved()];
    const click = (pos: number, label: string) => { placeCaret(input(), pos); act(() => barButton(label).click()); };
    click(5, 'Split');
    click(33, 'Split');
    const split = [output().value, saved()];
    click(order[0], 'Join');
    expect(output().value.match(new RegExp(joined, 'g'))).toHaveLength(1);
    expect(saved().some((e: object) => !('prev' in e) && !('next' in e) && (e as { value: string }).value === joined)).toBe(true);
    undo();
    expect([output().value, saved()]).toEqual(split);
    click(order[0], 'Join');
    click(order[1], 'Join');
    expect([output().value, saved()]).toEqual(before);
  }
}, 20_000);

it('joins with the general correction in a new text', async () => {
  await openWith([{ key: 'daneshju', value: joined }]);
  typeValue(input(), 'in daneshju khub ast');
  placeCaret(input(), 5);
  act(() => barButton('Split').click());
  altKey('KeyL');
  typeValue(input(), 'in daneshju ast');
  placeCaret(input(), 5);
  act(() => barButton('Join').click());
  expect(output().value).toBe(`این ${joined} است`);
  expect(saved().some((e: { prev?: string; next?: string; value: string }) => !e.prev && !e.next && e.value === joined)).toBe(true);
});

it('keeps the other word split after the neighbours of both changed', async () => {
  await openWith([{ key: 'daneshju', value: joined }]);
  typeValue(input(), 'in daneshju khub ast vali man daneshju');
  for (const pos of [5, 33]) {
    placeCaret(input(), pos);
    act(() => barButton('Split').click());
  }
  typeValue(input(), 'un daneshju khub ast vali un daneshju');
  placeCaret(input(), 5);
  act(() => barButton('Join').click());
  expect(output().value).toBe(`اون ${joined} خوب است ولی اون دانش جو`);
  const before = saved();
  await openWith(before);
  typeValue(input(), 'un daneshju khub ast vali un daneshju');
  expect(output().value).toBe(`اون ${joined} خوب است ولی اون دانش جو`);
});

it.each([{}, { stem: true, end: true }])('leaves other words alone after a split word was deleted: %j', async (part) => {
  const lines = ['in daneshju khub ast', 'man daneshju shod', 'un daneshju raft'];
  await openWith([{ key: 'daneshju', value: joined, ...part }]);
  typeValue(input(), lines.join('\n'));
  for (const pos of [5, lines.join('\n').length - 8]) {
    placeCaret(input(), pos);
    act(() => barButton('Split').click());
  }
  typeValue(input(), lines.slice(1).join('\n'));
  placeCaret(input(), lines.slice(1).join('\n').length - 8);
  act(() => barButton('Join').click());
  expect(output().value.match(new RegExp(joined, 'g'))).toHaveLength(2);
  expect(saved().some((e: { prev?: string; value: string }) => e.prev === 'man' && e.value === 'دانش جو')).toBe(false);
  expect(saved()).toContainEqual(expect.objectContaining({ prev: 'in', next: 'khub', value: 'دانش جو' }));
});

const type = (texts: string[]) => texts.forEach((text) => typeValue(input(), text));

it('removes a split after its word was retyped and a neighbour changed', async () => {
  await openWith([{ key: 'daneshju', value: joined }]);
  const before = saved();
  type(['in daneshju khub ast']);
  placeCaret(input(), 5);
  act(() => barButton('Split').click());
  type(['in daneshj khub ast', 'in danesh khub ast', 'in daneshj khub ast', 'in daneshju khub ast', 'ba daneshju khub ast']);
  placeCaret(input(), 5);
  act(() => barButton('Join').click());
  expect(output().value).toContain(joined);
  expect(saved()).toEqual(before);
});

it('keeps a split on screen while both neighbours change', async () => {
  await openWith([{ key: 'daneshju', value: joined, stem: true, end: true }]);
  const rest = '\nman daneshju shod\nun daneshju raft';
  type([`in daneshju khub ast${rest}`]);
  const click = (label: string, pos: number) => { placeCaret(input(), pos); act(() => barButton(label).click()); };
  click('Split', 5);
  click('Split', input().value.length - 8);
  type([`ba daneshju khub ast${rest}`, `ba daneshju bud ast${rest}`]);
  const first = output().value.split('\n')[0];
  expect(first).toContain('دانش جو');
  click('Join', input().value.length - 8);
  expect(output().value.split('\n')[0]).toBe(first);
  expect(saved()).toContainEqual(expect.objectContaining({ prev: 'ba', next: 'bud', value: 'دانش جو' }));
});

it.each([{}, { stem: true, end: true }])('keeps chosen spellings through typing, another choice and undo: %j', async (part) => {
  await openWith([{ key: 'daneshju', value: joined, ...part }]);
  type(['in daneshju khub ast vali ketab']);
  placeCaret(input(), 5);
  act(() => barButton('Split').click());
  // Choosing something for another word does not release the split.
  placeCaret(input(), input().value.length - 2);
  act(() => document.querySelectorAll<HTMLButtonElement>('.candidates__list button')[1].click());
  const other = output().value.split(' ').pop()!;
  type(['i daneshju khub ast vali ketab', 'ba daneshju khub ast vali ketab', 'ba daneshju bud ast vali ketab', 'ba daneshju bud ast ke ketab']);
  expect(output().value).toContain('دانش جو');
  expect(output().value.endsWith(other)).toBe(true);
  placeCaret(input(), 5);
  act(() => barButton('Join').click());
  expect(output().value).toContain(joined);
  undo();
  type(['un daneshju bud ast ke ketab', 'un daneshju raft ast ke ketab']);
  expect(output().value).toContain('دانش جو');
});

it('releases a chosen spelling on reset', async () => {
  await openWith([{ key: 'daneshju', value: joined }]);
  type(['in daneshju khub ast']);
  placeCaret(input(), 5);
  act(() => barButton('Split').click());
  altKey('KeyR');
  type(['ba daneshju khub ast', 'ba daneshju bud ast']);
  expect(output().value).not.toContain('دانش جو');
});

const splitFirst = (pos = 5) => {
  placeCaret(input(), pos);
  act(() => barButton('Split').click());
};
/** Choose the second suggestion for the last word. */
const pickLast = () => {
  placeCaret(input(), input().value.length - 1);
  act(() => document.querySelectorAll<HTMLButtonElement>('.candidates__list button')[1].click());
};

it('follows corrections deleted in the list', async () => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  await openWith([{ key: 'daneshju', value: joined }]);
  type(['in daneshju khub ast vali tarah']);
  splitFirst();
  pickLast();
  const last = output().value.split(' ').pop()!;
  altKey('KeyK');
  for (;;) {
    const row = [...document.querySelectorAll('dialog tr')].find((e) => e.textContent?.includes('دانش جو'));
    if (!row) break;
    act(() => [...row.querySelectorAll('button')].find((b) => b.textContent === 'Delete')!.click());
  }
  expect(output().value).toContain(joined);
  expect(output().value.endsWith(last)).toBe(true);
});

it('does not repeat a choice for the same word typed before it', async () => {
  await openWith([{ key: 'daneshju', value: joined }]);
  const text = 'daneshju khub ast vali tarah';
  type([text]);
  splitFirst(3);
  pickLast();
  const line = 'daneshju raft\n';
  type([...line].map((_, i) => line.slice(0, i + 1) + text));
  expect(output().value.split('\n')[0]).toContain(joined);
  expect(output().value.split('\n')[1]).toContain('دانش جو');
});

it('restores words after a replacement across them is gone', async () => {
  await openWith([]);
  type(['in ketab khub ast vali man raft']);
  const before = output().value;
  typeValue(output(), before.replace('خوب است ولی', 'عالیست'));
  type(['in ketab bad ast vali man raft', 'in ketab bad ast ama man raft']);
  expect(output().value).toContain('بد است اما');
});

it('keeps a chosen spelling when its word is retyped and both neighbours change', async () => {
  await openWith([{ key: 'daneshju', value: joined }]);
  type(['in daneshju khub ast']);
  splitFirst();
  type(['in daneshj khub ast', 'in danesh khub ast', 'in daneshj khub ast', 'in daneshju khub ast']);
  expect(output().value).toContain('دانش جو');
  type(['ba daneshju khub ast', 'ba daneshju bud ast']);
  expect(output().value).toContain('دانش جو');
});

async function reload() {
  act(() => root.unmount());
  vi.resetModules();
  const { App: Fresh } = await import('./App');
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => { root.render(createElement(Fresh)); });
}

it('restores chosen spellings with the draft', async () => {
  const settle = () => act(async () => { await new Promise((done) => setTimeout(done, 400)); });
  await openWith([{ key: 'daneshju', value: joined }]);
  type(['in daneshju khub ast']);
  splitFirst();
  type(['ba daneshju khub ast', 'ba daneshju bud ast']);
  const text = output().value;
  expect(text).toContain('دانش جو');
  await settle();
  await reload();
  expect(output().value).toBe(text);
  // The restored choice still follows the text, and a reset is saved too.
  type(['un daneshju bud ast', 'un daneshju raft ast']);
  expect(output().value).toContain('دانش جو');
  placeCaret(input(), 5);
  altKey('KeyR');
  const reset = output().value;
  expect(reset).not.toContain('دانش جو');
  await settle();
  await reload();
  expect(output().value).toBe(reset);
  expect(localStorage.getItem('pinglish.draft-choices.v1')).toBeNull();
}, 20_000);

it('saves a reset before the page closes', async () => {
  await openWith([]);
  type(['in ketab khub ast']);
  const automatic = output().value;
  typeValue(output(), automatic.replace('کتاب', 'دفتر'));
  await act(async () => { await new Promise((done) => setTimeout(done, 1600)); });
  expect(localStorage.getItem('pinglish.draft-choices.v1')).toContain('دفتر');
  placeCaret(input(), 5);
  altKey('KeyR');
  act(() => { window.dispatchEvent(new Event('beforeunload')); });
  await reload();
  expect(output().value).toBe(automatic);
}, 20_000);

it('releases a replacement across words as a whole when its first word is retyped', async () => {
  await openWith([]);
  type(['in ketab khub ast va man raftam']);
  const replaced = output().value.replace('خوب است', 'عالیه');
  typeValue(output(), replaced, replaced.indexOf('عالیه') + 'عالیه'.length);
  type(['in medad khub ast va man raftam', 'in medad khub ast vali man raftam']);
  expect(output().value).toContain('عالیه ولی');
  type(['in medad khu ast vali man raftam', 'in medad khub ast vali man raftam']);
  expect(output().value).not.toContain('عالیه است');
});

it('ends a paused choice when the word is replaced or its correction deleted', async () => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  await openWith([{ key: 'daneshju', value: joined }]);
  const start = () => {
    type(['', 'in daneshju khub ast']);
    placeCaret(input(), 5);
    if (barButton('Split')) act(() => barButton('Split').click());
    type(['un daneshju khub ast', 'un daneshju bud ast']);
    expect(output().value).toContain('دانش جو');
  };
  start();
  type(['un ketab bud ast', 'un daneshju bud ast']);
  expect(output().value).toContain(joined);
  await openWith([{ key: 'daneshju', value: joined }]);
  start();
  type(['un daneshj bud ast']);
  altKey('KeyK');
  for (;;) {
    const row = [...document.querySelectorAll('dialog tr')].find((e) => e.textContent?.includes('دانش جو'));
    if (!row) break;
    act(() => [...row.querySelectorAll('button')].find((b) => b.textContent === 'Delete')!.click());
  }
  type(['un daneshju bud ast']);
  expect(output().value).toContain(joined);
}, 20_000);

it('keeps a replacement across words after a reload without learning it for one word', async () => {
  await openWith([]);
  type(['in ketab khub ast va man raftam']);
  const replaced = output().value.replace('خوب است', 'عالیه');
  typeValue(output(), replaced, replaced.indexOf('عالیه') + 'عالیه'.length);
  await act(async () => { await new Promise((done) => setTimeout(done, 1600)); });
  expect(localStorage.getItem('pinglish.corrections.v1') ?? '').not.toContain('عالیه');
  await reload();
  expect(output().value).toBe(replaced);
  altKey('KeyL');
  type(['in ketab khub ast']);
  expect(output().value).toBe('این کتاب خوب است');
}, 20_000);

it('still tells a replacement from a deletion after undoing a learned correction', async () => {
  const settle = () => act(async () => { await new Promise((done) => setTimeout(done, 1500)); });
  const over = (old: string, text: string) => {
    const at = output().value.indexOf(old);
    expect(at).toBeGreaterThanOrEqual(0);
    typeValue(output(), output().value.replace(old, text), at + text.length);
  };
  await openWith([]);
  type(['in ketab khub ast vali man raftam']);
  over('خوب است', 'عالیه');
  await settle();
  over('ولی', 'اما');
  await settle();
  expect(saved().some((e) => e.key === 'vali')).toBe(true);
  undo();
  expect(saved()).toEqual([]);
  over('عالیه', 'خوبه');
  await settle();
  expect(saved()).toEqual([]);
  over('اما', 'لیکن');
  await settle();
  expect(new Set(saved().map((e) => e.key))).toEqual(new Set(['vali']));
}, 20_000);

it.each([
  ['its word is retyped', ['in ketab khu ast vali man raftam']],
  ['the input is cleared and restored', ['']],
])('does not learn a replacement for one word after %s in the input', async (_, between) => {
  const settle = () => act(async () => { await new Promise((done) => setTimeout(done, 1500)); });
  const over = (old: string, text: string) => {
    const at = output().value.indexOf(old);
    expect(at).toBeGreaterThanOrEqual(0);
    typeValue(output(), output().value.replace(old, text), at + text.length);
  };
  const text = 'in ketab khub ast vali man raftam';
  await openWith([]);
  type([text]);
  over('خوب است', 'عالیه');
  await settle();
  type([...between, text]);
  over('عالیه', 'قشنگ');
  await settle();
  expect(saved()).toEqual([]);
  // The word behind it is still learned.
  over('ولی', 'اما');
  await settle();
  expect(new Set(saved().map((e) => e.key))).toEqual(new Set(['vali']));
}, 20_000);

it.each(['clearing the input', 'a reload'])('still learns a word next to a deleted one after undo and %s', async (way) => {
  const settle = () => act(async () => { await new Promise((done) => setTimeout(done, 1500)); });
  const over = (old: string, text: string) => {
    const at = output().value.indexOf(old);
    expect(at).toBeGreaterThanOrEqual(0);
    typeValue(output(), output().value.replace(old, text), at + text.length);
  };
  const text = 'in ketab khub ast vali man raftam';
  await openWith([]);
  type([text]);
  over('است ', '');
  await settle();
  over('ولی', 'اما');
  await settle();
  undo();
  expect(saved()).toEqual([]);
  if (way === 'a reload') { await settle(); await reload(); }
  else type(['', text]);
  over('اما', 'لیکن');
  await settle();
  expect(new Set(saved().map((e) => `${e.key}=${e.value}`))).toEqual(new Set(['vali=لیکن']));
}, 20_000);

it.each<[string, [string, string][], string, string]>([
  ['the first of two replaced one after the other', [['خوب', ''], [' است', ''], ['کتاب ', 'کتاب عالی']], 'in ketab bad ast vali man', 'این کتاب بد عالی ولی من'],
  ['the second of two replaced together', [['خوب است', 'عالیه']], 'in ketab khub bud vali man', 'این کتاب عالیه بود ولی من'],
  ['one deleted with the space behind it', [['است ', '']], 'in ketab khub bud vali man', 'این کتاب خوب بود ولی من'],
  ['one deleted with the space before it', [[' است', '']], 'in ketab khub bud vali man', 'این کتاب خوب بود ولی من'],
  ['the first of two deleted with a space', [['خوب است ', '']], 'in ketab bad ast vali man', 'این کتاب بد ولی من'],
  ['the second of two deleted with a space', [['خوب است ', '']], 'in ketab khub bud vali man', 'این کتاب بود ولی من'],
  ['the last word', [[' من', '']], 'in ketab khub ast vali to', 'این کتاب خوب است ولی تو'],
  // A space deleted on its own stays deleted.
  ['a word next to a deleted space', [['خوب است', 'خوباست']], 'in ketab bad ast vali man', 'این کتاب بداست ولی من'],
  ['a word near a passage that stays deleted', [[' است ', '']], 'un ketab khub ast vali man', 'اون کتاب خوبولی من'],
])('keeps the words apart after changing %s in the input', async (_, edits, next, expected) => {
  await openWith([]);
  type(['in ketab khub ast vali man']);
  const start = Date.now();
  let step = 0;
  const clock = vi.spyOn(Date, 'now').mockImplementation(() => start + step * 2000);
  for (const [old, text] of edits) {
    step++; // Every step is a run of its own.
    const at = output().value.indexOf(old);
    expect(at).toBeGreaterThanOrEqual(0);
    const caret = old === 'خوب است' && text === 'خوباست' ? at + 'خوب'.length : at + text.length;
    typeValue(output(), output().value.slice(0, at) + text + output().value.slice(at + old.length), caret);
  }
  clock.mockRestore();
  const before = output().value;
  type([next]);
  expect(output().value).toBe(expected);
  // The old text brings the edited output back.
  type(['in ketab khub ast vali man']);
  expect(output().value).toBe(before);
});

it('saves a pending correction when the app is closed and nothing later', async () => {
  await openWith([]);
  type(['in ketab khub ast vali man']);
  typeValue(output(), output().value.replace('است', 'عالی'));
  expect(saved()).toEqual([]);
  act(() => root.unmount());
  expect(saved()).toContainEqual(expect.objectContaining({ key: 'ast', value: 'عالی' }));
  localStorage.clear();
  await new Promise((done) => setTimeout(done, 1600));
  expect(saved()).toEqual([]);
  root = createRoot(document.body);
});

const deleteText = (old: string) => {
  const at = output().value.indexOf(old);
  expect(at).toBeGreaterThanOrEqual(0);
  typeValue(output(), output().value.slice(0, at) + output().value.slice(at + old.length), at);
};

it.each([
  ['with the space before it', 'in ketab khub ast vali man', ' است', 'ast'],
  ['with the space behind it', 'in ketab khub ast vali man', 'است ', 'ast'],
  ['before a bracket', 'in khub ast (sib) man', 'است ', 'ast'],
  ['after a comma', 'in khub, ast vali', ' است', 'ast'],
  ['before a comma', 'in khub ast, vali', ' است', 'ast'],
])('resets a word deleted %s together with the space', async (_, text, old, word) => {
  await openWith([]);
  type([text]);
  const automatic = output().value;
  deleteText(old);
  placeCaret(input(), text.indexOf(word) + 1);
  altKey('KeyR');
  expect(output().value).toBe(automatic);
});

it('keeps words apart next to brackets and commas when the source changes', async () => {
  await openWith([]);
  type(['in khub ast (sib) man']);
  deleteText('است ');
  type(['in khub bud (sib) man']);
  expect(output().value).toBe('این خوب بود (سیب) من');
  altKey('KeyL');
  type(['in khub, ast vali']);
  deleteText(' است');
  type(['in khub, bud vali']);
  expect(output().value).toBe('این خوب، بود ولی');
  altKey('KeyL');
  type(['in khub, ast vali']);
  deleteText('، است');
  type(['in khub, bud vali']);
  expect(output().value).toBe('این خوب، بود ولی');
});

it('picks a suggestion for a deleted word with its space and undoes both', async () => {
  await openWith([]);
  type(['in ketab tarah raft va in ketab tarah raft']);
  deleteText(output().value.split(' ')[2] + ' ');
  const before = output().value;
  placeCaret(input(), 'in ketab ta'.length);
  const second = document.querySelectorAll<HTMLButtonElement>('.candidates__list button')[1];
  act(() => second.click());
  expect(output().value.split(' ')).toHaveLength(9);
  undo();
  expect(output().value).toBe(before);
});

it('undoes a suggestion for a deleted word after a word was typed before it', async () => {
  await openWith([]);
  type(['in ketab tarah raft']);
  deleteText(output().value.split(' ')[2] + ' ');
  const before = output().value;
  placeCaret(input(), 'in ketab ta'.length);
  act(() => document.querySelectorAll<HTMLButtonElement>('.candidates__list button')[1].click());
  type(['va in ketab tarah raft']);
  undo();
  expect(output().value).toBe(`و ${before}`);
});

it.each<[string, string, string, string, string]>([
  ['in khub (ast) vali', ' (است)', 'ast', 'in khub (bud) vali', 'این خوب (بود) ولی'],
  ['in khub (ast) vali', '(است) ', 'ast', 'in khub (bud) vali', 'این خوب (بود) ولی'],
  ['in khub "ast" vali', ' "است"', 'ast', 'in khub "bud" vali', 'این خوب "بود" ولی'],
  // The other word in the brackets stays deleted.
  ['in khub (ast man) vali', ' (است من)', 'ast', 'in khub (bud man) vali', 'این خوب (بود) ولی'],
  // Brackets around a word that stays deleted stay deleted.
  ['in khub ast (sib) vali', ' است (سیب)', 'ast', 'in khub bud (sib) vali', 'این خوب بود ولی'],
])('returns brackets and quotes in pairs: %s', async (text, old, word, changed, expected) => {
  await openWith([]);
  type([text]);
  deleteText(old);
  const before = output().value;
  type([changed]);
  expect(output().value).toBe(expected);
  type([text]);
  expect(output().value).toBe(before);
  placeCaret(input(), text.indexOf(word) + 1);
  altKey('KeyR');
  expect(output().value).toBe(expected.replace('بود', 'است'));
});

it('leaves brackets away that were deleted without their word', async () => {
  await openWith([]);
  type(['in khub (ast) vali']);
  deleteText('(');
  deleteText(')');
  type(['in khub (bud) vali']);
  expect(output().value).toBe('این خوب بود ولی');
});

it.each<[string, string, string[], string[], string]>([
  ['a word before it is removed', 'ketab bad ketab raft vali man', [' ولی'], ['ketab bad ketab vali man'], 'کتاب بد کتاب من'],
  ['words are added next to it', 'khub man ast 12 raft 12', [' رفت'], ['man ast 12 raft 12', 'man ast 12 bud raft 12'], 'من است ۱۲ بود ۱۲'],
  ['words between two of them are removed', 'khub bud bad sib, ast raft in 12', [' است رفت', 'بد '], ['khub bud bad ast raft in 12'], 'خوب بود این ۱۲'],
  ['a word between two of them is replaced', 'ketab 12 man bud vali man', [' ۱۲', 'من بود '], ['ketab man bud vali man', 'ketab man bud sib man'], 'کتاب سیب من'],
])('keeps one space around deleted words when %s', async (_, text, deleted, inputs, expected) => {
  await openWith([]);
  type([text]);
  deleted.forEach(deleteText);
  type(inputs);
  expect(output().value).toBe(expected);
});

it('keeps two spaces that were left on purpose', async () => {
  await openWith([]);
  type(['in ketab khub ast vali man']);
  deleteText('است');
  type(['un ketab khub ast vali man']);
  expect(output().value).toBe('اون کتاب خوب  ولی من');
});

describe('undo with the same word and context twice', () => {
  const twice = 'in ketab tarah raft in ketab tarah raft';
  /** Delete one of the two words and pick a suggestion for it. */
  const pickDeleted = async (n: 0 | 1) => {
    await openWith([]);
    type([twice]);
    const word = output().value.split(' ')[2];
    const at = n ? output().value.lastIndexOf(word) : output().value.indexOf(word);
    typeValue(output(), output().value.slice(0, at) + output().value.slice(at + word.length + 1), at);
    const before = output().value;
    placeCaret(input(), (n ? twice.lastIndexOf('tarah') : twice.indexOf('tarah')) + 2);
    act(() => document.querySelectorAll<HTMLButtonElement>('.candidates__list button')[1].click());
    return before;
  };

  it('removes the right one after words were typed before it', async () => {
    const before = await pickDeleted(1);
    type([`va ${twice}`, `va man ${twice}`, `va man ro ${twice}`, `va man ro kar ${twice}`]);
    undo();
    expect(output().value.endsWith(before)).toBe(true);
  });

  it('keeps the other one if the word is gone', async () => {
    await pickDeleted(0);
    type(['in ketab tarah raft']);
    const text = output().value;
    expect(text.split(' ')).toHaveLength(4);
    undo();
    expect(output().value.split(' ')).toHaveLength(4);
  });
});

it.each([
  ['in khub: ast vali man', ': ', ':'],
  ['in khub, ast vali man', '، ', '،'],
  ['in khub! ast vali man', '! ', '!'],
  ['in khub: ast vali man', ': است ', ':'],
  ['in khub ast vali man', ' است ', ''],
])('keeps texts joined on purpose next to punctuation: %s', async (text, old, joinedText) => {
  await openWith([]);
  type([text]);
  const at = output().value.indexOf(old);
  expect(at).toBeGreaterThanOrEqual(0);
  typeValue(output(), output().value.slice(0, at) + joinedText + output().value.slice(at + old.length), at + joinedText.length);
  const before = output().value;
  type([`${text}\nsib`]);
  expect(output().value).toBe(`${before}\nسیب`);
});

it('adds no space next to one typed over deleted words', async () => {
  await openWith([]);
  type(['in ketab khub ast vali man']);
  const at = output().value.indexOf(' خوب است ');
  typeValue(output(), output().value.replace(' خوب است ', ''), at);
  typeValue(output(), `${output().value.slice(0, at)} ${output().value.slice(at)}`, at + 1);
  expect(output().value).toBe('این کتاب ولی من');
  type(['in ketab khub ast vali man\nsib']);
  expect(output().value).toBe('این کتاب ولی من\nسیب');
});

describe('text typed into a space next to a deleted word', () => {
  /** Replace text in the output with the caret behind it. */
  const replaceText = (old: string, text: string) => {
    const at = output().value.indexOf(old);
    expect(at).toBeGreaterThanOrEqual(0);
    typeValue(output(), output().value.slice(0, at) + text + output().value.slice(at + old.length), at + text.length);
  };
  const cases: [string, string, string, string, string, string][] = [
    ['خوب است', 'خوب، است', ' است', 'ast', 'این خوب، ولی', 'این خوب، بود ولی'],
    ['خوب', 'خوب و', ' است', 'ast', 'این خوب و ولی', 'این خوب و بود ولی'],
    ['خوب', 'خوب و', 'خوب ', 'khub', 'این و است ولی', 'این بود و است ولی'],
    // Nothing is added after an opening bracket.
    ['خوب', 'خوب (', ' است', 'ast', 'این خوب ( ولی', 'این خوب (بود ولی'],
  ];

  it.each(cases)('keeps the space when the word changes: %s → %s, without %s', async (old, text, deleted, word, before, expected) => {
    await openWith([]);
    type(['in khub ast vali']);
    replaceText(old, text);
    deleteText(deleted);
    expect(output().value).toBe(before);
    type(['in khub ast vali'.replace(word, 'bud')]);
    expect(output().value).toBe(expected);
    type(['in khub ast vali']);
    expect(output().value).toBe(before);
  });

  it.each([
    ['/', 'است', 'ast', 'این خوب/بود ولی'],
    ['-', 'است', 'ast', 'این خوب-بود ولی'],
    ['-', 'خوب', 'khub', 'این بود-است ولی'],
    ['_', 'خوب', 'khub', 'این بود_است ولی'],
    [' -', 'است ', 'ast', 'این خوب - بود ولی'],
  ])('keeps words joined with "%s" when one is deleted and changed', async (sign, deleted, word, expected) => {
    await openWith([]);
    type(['in khub ast vali']);
    // With a space before it, the sign is typed in front of the existing space.
    replaceText(sign.startsWith(' ') ? 'خوب' : 'خوب ', `خوب${sign}`);
    deleteText(deleted);
    type(['in khub ast vali'.replace(word, 'bud')]);
    expect(output().value).toBe(expected);
  });

  it('keeps the space if the new word brings a comma', async () => {
    await openWith([]);
    type(['in khub ast vali']);
    replaceText('خوب است', 'خوب، است');
    deleteText('است ');
    type(['in khub bud, vali']);
    expect(output().value).toBe('این خوب، بود، ولی');
  });

  it.each(cases)('keeps the space on reset and removes it on undo: %s → %s, without %s', async (old, text, deleted, word, before, expected) => {
    await openWith([]);
    type(['in khub ast vali']);
    replaceText(old, text);
    deleteText(deleted);
    placeCaret(input(), 'in khub ast vali'.indexOf(word) + 1);
    const own = word === 'ast' ? 'است' : 'خوب';
    act(() => document.querySelectorAll<HTMLButtonElement>('.candidates__list button')[1].click());
    const [start, end] = expected.split('بود');
    const picked = output().value.slice(start.length, -end.length);
    expect(output().value).toBe(start + picked + end);
    expect(picked).toMatch(/^[^\s،]+$/);
    undo();
    expect(output().value).toBe(before);
    altKey('KeyR');
    expect(output().value).toBe(start + own + end);
  });
});

it('keeps a corrected word when a separate ending follows', () => {
  vi.useFakeTimers();
  typeValue(input(), 'logo');
  typeValue(output(), 'لوگو');
  act(() => { vi.advanceTimersByTime(1300); });
  typeValue(input(), 'logo hay');
  expect(output().value).toBe('لوگوهای');
  // The ending may also be written apart.
  typeValue(output(), 'لوگو های');
  act(() => { vi.advanceTimersByTime(1300); });
  expect(saved().find((e) => e.key === 'logohay')?.value).toBe('لوگو های');
  typeValue(input(), 'logo');
  typeValue(input(), 'logo hay');
  expect(output().value).toBe('لوگو های');
});
