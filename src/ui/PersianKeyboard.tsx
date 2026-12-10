import { useEffect, useRef, useState } from 'react';
import { ZWNJ } from '../engine';
import { ltr, stemExamples } from './CandidateBar';
import type { Dict } from './i18n';

/**
 * Virtuelle persische Tastatur (Layout ISIRI 9147 / „Persisch Standard“).
 * Der Nutzer setzt das aktive Wort Buchstabe für Buchstabe selbst zusammen –
 * für Wörter, die in der Vorschlagsliste fehlen (z. B. tarahi → طراحی).
 * Physische Tasten werden über `KeyboardEvent.code` auf dasselbe Layout abgebildet,
 * man kann also auch mit einer deutschen/englischen Tastatur persisch tippen.
 */

interface KeyDef {
  /** eingefügtes Zeichen */
  ch: string;
  /** Beschriftung (Standard: ch) */
  label?: string;
  /** kleiner Lauthinweis in Pinglish */
  hint?: string;
  /** physische Taste (KeyboardEvent.code) */
  code?: string;
}

const k = (ch: string, hint?: string, code?: string): KeyDef => ({ ch, hint, code });
const mark = (ch: string, hint?: string): KeyDef => ({ ch, label: '◌' + ch, hint });

const BASE: KeyDef[][] = [
  [
    k('ض', 'z', 'KeyQ'), k('ص', 's', 'KeyW'), k('ث', 's', 'KeyE'), k('ق', 'gh', 'KeyR'),
    k('ف', 'f', 'KeyT'), k('غ', 'gh', 'KeyY'), k('ع', "'", 'KeyU'), k('ه', 'h', 'KeyI'),
    k('خ', 'kh', 'KeyO'), k('ح', 'h', 'KeyP'), k('ج', 'j', 'BracketLeft'), k('چ', 'ch', 'BracketRight'),
  ],
  [
    k('ش', 'sh', 'KeyA'), k('س', 's', 'KeyS'), k('ی', 'i', 'KeyD'), k('ب', 'b', 'KeyF'),
    k('ل', 'l', 'KeyG'), k('ا', 'a', 'KeyH'), k('ت', 't', 'KeyJ'), k('ن', 'n', 'KeyK'),
    k('م', 'm', 'KeyL'), k('ک', 'k', 'Semicolon'), k('گ', 'g', 'Quote'),
  ],
  [
    k('ظ', 'z', 'KeyZ'), k('ط', 't', 'KeyX'), k('ز', 'z', 'KeyC'), k('ر', 'r', 'KeyV'),
    k('ذ', 'z', 'KeyB'), k('د', 'd', 'KeyN'), k('پ', 'p', 'KeyM'), k('و', 'v/u', 'Comma'),
    k('ژ', 'zh', 'Period'),
  ],
];

const SHIFT: KeyDef[][] = [
  [
    k('۱', '1', 'Digit1'), k('۲', '2', 'Digit2'), k('۳', '3', 'Digit3'), k('۴', '4', 'Digit4'),
    k('۵', '5', 'Digit5'), k('۶', '6', 'Digit6'), k('۷', '7', 'Digit7'), k('۸', '8', 'Digit8'),
    k('۹', '9', 'Digit9'), k('۰', '0', 'Digit0'), k('ـ', '—'), mark('ٔ', 'hamze'),
  ],
  [
    mark('َ', 'a'), mark('ُ', 'o'), mark('ِ', 'e'), mark('ّ', 'tashdid'), mark('ْ', 'sokun'),
    mark('ً', 'an'), mark('ٌ', 'on'), mark('ٍ', 'en'), mark('ٰ'), k('«'), k('»'),
  ],
  [k('أ'), k('إ'), k('ؤ'), k('ئ'), k('ة'), k('ٱ'), k('،'), k('؛'), k('؟')],
];

/** Zusatzbelegung mit Shift (wie Windows „Persisch Standard“) */
const SHIFT_CODES: Record<string, string> = { KeyH: 'آ', KeyC: 'ژ', KeyM: 'ء', KeyV: 'ئ' };

const CODE_MAP = new Map<string, string>();
for (const row of BASE) for (const key of row) if (key.code) CODE_MAP.set(key.code, key.ch);
for (const row of SHIFT) for (const key of row) if (key.code) CODE_MAP.set(key.code, key.ch);

