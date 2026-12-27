import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import type { Overrides, Segment } from '../engine';

const COPIED = [
  'direction', 'fontFamily', 'fontSize', 'fontStyle', 'fontWeight', 'letterSpacing', 'lineHeight', 'paddingTop',
  'paddingRight', 'paddingBottom', 'paddingLeft', 'tabSize', 'textAlign', 'unicodeBidi', 'wordSpacing',
] as const;

/** Output offset right behind the text converted from the source before the caret. */
export function outputOffset(segs: Segment[], ov: Overrides, sourcePos: number): number {
  let src = 0;
  let out = 0;
  for (let i = 0; i < segs.length && src < sourcePos; i++) {
    src += segs[i].src.length;
    out += (ov[i] ?? segs[i].auto).length;
  }
  return out;
}

/** The scroll position that shows a line with some space around it, moving as little as possible. */
export function scrollToShow(line: { top: number; bottom: number }, scrollTop: number, height: number): number {
  const size = line.bottom - line.top;
  // Leave room for one more line, or center the line in a very low field.
  const space = Math.max(0, Math.min(size, (height - size) / 2));
  if (line.bottom + space > scrollTop + height) return line.bottom + space - height;
  return Math.max(0, Math.min(scrollTop, line.top - space));
}

/** Position of the line at a text offset. A textarea does not expose it, so lay out a hidden copy. */
function lineAt(el: HTMLTextAreaElement, offset: number): { top: number; bottom: number } {
  const copy = document.createElement('div');
  const style = getComputedStyle(el);
  for (const name of COPIED) copy.style[name] = style[name];
  Object.assign(copy.style, {
    position: 'fixed', top: '0', left: '0', visibility: 'hidden', boxSizing: 'border-box', width: `${el.clientWidth}px`,
    whiteSpace: 'pre-wrap', overflowWrap: 'break-word',
  });
  // The zero-width space gives an empty last line its height.
  const text = document.createTextNode(`${el.value}\u200B`);
  copy.append(text);
  document.body.append(copy);
  const range = document.createRange();
  const start = offset > 0 && el.value[offset - 1] !== '\n' ? offset - 1 : offset;
  range.setStart(text, start);
  range.setEnd(text, start + 1);
  const rect = range.getBoundingClientRect();
  const top = copy.getBoundingClientRect().top;
  // The rectangle covers the letters only. Extend it to the full line.
  const extra = Math.max(0, ((parseFloat(style.lineHeight) || rect.height) - rect.height) / 2);
  copy.remove();
  return { top: rect.top - top - extra, bottom: rect.bottom - top + extra };
}

/**
 * Keep the current place of the output in view while typing, above the suggestions.
 * @param offset Place that belongs to the caret of the input, or null while the output has its own caret.
 */
export function useFollowCaret(ref: RefObject<HTMLTextAreaElement | null>, offset: number | null, text: string): void {
  const latest = useRef(offset);
  latest.current = offset;
  const height = useRef(0);

  const show = (el: HTMLTextAreaElement, onlyIfSeenIn?: number) => {
    if (el.scrollHeight <= el.clientHeight) return;
    // Do not scroll away from a selection.
    if (latest.current === null && el.selectionStart !== el.selectionEnd) return;
    const line = lineAt(el, Math.min(latest.current ?? el.selectionStart, el.value.length));
    if (onlyIfSeenIn !== undefined && (line.bottom <= el.scrollTop || line.top >= el.scrollTop + onlyIfSeenIn)) return;
    const next = scrollToShow(line, el.scrollTop, el.clientHeight);
    if (Math.abs(next - el.scrollTop) >= 1) el.scrollTop = next;
  };

  useLayoutEffect(() => {
    if (!ref.current) return;
    show(ref.current);
    height.current = ref.current.clientHeight;
  }, [offset, text]);

  // Suggestions, notices and the keyboard take their space from the output. Leave a place
  // alone that the user scrolled away from.
  const el = ref.current;
  useEffect(() => {
    const field = ref.current;
    if (!field || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const before = height.current;
      height.current = field.clientHeight;
      if (field.clientHeight < before) show(field, before);
    });
    observer.observe(field);
    return () => observer.disconnect();
  }, [el]);
}
