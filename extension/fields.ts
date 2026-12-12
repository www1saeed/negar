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

/** Map plain text and browser-generated line breaks to selection boundary points. */
function editableText(root: HTMLElement): EditableText | undefined {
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
    point(parent, 0);
    let previousBlock = false;
    for (const [index, child] of Array.from(parent.childNodes).entries()) {
      const block = child.nodeName === 'DIV' && parent === root;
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
      } else if (child.nodeType === 1 && (child as HTMLElement).attributes.length === 0) {
        if (block) {
          if (!read(child as HTMLElement)) return false;
        } else if (child.nodeName === 'BR') {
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
const UNSUPPORTED_EDITOR = '[data-lexical-editor], [data-slate-editor], .ProseMirror, .DraftEditor-root';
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

export function applyConversion(doc: Document, original: Field, result: Conversion): boolean {
  const whole = original.start === original.end;
  const start = whole ? 0 : original.start;
  const end = whole ? original.text.length : original.end;
  return replaceFieldRange(doc, original, start, end, result.text, {
    start: whole ? result.caret : start,
    end: whole ? result.caret : start + result.text.length,
    direction: original.direction,
  });
}

export function replaceFieldRange(
  doc: Document,
  original: Field,
  start: number,
  end: number,
  text: string,
  selection: Pick<Field, 'start' | 'end' | 'direction'>,
): boolean {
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
    inserted = text ? doc.execCommand('insertText', false, text) : doc.execCommand('delete');
  } finally {
    if (!inserted && readField(doc)?.text === field.text) {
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