const ZWNJ_VISIBLE = '·';

interface Props {
  t: Dict;
  /** Pinglish-Quelle des aktiven Worts (nur Anzeige) */
  src: string | null;
  /** Wert, mit dem das Eingabefeld vorbelegt wird */
  initial: string;
  /** wechselt, sobald ein anderes Wort aktiv wird → Feld neu vorbelegen */
  resetKey: string;
  /** Stamm-Option anbieten (einzelnes Wort) und ihr Anfangszustand */
  stemAvailable: boolean;
  stemInitial: boolean;
  onApply: (value: string, stem: boolean) => void;
  onClose: () => void;
}

export function PersianKeyboard({ t, src, initial, resetKey, stemAvailable, stemInitial, onApply, onClose }: Props) {
  const show = (v: string) => v.replaceAll(ZWNJ, ZWNJ_VISIBLE);
  const [value, setValue] = useState(() => show(initial));
  const [shift, setShift] = useState(false);
  const [stem, setStem] = useState(stemInitial);
  const [flash, setFlash] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const flashTimer = useRef<number | undefined>(undefined);

  // anderes Wort aktiv → neu vorbelegen
  const lastKey = useRef(resetKey);
  useEffect(() => {
    if (lastKey.current === resetKey) return;
    lastKey.current = resetKey;
    const v = show(initial);
    setValue(v);
    setStem(stemInitial);
    caret.current = v.length;
  }, [resetKey, initial, stemInitial]);

  useEffect(() => {
    const el = inputRef.current;
    if (el && caret.current !== null) {
      el.setSelectionRange(caret.current, caret.current);
      caret.current = null;
    }
  });

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
    inputRef.current?.select();
    return () => window.clearTimeout(flashTimer.current);
  }, []);

  const pulse = (id: string) => {
    setFlash(id);
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(null), 140);
  };

  const edit = (fn: (v: string, s: number, e: number) => [string, number]) => {
    const el = inputRef.current;
    const s = el?.selectionStart ?? value.length;
    const e = el?.selectionEnd ?? value.length;
    const [next, pos] = fn(value, s, e);
    setValue(next);
    caret.current = pos;
    el?.focus({ preventScroll: true });
  };

  const insert = (ch: string) => edit((v, s, e) => [v.slice(0, s) + ch + v.slice(e), s + ch.length]);

  const backspace = () =>
    edit((v, s, e) => {
      if (s !== e) return [v.slice(0, s) + v.slice(e), s];
      if (s === 0) return [v, 0];
      const cut = Array.from(v.slice(0, s)).slice(0, -1).join('');
      return [cut + v.slice(s), cut.length];
    });

  const apply = () => {
    const out = value.replaceAll(ZWNJ_VISIBLE, ZWNJ).trim();
    if (out) onApply(out, stemAvailable && stem);
  };

  const press = (key: KeyDef, id: string) => {
    insert(key.ch);
    pulse(id);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.ctrlKey) {
      e.preventDefault();
      pulse('apply');
      apply();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === 'Space') {
      e.preventDefault();
      insert(e.shiftKey ? ZWNJ_VISIBLE : ' ');
      pulse(e.shiftKey ? 'zwnj' : 'space');
      return;
    }
    if (e.key === 'Backspace') {
      pulse('bksp');
      return; // Standardverhalten des Feldes
    }
    // Ist bereits ein persisches Layout aktiv, kommt das Zeichen direkt an.
    if (/[؀-ۿ]/.test(e.key)) {
      const id = [...BASE, ...SHIFT].flat().find((d) => d.ch === e.key)?.ch;
      if (id) pulse(id);
      return;
    }
    const ch = (e.shiftKey && SHIFT_CODES[e.code]) || CODE_MAP.get(e.code);
    if (ch) {
      e.preventDefault();
      insert(ch);
      pulse(ch);
    }
  };

  const rows = shift ? SHIFT : BASE;
  const keep = (e: React.MouseEvent | React.PointerEvent) => e.preventDefault(); // Fokus im Feld behalten
  const cls = (id: string, extra = '') => `key${extra}${flash === id ? ' key--down' : ''}`;

  const keyBtn = (d: KeyDef) => (
    <button
      key={d.ch}
      type="button"
      className={cls(d.ch, d.label ? ' key--mark' : '')}
      onMouseDown={keep}
      onClick={() => press(d, d.ch)}
      aria-label={d.ch}
    >
      {d.hint && <span className="key__hint" dir="ltr">{d.hint}</span>}
      <span className="key__cap">{d.label ?? d.ch}</span>
    </button>
  );

  return (
    <div className="kb" role="group" aria-label={t.kb.title}>
      <div className="kb__bar">
        {src && (
          <span className="kb__src" dir="ltr" title={t.sourceTitle}>
            {src}
          </span>
        )}
        <span className="kb__arrow" aria-hidden="true">→</span>
        <input
          ref={inputRef}
          className="kb__field"
          dir="rtl"
          lang="fa"
          inputMode="none"
          spellCheck={false}
          autoComplete="off"
          value={value}
          placeholder={t.kb.placeholder}
          aria-label={t.kb.placeholder}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <button
          type="button"
          className={`btn btn--primary kb__apply${flash === 'apply' ? ' is-pulse' : ''}`}
          onMouseDown={keep}
          onClick={apply}
          disabled={!value.trim()}
          title={`${t.kb.apply} (Enter)`}
        >
          ✓ {t.kb.apply}
        </button>
        <button type="button" className="kb__close" onMouseDown={keep} onClick={onClose} title={`${t.kb.close} (Esc)`} aria-label={t.kb.close}>
          ×
        </button>
      </div>

      <div className="kb__deck" dir="ltr">
        <div className="kb__row">
          {rows[0].map(keyBtn)}
          <button type="button" className={cls('bksp', ' key--fn key--bksp')} onMouseDown={keep} onClick={() => { backspace(); pulse('bksp'); }} title="Backspace" aria-label="Backspace">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1Z" />
              <path d="m12.5 9.5 5 5m0-5-5 5" />
            </svg>
          </button>
        </div>
        <div className="kb__row kb__row--2">
          {rows[1].map(keyBtn)}
          <button type="button" className={cls('apply', ' key--fn key--enter')} onMouseDown={keep} onClick={() => { pulse('apply'); apply(); }} disabled={!value.trim()} title={`${t.kb.apply} (Enter)`}>
            <span className="key__cap">↵</span>
          </button>
        </div>
        <div className="kb__row kb__row--3">
          <button
            type="button"
            className={`key key--fn key--shift${shift ? ' is-on' : ''}`}
            onMouseDown={keep}
            onClick={() => setShift((s) => !s)}
            aria-pressed={shift}
            title={t.kb.shift}
          >
            <span className="key__cap">{shift ? 'ابپ' : '۱۲۳ ◌َ'}</span>
          </button>
          {rows[2].map(keyBtn)}
        </div>
        <div className="kb__row kb__row--4">
          {keyBtn({ ch: 'آ', hint: 'aa' })}
          {keyBtn({ ch: 'ء', hint: "'" })}
          <button type="button" className={cls('space', ' key--space')} onMouseDown={keep} onClick={() => { insert(' '); pulse('space'); }} title="Space">
            <span className="key__cap key__cap--small">{t.kb.space}</span>
          </button>
          <button type="button" className={cls('zwnj', ' key--fn key--zwnj')} onMouseDown={keep} onClick={() => { insert(ZWNJ_VISIBLE); pulse('zwnj'); }} title={`${t.kb.zwnj} (Shift+Space)`}>
            <span className="key__cap key__cap--small">نیم‌فاصله</span>
          </button>
          {keyBtn({ ch: 'ئ', hint: "'" })}
          {keyBtn({ ch: 'ؤ', hint: "'" })}
        </div>
      </div>
      {stemAvailable && src && (
        <label className="kb__stem">
          <input type="checkbox" checked={stem} onChange={(e) => setStem(e.target.checked)} onMouseUp={() => inputRef.current?.focus({ preventScroll: true })} />
          <span>{t.kb.stem(ltr(src), stemExamples(src))}</span>
        </label>
      )}
      <p className="kb__tip">{t.kb.tip}</p>
    </div>
  );
}
