import type { Conversion } from './convert';

type Direction = 'forward' | 'backward' | 'none';
type Point = { node: Node; offset: number };

export interface Field {
  element: HTMLElement;
  text: string;
  start: number;
  end: number;
  direction: Direction;
  select(start: number, end: number, direction: Direction): void;
}

interface EditableText {
  text: string;
  points: Point[];
  offsets: Map<Node, number[]>;
}

const LEXICAL_EDITOR = '[data-lexical-editor="true"]';
// ProseMirror and Tiptap, for example the Telegram Web composer.
const PROSEMIRROR_EDITOR = '.ProseMirror';

function hasOnlyAttributes(element: HTMLElement, allowed: readonly string[]): boolean {
  return element.getAttributeNames().every((name) => allowed.includes(name));
}

/** Map plain text and browser-generated line breaks to selection boundary points. */
function editableText(root: HTMLElement): EditableText | undefined {
  const lexical = root.matches(LEXICAL_EDITOR);
  const proseMirror = root.matches(PROSEMIRROR_EDITOR);
  const points: Point[] = [];
  const offsets = new Map<Node, number[]>();
  const parts: string[] = [];
  let length = 0;
  const point = (node: Node, offset: number, prefer = false) => {
    offsets.get(node)![offset] = length;
    if (prefer || !points[length]) points[length] = { node, offset };
  };
  const append = (text: string) => {
    parts.push(text);
    length += text.length;
  };

  function read(parent: HTMLElement): boolean {
    offsets.set(parent, []);
    // Inside a line, prefer the line's own start over the boundary before it.
    point(parent, 0, parent !== root);
    let previousBlock = false;
    for (const [index, child] of Array.from(parent.childNodes).entries()) {
      const element = child.nodeType === 1 ? child as HTMLElement : null;
      const bare = element?.attributes.length === 0;
      const lexicalBlock = lexical && element && element.matches('p, div') &&
        hasOnlyAttributes(element, ['class', 'dir', 'style']);
      const proseMirrorBlock = proseMirror && element?.tagName === 'P' &&
        hasOnlyAttributes(element, ['class', 'dir', 'style']);
      const block = parent === root && ((bare && child.nodeName === 'DIV') || !!lexicalBlock || !!proseMirrorBlock);
      if (index && (block || previousBlock)) append('\n');
      point(parent, index);
      if (child.nodeType === 3) {
        offsets.set(child, []);
        const text = child.nodeValue!;
        point(child, 0, true);
        for (let i = 0; i < text.length; i++) {
          append(text[i]);
          point(child, i + 1, true);
        }
      } else if (element) {
        const lexicalText = lexical && element.matches('span[data-lexical-text="true"]') &&
          hasOnlyAttributes(element, ['class', 'dir', 'data-lexical-text']) &&
          Array.from(element.childNodes).every((node) => node.nodeType === 3);
        const lexicalBreak = lexical && element.matches('br[data-lexical-managed-linebreak="true"]') &&
          hasOnlyAttributes(element, ['data-lexical-managed-linebreak']);
        // ProseMirror keeps an empty or trailing line open with a marked BR, and sometimes a separator image.
        const proseMirrorBreak = proseMirror && element.matches('br.ProseMirror-trailingBreak') &&
          hasOnlyAttributes(element, ['class']);
        const proseMirrorSeparator = proseMirror && element.matches('img.ProseMirror-separator') &&
          hasOnlyAttributes(element, ['class', 'mark-placeholder', 'alt']);
        if (block || lexicalText) {
          if (!read(element)) return false;
        } else if (proseMirrorSeparator) {
          // Zero width: no text.
        } else if (element.tagName === 'BR' && (bare || lexicalBreak || proseMirrorBreak)) {
          // A trailing BR is the browser's placeholder for the current empty line.
          if (child.nextSibling) append('\n');
        } else return false;
      } else return false;
      point(parent, index + 1);
      previousBlock = block;
    }
    return true;
  }

  if (read(root)) return { text: parts.join(''), points, offsets };
}

const PRIVATE_AUTOCOMPLETE = /(?:^|\s)(?:current-password|new-password|one-time-code|webauthn|cc-[\w-]+)(?=\s|$)/i;
const UNSUPPORTED_EDITOR = '[data-slate-editor], .DraftEditor-root';
const SELECTABLE_INPUT_TYPES = new Set(['text', 'search', 'url', 'tel']);

function textControl(element: HTMLInputElement | HTMLTextAreaElement): Field | undefined {
  const { selectionStart, selectionEnd, selectionDirection } = element;
  if (element.matches(':disabled, [readonly]') || PRIVATE_AUTOCOMPLETE.test(element.autocomplete) ||
      selectionStart === null || selectionEnd === null) return;
  return {
    element,
    text: element.value,
    start: selectionStart,
    end: selectionEnd,
    direction: selectionDirection ?? 'none',
    select: (start, end, direction) => element.setSelectionRange(start, end, direction),
  };
}

