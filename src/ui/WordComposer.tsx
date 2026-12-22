import { useCallback, useEffect, useRef, useState } from 'react';
import { ZWNJ } from '../engine';
import { ltr, stemExamples } from './CandidateBar';
import type { Dict } from './i18n';
import { handlePhysicalKey, useKeyFlash, useTextInsertion, VirtualKeyboard } from './keyboard';

/**
 * Spell the active word with the Persian keyboard when the suggestion list
 * lacks the intended spelling, for example tarahi → طراحی.
 * Enter applies and learns the correction.
 */

const ZWNJ_VISIBLE = '·';
const show = (v: string) => v.replaceAll(ZWNJ, ZWNJ_VISIBLE);
const visibleZwnj = (ch: string) => (ch === ZWNJ ? ZWNJ_VISIBLE : ch);

interface Props {
  t: Dict;
  /** Source Pinglish spelling, displayed for context. */
  src: string | null;
  /** Initial text in the correction field. */
  initial: string;
  /** Reset the correction field when the active word changes. */
  resetKey: string;
  /** Availability and initial value of the stem option. */
  stemAvailable: boolean;
  stemInitial: boolean;
  onApply: (value: string, stem: boolean) => void;
  onClose: () => void;
}

export function WordComposer({ t, src, initial, resetKey, stemAvailable, stemInitial, onApply, onClose }: Props) {
  const [value, setValue] = useState(() => show(initial));
  const [stem, setStem] = useState(stemInitial);
  const inputRef = useRef<HTMLInputElement>(null);
  const { flash, pulse } = useKeyFlash();
  const onChange = useCallback((next: string) => setValue(next), []);
  const { insert, backspace, placeCaret } = useTextInsertion(inputRef, value, onChange, visibleZwnj);

  // Reset the field when the active word changes.
  const lastKey = useRef(resetKey);
  useEffect(() => {
    if (lastKey.current === resetKey) return;
    lastKey.current = resetKey;
    const v = show(initial);
    setValue(v);
    setStem(stemInitial);
    placeCaret(v.length);
  }, [resetKey, initial, stemInitial, placeCaret]);

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
    inputRef.current?.select();
  }, []);

  const apply = () => {
    const out = value.replaceAll(ZWNJ_VISIBLE, ZWNJ).trim();
    if (out) onApply(out, stemAvailable && stem);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.ctrlKey) {
      e.preventDefault();
      pulse('enter');
      apply();
      return;
    }
    handlePhysicalKey(e, { insert, pulse });
  };

  const onGroupKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      onClose();
    }
  };

  const keep = (e: React.MouseEvent) => e.preventDefault(); // Keep focus in the field.

  return (
    <div className="kb" role="group" aria-label={t.kb.title} onKeyDown={onGroupKeyDown}>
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
          className={`btn btn--primary kb__apply${flash === 'enter' ? ' is-pulse' : ''}`}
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

      <VirtualKeyboard
        onInput={insert}
        onBackspace={backspace}
        onEnter={apply}
        enter={{ variant: 'apply', title: `${t.kb.apply} (Enter)`, disabled: !value.trim() }}
        labels={t.kb}
        flash={flash}
        onPulse={pulse}
      />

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
