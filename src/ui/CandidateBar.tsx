import type { Segment } from '../engine';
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
}

export function CandidateBar({ t, segment, current, isOverridden, options, onPick, onReset, keyboardOpen, onToggleKeyboard }: Props) {
  if (!segment) {
    return (
      <div className="candidates candidates--empty">
        {t.candidatesEmpty}
      </div>
    );
  }
  const canReset = isOverridden || segment.source === 'learned';
  return (
    <div className="candidates">
      <span className="candidates__src" dir="ltr" title={t.sourceTitle}>
        {segment.src || '–'}
      </span>
      <span className={`badge badge--${isOverridden ? 'manual' : segment.source}`}>
        {isOverridden ? t.source.manual : t.source[(segment.source ?? 'rule') as keyof Dict['source']]}
      </span>
      <div className="candidates__list" dir="rtl">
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
      </div>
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
