// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { convertField } from './convert';
import { applyConversion, fieldRequest, readField } from './fields';

function mount<T extends HTMLElement>(html: string): T {
  document.body.innerHTML = html;
  const field = document.body.firstElementChild as T;
  field.focus();
  return field;
}

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, 'execCommand');
  document.body.replaceChildren();
});

describe('extension field replacement', () => {
  it.each(['text', 'search', 'url', 'tel'])('preserves a backward selection in a %s input', (type) => {
    const field = mount<HTMLInputElement>(`<input type="${type}" value="left salam right">`);
    field.setSelectionRange(5, 10, 'backward');
    const original = readField(document)!;
    expect(fieldRequest(original)).toEqual({ text: 'salam', caret: 0 });

    document.execCommand = vi.fn((_operation, _showUI, value) => {
      field.setRangeText(value!, field.selectionStart!, field.selectionEnd!, 'end');
      return true;
    });
    expect(applyConversion(document, original, { text: 'سلام', caret: 0 })).toBe(true);
    expect(field.value).toBe('left سلام right');
    expect([field.selectionStart, field.selectionEnd, field.selectionDirection]).toEqual([5, 9, 'backward']);
    expect(document.execCommand).toHaveBeenCalledOnce();
  });

  it('leaves the text and caret alone if the native editor rejects the operation', () => {
    const field = mount<HTMLTextAreaElement>('<textarea>salam</textarea>');
    field.setSelectionRange(2, 2);
    const original = readField(document)!;
    document.execCommand = vi.fn(() => false);
    expect(applyConversion(document, original, { text: 'سلام', caret: 2 })).toBe(false);
    expect([field.value, field.selectionStart, field.selectionEnd]).toEqual(['salam', 2, 2]);
  });

  it('skips a stale result after either cursor movement or new input', () => {
    const field = mount<HTMLInputElement>('<input value="salam">');
    const original = readField(document)!;
    document.execCommand = vi.fn();
    field.setSelectionRange(2, 2);
    expect(applyConversion(document, original, { text: 'سلام', caret: 0 })).toBe(false);
    field.setSelectionRange(0, 0);
    field.value = 'salam!';
    expect(applyConversion(document, original, { text: 'سلام', caret: 0 })).toBe(false);
    expect(document.execCommand).not.toHaveBeenCalled();
  });

  it('skips a result that exceeds the field limit', () => {
    const field = mount<HTMLInputElement>('<input value="taxi" maxlength="4">');
    field.setSelectionRange(0, 4);
    const original = readField(document)!;
    document.execCommand = vi.fn();
    expect(applyConversion(document, original, { text: 'تاکسی', caret: 0 })).toBe(false);
    expect(document.execCommand).not.toHaveBeenCalled();
  });

  it.each([
    '<input type="password" value="salam">',
    '<input type="email" value="salam@example.test">',
    '<input type="tel" autocomplete="one-time-code" value="123456">',
    '<input autocomplete="section-login one-time-code" value="salam">',
    '<textarea readonly>salam</textarea>',
  ])('skips protected fields (%s)', (html) => {
    mount(html);
    expect(readField(document)).toBeUndefined();
  });

  it('maps a backward selection across editable lines', () => {
    const field = mount('<div tabindex="0" contenteditable>salam<div>khubi</div><div><br></div></div>');
    const first = field.firstChild!;
    const second = field.children[0].firstChild!;
    document.getSelection()!.setBaseAndExtent(second, 2, first, 3);
    const original = readField(document)!;
    expect(original.text).toBe('salam\nkhubi\n');
    expect(original.direction).toBe('backward');
    expect(fieldRequest(original)).toEqual({ text: 'am\nkh', caret: 0 });
  });

  it('skips markup and selections outside the editable root', () => {
    const field = mount('<div tabindex="0" contenteditable><b>salam</b></div>');
    document.getSelection()!.selectAllChildren(field);
    expect(readField(document)).toBeUndefined();
    field.textContent = 'salam';
    const outside = document.body.appendChild(document.createTextNode(' outside'));
    document.getSelection()!.setBaseAndExtent(field.firstChild!, 0, outside, 2);
    expect(readField(document)).toBeUndefined();
  });
});

describe('whole-field caret mapping', () => {
  it.each([[0, 0], [5, 4], [6, 5], [11, 9]])('maps offset %i to %i', (source, target) => {
    expect(convertField('salam khubi', source)).toMatchObject({ text: 'سلام خوبی', caret: target });
  });

  it('preserves offsets around ZWNJ and supplementary characters', () => {
    expect(convertField('miravam 😃 salam', 10)).toMatchObject({ text: 'می‌روم 😃 سلام', caret: 9 });
  });
});
