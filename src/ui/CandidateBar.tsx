import { useLayoutEffect, useRef } from 'react';
import { joinWord, splitWord, type Segment } from '../engine';
import { getDictionary } from '../engine/dictionary';
import type { Dict } from './i18n';
import { KeyboardIcon } from './icons';

interface Props {
  t: Dict;
  segment: Segment | null;
  current: string | null;
  isOverridden: boolean;
  options: string[];
  onPick: (value: string) => void;
  onReset: () => void;
  keyboardOpen: boolean;
  onToggleKeyboard: () => void;
  /** Whether the active word can be used as a stem. */
  stemAvailable: boolean;
  stemOn: boolean;
  onToggleStem: () => void;
}

/** Use LRI and PDI to isolate Latin text inside Persian sentences. */
export const ltr = (s: string) => `\u2066${s}\u2069`;

/** Examples for the stem option, such as tarah → tarahi or tarah-ha. */
export const stemExamples = (src: string) => ltr(`${src}i, ${src}-ha …`);

export function CandidateBar({ t, segment, current, isOverridden, options, onPick, onReset, keyboardOpen, onToggleKeyboard, stemAvailable, stemOn, onToggleStem }: Props) {
  // The phone layout scrolls this row. Start each word with its best suggestions.
  const listRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (listRef.current) listRef.current.scrollLeft = 0;
  }, [segment, current]);
  if (!segment) {
    return (
      <div className="candidates candidates--empty">
        {t.candidatesEmpty}
      </div>
    );
  }
  const split = current ? splitWord(current, getDictionary()) : undefined;
  const respaced = split ?? (current ? joinWord(current, [segment!.base, ...segment!.candidates]) : undefined);
  const canReset = isOverridden || segment.source === 'learned';
  return (
    <div className="candidates">
      <span className="candidates__src" dir="ltr" title={t.sourceTitle}>
        {segment.src || '–'}
      </span>
      <span className={`badge badge--${isOverridden ? 'manual' : segment.source}`}>
        {isOverridden ? t.source.manual : t.source[(segment.source ?? 'rule') as keyof Dict['source']]}
      </span>
      <div className="candidates__list" dir="rtl" ref={listRef}>
        {options.map((opt, i) => (
          <button
            key={opt}
            type="button"
            className={`chip${opt === current ? ' chip--active' : ''}`}
            onMouseDown={(e) => e.preventDefault() /* Fokus im Editor behalten */}
            onClick={() => onPick(opt)}
            title={i < 9 ? `Alt+${i + 1}` : undefined}
          >
            {i < 9 && <span className="chip__num">{i + 1}</span>}
            {opt}
          </button>
        ))}
        {segment.latin && (
          <button
            type="button"
            dir="ltr"
            className={`chip chip--latin${segment.latin === current ? ' chip--active' : ''}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(segment.latin!)}
            title={t.latinTitle}
          >
            <span className="chip__num">0</span>
            ABC: {segment.latin}
          </button>
        )}
      </div>
      {respaced && segment.kind === 'word' && (
        <button
          type="button"
          className="btn btn--ghost btn--small"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onPick(respaced)}
          title={`${split ? t.spacing.split : t.spacing.join}: ${respaced}`}
        >
          {split ? t.spacing.split : t.spacing.join}
        </button>
      )}
      {stemAvailable && (
        <button
          type="button"
          role="switch"
          aria-checked={stemOn}
          className={`stem-toggle${stemOn ? ' is-on' : ''}`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onToggleStem}
          title={t.stem.title(ltr(segment.src), stemExamples(segment.src))}
        >
          <span className="stem-toggle__track" aria-hidden="true">
            <span className="stem-toggle__thumb" />
          </span>
          {t.stem.label}
        </button>
      )}
      <button
        type="button"
        className={`btn btn--ghost btn--small btn--icon kb-toggle${keyboardOpen ? ' is-on' : ''}`}
        onMouseDown={(e) => e.preventDefault()}
        onClick={onToggleKeyboard}
        aria-pressed={keyboardOpen}
        title={t.kb.open}
      >
        <KeyboardIcon />
      </button>
      <button
        type="button"
        className="btn btn--ghost btn--small"
        disabled={!canReset}
        onMouseDown={(e) => e.preventDefault()}
        onClick={onReset}
        title={t.resetTitle}
      >
        ↺ Auto
      </button>
    </div>
  );
}