export function readField(doc: Document): Field | undefined {
  const active = doc.activeElement as HTMLElement | null;
  if (!active || active.closest('[aria-disabled="true"], [aria-readonly="true"], [inert]')) return;
  if (active.tagName === 'TEXTAREA' ||
      (active.tagName === 'INPUT' && SELECTABLE_INPUT_TYPES.has((active as HTMLInputElement).type))) {
    return textControl(active as HTMLInputElement | HTMLTextAreaElement);
  }
  if (!active.matches('[contenteditable=""], [contenteditable="true" i], [contenteditable="plaintext-only" i]') ||
      active.closest(UNSUPPORTED_EDITOR)) return;
  const model = editableText(active);
  const selection = doc.getSelection();
  if (!model || !selection?.anchorNode || !selection.focusNode || selection.rangeCount !== 1) return;
  const anchor = model.offsets.get(selection.anchorNode)?.[selection.anchorOffset];
  const focus = model.offsets.get(selection.focusNode)?.[selection.focusOffset];
  if (anchor === undefined || focus === undefined) return;
  return {
    element: active,
    text: model.text,
    start: Math.min(anchor, focus),
    end: Math.max(anchor, focus),
    direction: anchor > focus ? 'backward' : 'forward',
    select(start, end, direction) {
      const a = model.points[direction === 'backward' ? end : start];
      const b = model.points[direction === 'backward' ? start : end];
      if (a && b) selection.setBaseAndExtent(a.node, a.offset, b.node, b.offset);
    },
  };
}

export function fieldRequest(field: Field) {
  return field.start === field.end
    ? { text: field.text, caret: field.start }
    : { text: field.text.slice(field.start, field.end), caret: 0 };
}

/** Replace each line of a multiline range in place, last line first, keeping the line breaks. */
function replaceLines(doc: Document, field: Field, start: number, end: number, text: string): boolean {
  const before = field.text.slice(start, end).split('\n');
  const after = text.replace(/\r\n?/g, '\n').split('\n');
  if (before.length !== after.length) return false;
  const starts = before.map((_, i) => start + before.slice(0, i).reduce((n, line) => n + line.length + 1, 0));
  for (let i = before.length - 1; i >= 0; i--) {
    if (before[i] === after[i]) continue;
    const current = readField(doc);
    if (current?.element !== field.element) return false;
    current.select(starts[i], starts[i] + before[i].length, 'forward');
    const done = after[i] ? doc.execCommand('insertText', false, after[i]) : doc.execCommand('delete');
    if (!done) return false;
  }
  const updated = readField(doc);
  return updated?.element === field.element &&
    updated.text === field.text.slice(0, start) + after.join('\n') + field.text.slice(end);
}

export function applyConversion(doc: Document, original: Field, result: Conversion): Promise<boolean> {
  const whole = original.start === original.end;
  const start = whole ? 0 : original.start;
  const end = whole ? original.text.length : original.end;
  return replaceFieldRange(doc, original, start, end, result.text, {
    start: whole ? result.caret : start,
    end: whole ? result.caret : start + result.text.length,
    direction: original.direction,
  });
}

export async function replaceFieldRange(
  doc: Document,
  original: Field,
  start: number,
  end: number,
  text: string,
  selection: Pick<Field, 'start' | 'end' | 'direction'>,
): Promise<boolean> {
  const field = readField(doc);
  if (!doc.hasFocus() || !field || !field.element.isConnected || field.element !== original.element ||
      field.text !== original.text || field.start !== original.start || field.end !== original.end ||
      field.direction !== original.direction) return false;

  if (start < 0 || end < start || end > field.text.length || text === field.text.slice(start, end)) return false;
  const nextText = field.text.slice(0, start) + text + field.text.slice(end);
  if (field.element.tagName === 'INPUT' && /[\r\n]/.test(text)) return false;
  if (field.element.matches('input[maxlength], textarea[maxlength]')) {
    const { maxLength } = field.element as HTMLInputElement | HTMLTextAreaElement;
    if (maxLength >= 0 && nextText.length > maxLength) return false;
  }

  field.select(start, end, 'forward');
  let inserted = false;
  try {
    if (field.element.matches(LEXICAL_EDITOR)) {
      // Lexical owns the draft and its history. Ask its editor to apply the edit before it reaches the DOM.
      const dataTransfer = /[\r\n]/.test(text) ? new DataTransfer() : null;
      // Firefox associates the payload with the calling context. Use the page view
      // of this new DataTransfer so the editor can read it (Mozilla bug 1654724).
      const pageDataTransfer = (dataTransfer as (DataTransfer & { wrappedJSObject?: DataTransfer }) | null)
        ?.wrappedJSObject ?? dataTransfer;
      pageDataTransfer?.setData('text/plain', text);
      field.element.dispatchEvent(new InputEvent('beforeinput', {
        inputType: text ? 'insertReplacementText' : 'deleteContentBackward',
        data: text || null,
        dataTransfer,
        bubbles: true,
        cancelable: true,
        composed: true,
      }));
      // The editor reconciles its draft on the next microtask.
      await Promise.resolve();
      const updated = readField(doc);
      inserted = updated?.element === field.element && updated.text === nextText;
    } else if (field.element.matches(PROSEMIRROR_EDITOR) && /[\r\n]/.test(text)) {
      // Typed or pasted line breaks would depend on the editor's schema and paste handling.
      // Replace line by line from the end instead, so paragraphs stay as they are.
      inserted = replaceLines(doc, field, start, end, text);
    } else {
      inserted = text ? doc.execCommand('insertText', false, text) : doc.execCommand('delete');
    }
  } finally {
    const updated = readField(doc);
    if (!inserted && updated?.element === field.element && updated.text === field.text) {
      field.select(field.start, field.end, field.direction);
    }
  }
  if (inserted) {
    const updated = readField(doc);
    if (updated?.element === field.element && updated.text === nextText) {
      updated.select(selection.start, selection.end, selection.direction);
    }
  }
  return inserted;
}
