import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { BASE_LAYER, EXTRA_LEFT, EXTRA_RIGHT, SHIFT_LAYER, ZWNJ, type KeyDef } from './layout';
import './keyboard.css';

export interface VirtualKeyboardLabels {
  space: string;
  zwnj: string;
  shift: string;
  backspace: string;
}

export interface VirtualKeyboardProps {
  /** Zeichen einfügen (Buchstaben, Leerzeichen, ZWNJ) */
  onInput: (ch: string) => void;
  onBackspace: () => void;
  onEnter: () => void;
  /** Gestaltung der Enter-Taste: Bestätigen (Akzentfarbe) oder Zeilenumbruch */
  enter?: { variant: 'apply' | 'newline'; title: string; disabled?: boolean };
  labels: VirtualKeyboardLabels;
  /** gerade aufleuchtende Taste (Zeichen oder 'space' | 'zwnj' | 'bksp' | 'enter') */
  flash?: string | null;
  /** wird bei jedem Klick aufgerufen – z. B. useKeyFlash().pulse */
  onPulse?: (id: string) => void;
  className?: string;
  ariaLabel?: string;
}

/** Klick auf eine Taste darf dem Text-Feld den Fokus nicht nehmen. */
const keepFocus = (e: MouseEvent) => e.preventDefault();

/** Unterhalb dieser Container-Breite (px) wird das mobile Layout (wie Gboard) gezeigt. */
export const COMPACT_MAX_WIDTH = 600;

/** Misst die Breite des Elements und meldet, ob das mobile Layout passt. */
function useCompact() {
  const ref = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < COMPACT_MAX_WIDTH,
  );
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setCompact(w < COMPACT_MAX_WIDTH);
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, compact] as const;
}

/**
 * Bildschirmtastatur mit persischem Layout. Reine Darstellung: kennt kein Text-Feld,
 * sondern meldet Tasten über Callbacks. Passt die Tastengröße an die verfügbare
 * Breite an (Container-Query) und unterstützt hell/dunkel.
 */
export function VirtualKeyboard({
  onInput,
  onBackspace,
  onEnter,
  enter = { variant: 'newline', title: 'Enter' },
  labels,
  flash,
  onPulse,
  className = '',
  ariaLabel,
}: VirtualKeyboardProps) {
  const [shift, setShift] = useState(false);
  const [rootRef, compact] = useCompact();
  const rows = shift ? SHIFT_LAYER : BASE_LAYER;
  const cls = (id: string, extra = '') => `key${extra}${flash === id ? ' key--down' : ''}`;
  const tap = (id: string, fn: () => void) => () => {
    fn();
    onPulse?.(id);
  };

  const keyBtn = (d: KeyDef, i: number) => (
    <button
      key={`${d.ch}-${i}`}
      type="button"
      className={cls(d.ch, d.label ? ' key--mark' : '')}
      onMouseDown={keepFocus}
      onClick={tap(d.ch, () => onInput(d.ch))}
      aria-label={d.ch}
      data-cap={d.label ?? d.ch}
    >
      {d.hint && (
        <span className="key__hint" dir="ltr">
          {d.hint}
        </span>
      )}
      <span className="key__cap">{d.label ?? d.ch}</span>
    </button>
  );

  const bkspBtn = (
    <button
      type="button"
      className={cls('bksp', ' key--fn key--bksp')}
      onMouseDown={keepFocus}
      onClick={tap('bksp', onBackspace)}
      title={labels.backspace}
      aria-label={labels.backspace}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1Z" />
        <path d="m12.5 9.5 5 5m0-5-5 5" />
      </svg>
    </button>
  );
  const enterBtn = (
    <button
      type="button"
      className={cls('enter', ` key--fn key--enter key--enter-${enter.variant}`)}
      onMouseDown={keepFocus}
      onClick={tap('enter', onEnter)}
      disabled={enter.disabled}
      title={enter.title}
      aria-label={enter.title}
    >
      <span className="key__cap">↵</span>
    </button>
  );
  const shiftBtn = (label: string) => (
    <button
      type="button"
      className={`key key--fn key--shift${shift ? ' is-on' : ''}`}
      onMouseDown={keepFocus}
      onClick={() => setShift((s) => !s)}
      aria-pressed={shift}
      title={labels.shift}
    >
      <span className="key__cap">{label}</span>
    </button>
  );
  const spaceBtn = (
    <button type="button" className={cls('space', ' key--space')} onMouseDown={keepFocus} onClick={tap('space', () => onInput(' '))} title="Space">
      <span className="key__cap key__cap--small">{labels.space}</span>
    </button>
  );
  const zwnjBtn = (
    <button
      type="button"
      className={cls('zwnj', ' key--fn key--zwnj')}
      onMouseDown={keepFocus}
      onClick={tap('zwnj', () => onInput(ZWNJ))}
      title={`${labels.zwnj} (Shift+Space)`}
    >
      <span className="key__cap key__cap--small">نیم‌فاصله</span>
    </button>
  );

  return (
    <div ref={rootRef} className={`vkb${compact ? ' vkb--compact' : ''} ${className}`} role="group" aria-label={ariaLabel}>
      {compact ? (
        /* Mobil: volle Breite, Funktionstasten am Rand wie bei Gboard; ئ und ؤ liegen auf der zweiten Ebene */
        <div className="vkb__deck" dir="ltr">
          <div className="vkb__row">{rows[0].map(keyBtn)}</div>
          <div className="vkb__row">{rows[1].map(keyBtn)}</div>
          <div className="vkb__row">
            {rows[2].map(keyBtn)}
            {bkspBtn}
          </div>
          <div className="vkb__row">
            {shiftBtn(shift ? 'ابپ' : '۱۲۳')}
            {EXTRA_LEFT.map(keyBtn)}
            {spaceBtn}
            {zwnjBtn}
            {enterBtn}
          </div>
        </div>
      ) : (
        <div className="vkb__deck" dir="ltr">
          <div className="vkb__row">
            {rows[0].map(keyBtn)}
            {bkspBtn}
          </div>
          <div className="vkb__row vkb__row--2">
            {rows[1].map(keyBtn)}
            {enterBtn}
          </div>
          <div className="vkb__row vkb__row--3">
            {shiftBtn(shift ? 'ابپ' : '۱۲۳ ◌َ')}
            {rows[2].map(keyBtn)}
          </div>
          <div className="vkb__row vkb__row--4">
            {EXTRA_LEFT.map(keyBtn)}
            {spaceBtn}
            {zwnjBtn}
            {EXTRA_RIGHT.map(keyBtn)}
          </div>
        </div>
      )}
    </div>
  );
}
