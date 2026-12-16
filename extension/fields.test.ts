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
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, 'execCommand');
  document.body.replaceChildren();
});

describe('extension field replacement', () => {
  it('reads the text and caret in plain Lexical paragraphs', () => {
    const root = mount<HTMLElement>(`<div contenteditable tabindex="0" role="textbox" data-lexical-editor="true"><p dir="auto" class="paragraph"><span data-lexical-text="true">salam</span></p><p><span data-lexical-text="true">khubi</span></p></div>`);
    const text = root.querySelector('span')!.firstChild!;
    document.getSelection()!.setBaseAndExtent(text, 1, text, 4);

    const field = readField(document)!;
    expect(field.text).toBe('salam\nkhubi');
    expect(fieldRequest(field)).toEqual({ text: 'ala', caret: 0 });
  });

  it('places the caret in an empty Lexical composer', () => {
    const root = mount<HTMLElement>(`<div contenteditable tabindex="0" role="textbox" data-lexical-editor="true"><p><br data-lexical-managed-linebreak="true"></p></div>`);
    const paragraph = root.firstChild!;
    document.getSelection()!.setBaseAndExtent(paragraph, 0, paragraph, 0);

    expect(fieldRequest(readField(document)!)).toEqual({ text: '', caret: 0 });
  });

  it('lets Lexical apply a text replacement through its editor event', async () => {
    const root = mount<HTMLElement>(`<div contenteditable tabindex="0" data-lexical-editor="true"><p><span data-lexical-text="true">salam</span></p></div>`);
    const text = root.querySelector('span')!.firstChild!;
    document.getSelection()!.setBaseAndExtent(text, 0, text, 0);
    const original = readField(document)!;
    document.execCommand = vi.fn();
    const edit = vi.fn((event: Event) => {
      const input = event as InputEvent;
      expect(input.inputType).toBe('insertReplacementText');
      expect(document.getSelection()!.toString()).toBe('salam');
      queueMicrotask(() => { text.nodeValue = input.data; });
      input.preventDefault();
    });
    root.addEventListener('beforeinput', edit);

    expect(await applyConversion(document, original, { text: 'سلام', caret: 4 })).toBe(true);
    expect(readField(document)?.text).toBe('سلام');
    expect(document.getSelection()!.anchorOffset).toBe(4);
    expect(edit).toHaveBeenCalledOnce();
    expect(document.execCommand).not.toHaveBeenCalled();
  });

  it('restores the original caret when the Lexical editor declines the change', async () => {
    const root = mount<HTMLElement>(`<div contenteditable tabindex="0" data-lexical-editor="true"><p><span data-lexical-text="true">salam</span></p></div>`);
    const text = root.querySelector('span')!.firstChild!;
    document.getSelection()!.setBaseAndExtent(text, 2, text, 2);
    const original = readField(document)!;
    document.execCommand = vi.fn();

    expect(await applyConversion(document, original, { text: 'سلام', caret: 2 })).toBe(false);
    expect(readField(document)).toMatchObject({ text: 'salam', start: 2, end: 2 });
    expect(document.execCommand).not.toHaveBeenCalled();
  });

  it('sets the multiline Lexical payload in the Firefox page view', async () => {
    const root = mount<HTMLElement>(`<div contenteditable tabindex="0" data-lexical-editor="true"><p>salam</p><p>khubi</p></div>`);
    const first = root.firstChild!.firstChild!;
    document.getSelection()!.setBaseAndExtent(first, 0, first, 0);
    const original = readField(document)!;
    const setPageData = vi.fn();
    vi.stubGlobal('DataTransfer', class {
      readonly wrappedJSObject = { setData: setPageData };
    });
    root.addEventListener('beforeinput', () => {
      root.children[0].textContent = 'سلام';
      root.children[1].textContent = 'خوبی';
    });

    expect(await applyConversion(document, original, { text: 'سلام\nخوبی', caret: 0 })).toBe(true);
    expect(setPageData).toHaveBeenCalledExactlyOnceWith('text/plain', 'سلام\nخوبی');
  });

  it.each([
    '<strong><span data-lexical-text="true">salam</span></strong>',
    '<a href="/page"><span data-lexical-text="true">salam</span></a>',
    '<span data-lexical-decorator="true" contenteditable="false">salam</span>',
  ])('skips structured Lexical content (%s)', (markup) => {
    const root = mount<HTMLElement>(`<div contenteditable tabindex="0" data-lexical-editor="true"><p>${markup}</p></div>`);
    document.getSelection()!.setBaseAndExtent(root.firstChild!, 0, root.firstChild!, 0);

    expect(readField(document)).toBeUndefined();
  });

  it.each(['text', 'search', 'url', 'tel'])('preserves a backward selection in a %s input', async (type) => {
    const field = mount<HTMLInputElement>(`<input type="${type}" value="left salam right">`);
    field.setSelectionRange(5, 10, 'backward');
    const original = readField(document)!;
    expect(fieldRequest(original)).toEqual({ text: 'salam', caret: 0 });

    document.execCommand = vi.fn((_operation, _showUI, value) => {
      field.setRangeText(value!, field.selectionStart!, field.selectionEnd!, 'end');
      return true;
    });
    expect(await applyConversion(document, original, { text: 'سلام', caret: 0 })).toBe(true);
    expect(field.value).toBe('left سلام right');
    expect([field.selectionStart, field.selectionEnd, field.selectionDirection]).toEqual([5, 9, 'backward']);
    expect(document.execCommand).toHaveBeenCalledOnce();
  });

  it('leaves the text and caret alone if the native editor rejects the operation', async () => {
    const field = mount<HTMLTextAreaElement>('<textarea>salam</textarea>');
    field.setSelectionRange(2, 2);
    const original = readField(document)!;
    document.execCommand = vi.fn(() => false);
    expect(await applyConversion(document, original, { text: 'سلام', caret: 2 })).toBe(false);
    expect([field.value, field.selectionStart, field.selectionEnd]).toEqual(['salam', 2, 2]);
  });

  it('skips a stale result after either cursor movement or new input', async () => {
    const field = mount<HTMLInputElement>('<input value="salam">');
    const original = readField(document)!;
    document.execCommand = vi.fn();
    field.setSelectionRange(2, 2);
    expect(await applyConversion(document, original, { text: 'سلام', caret: 0 })).toBe(false);
    field.setSelectionRange(0, 0);
    field.value = 'salam!';
    expect(await applyConversion(document, original, { text: 'سلام', caret: 0 })).toBe(false);
    expect(document.execCommand).not.toHaveBeenCalled();
  });

  it('skips a result that exceeds the field limit', async () => {
    const field = mount<HTMLInputElement>('<input value="taxi" maxlength="4">');
    field.setSelectionRange(0, 4);
    const original = readField(document)!;
    document.execCommand = vi.fn();
    expect(await applyConversion(document, original, { text: 'تاکسی', caret: 0 })).toBe(false);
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

  it('reads ProseMirror paragraphs such as the Telegram Web composer', () => {
    const root = mount<HTMLElement>(`<div contenteditable="true" role="textbox" dir="auto" class="form-control allow-selection ProseMirror ProseMirror-focused"><p>salam</p><p dir="auto">khubi<img class="ProseMirror-separator" mark-placeholder="true" alt=""><br class="ProseMirror-trailingBreak"></p><p><br class="ProseMirror-trailingBreak"></p></div>`);
    const text = root.children[1].firstChild!;
    document.getSelection()!.setBaseAndExtent(text, 5, text, 5);

    const field = readField(document)!;
    expect(field.text).toBe('salam\nkhubi\n');
    expect(fieldRequest(field)).toEqual({ text: 'salam\nkhubi\n', caret: 11 });
  });

  it('places the caret inside an empty ProseMirror line, not before it', () => {
    const root = mount<HTMLElement>('<div contenteditable="true" class="ProseMirror"><p><br class="ProseMirror-trailingBreak"></p></div>');
    document.getSelection()!.setBaseAndExtent(root, 0, root, 0);
    readField(document)!.select(0, 0, 'none');
    expect(document.getSelection()!.anchorNode).toBe(root.firstChild);
  });

  it('skips formatted ProseMirror text', () => {
    const root = mount<HTMLElement>('<div contenteditable="true" class="ProseMirror"><p><strong>salam</strong></p></div>');
    document.getSelection()!.selectAllChildren(root);
    expect(readField(document)).toBeUndefined();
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
