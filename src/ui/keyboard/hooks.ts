import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

/** Kurzes Aufleuchten einer Taste (Klick oder physischer Tastendruck). */
export function useKeyFlash(ms = 140) {
  const [flash, setFlash] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const pulse = useCallback(
    (id: string) => {
      setFlash(id);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setFlash(null), ms);
    },
    [ms],
  );
  return { flash, pulse };
}

type TextField = HTMLInputElement | HTMLTextAreaElement;

/**
 * Einfügen/Löschen an der Schreibmarke eines kontrollierten Text-Felds.
 * `onChange(next, caret)` übernimmt den neuen Wert; die Schreibmarke wird nach
 * dem Rendern wiederhergestellt. `transform` passt eingefügte Zeichen an
 * (z. B. ZWNJ als sichtbares „·“).
 */
export function useTextInsertion(
  ref: RefObject<TextField | null>,
  value: string,
  onChange: (next: string, caret: number) => void,
  transform: (ch: string) => string = (ch) => ch,
) {
  const caret = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (el && caret.current !== null) {
      el.setSelectionRange(caret.current, caret.current);
      caret.current = null;
    }
  });

  const edit = useCallback(
    (fn: (v: string, start: number, end: number) => [string, number]) => {
      const el = ref.current;
      const start = el?.selectionStart ?? value.length;
      const end = el?.selectionEnd ?? value.length;
      const [next, pos] = fn(value, start, end);
      caret.current = pos;
      onChange(next, pos);
      el?.focus({ preventScroll: true });
    },
    [ref, value, onChange],
  );

  const insert = useCallback(
    (raw: string) => {
      const ch = transform(raw);
      edit((v, s, e) => [v.slice(0, s) + ch + v.slice(e), s + ch.length]);
    },
    [edit, transform],
  );

  const backspace = useCallback(
    () =>
      edit((v, s, e) => {
        if (s !== e) return [v.slice(0, s) + v.slice(e), s];
        if (s === 0) return [v, 0];
        const cut = Array.from(v.slice(0, s)).slice(0, -1).join(''); // ganzer Codepoint
        return [cut + v.slice(s), cut.length];
      }),
    [edit],
  );

  /** Schreibmarke nach dem nächsten Rendern setzen (z. B. nach Neuvorbelegung). */
  const placeCaret = useCallback((pos: number) => {
    caret.current = pos;
  }, []);

  return { insert, backspace, placeCaret };
}
