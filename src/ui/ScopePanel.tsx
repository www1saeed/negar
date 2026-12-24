import { useMemo, useState } from 'react';
import { canonical, convertText, MIN_PART, partExamples, segmentsToText, type PartJoin } from '../engine';
import { isArticleReading } from '../engine/orthography';
import type { CorrectionEntry, CorrectionsStore, PartOptions, Scope } from '../storage/correctionsStore';
import { ltr } from './CandidateBar';
import type { Dict } from './i18n';

const MAX_EXAMPLES = 8;
const POSITIONS = ['start', 'middle', 'end'] as const;
const JOINS: readonly (PartJoin | undefined)[] = [undefined, 'none', 'zwnj', 'space'];

interface Props {
  t: Dict;
  store: CorrectionsStore;
  /** Canonical key and the Persian spelling to save. */
  correctionKey: string;
  value: string;
  prev?: string;
  next?: string;
  /** Whether the source is a single word, so it can be part of longer ones. */
  single: boolean;
  /** Pinglish text whose words also serve as examples. */
  text: string;
  onSave: (scope: Scope, part: PartOptions) => void;
  onClose: () => void;
}

function initialScope(entry: CorrectionEntry | undefined, contextual: boolean): Scope {
  if (entry?.stem || entry?.middle || entry?.end) return 'part';
  return !entry && contextual ? 'here' : 'always';
}

/** Choose where a correction applies: only here, always, or also inside longer words. */
export function ScopePanel({ t, store, correctionKey: key, value, prev, next, single, text, onSave, onClose }: Props) {
  const saved = store.entriesFor(key);
  const entry = saved.find((e) => !e.prev && !e.next);
  const article = isArticleReading(key, value);
  // Earlier versions allowed shorter word starts.
  const canPart = single && !/\s/.test(value) && (key.length >= MIN_PART.start || !!entry?.stem);
  const available: Scope[] = [...(prev || next ? ['here' as const] : []), ...(article ? [] : ['always' as const]), ...(canPart ? ['part' as const] : [])];
  const [chosen, setScope] = useState<Scope>(() => initialScope(entry, saved.length > 0 || article));
  const scope = available.includes(chosen) ? chosen : available[0];
  const [part, setPart] = useState<PartOptions>(() => {
    const positions = { start: entry?.stem, middle: entry?.middle, end: entry?.end };
    return { ...(entry?.stem || entry?.middle || entry?.end ? positions : { start: true }), join: entry?.join, except: entry?.except ?? [] };
  });
  const except = part.except ?? [];
  const anyPosition = !!(part.start || part.middle || part.end);

  const examples = useMemo(() => {
    if (scope !== 'part') return [];
    const own = text.match(/[A-Za-z'’]+/g)?.filter((w) => canonical(w) !== key && canonical(w).includes(key)) ?? [];
    const words = [...new Map([...own, ...partExamples(key, part), ...except].map((w) => [canonical(w), w])).values()].slice(0, MAX_EXAMPLES);
    const parts = new Map(store.parts()).set(key, {
      fa: value, start: part.start, middle: part.middle, end: part.end, join: part.join, except: new Set(except),
    });
    const stems = new Map(store.stems());
    if (part.start) stems.set(key, value);
    else stems.delete(key);
    return words.map((src) => ({ src, id: canonical(src), fa: segmentsToText(convertText(src, { stems, parts })) }));
  }, [scope, text, key, value, part, except, store]);

  const toggleExample = (id: string) =>
    setPart((p) => ({ ...p, except: except.includes(id) ? except.filter((k) => k !== id) : [...except, id] }));

  const keep = (e: React.MouseEvent) => e.preventDefault(); // Keep the word active in the editor.
  const L = t.scope;

  return (
    <div className="scope" role="group" aria-label={L.title}>
      <div className="seg" role="radiogroup" aria-label={L.title}>
        {available.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={scope === s} className={`seg__opt${scope === s ? ' is-on' : ''}`} onMouseDown={keep} onClick={() => setScope(s)}>
            {L[s]}
          </button>
        ))}
      </div>
      <p className="scope__hint">
        {!scope ? L.articleHint : scope === 'here' ? L.hereHint(ltr([prev, key, next].filter(Boolean).join(' '))) : scope === 'always' ? L.alwaysHint : L.partHint}
      </p>
      {scope === 'part' && (
        <>
          <div className="scope__row">
            {POSITIONS.map((p) => (
              <label key={p}>
                <input
                  type="checkbox"
                  checked={part[p] === true}
                  disabled={key.length < MIN_PART[p] && !part[p]}
                  onChange={(e) => {
                    const { checked } = e.currentTarget;
                    setPart((old) => ({ ...old, [p]: checked }));
                  }}
                />
                {L[p]}
              </label>
            ))}
            {(part.middle || part.end) && (
              <label>
                {L.join}
                <select value={part.join ?? ''} onChange={(e) => {
                  const join = (e.currentTarget.value || undefined) as PartJoin | undefined;
                  setPart((old) => ({ ...old, join }));
                }}>
                  {JOINS.map((j) => <option key={j ?? ''} value={j ?? ''}>{L.joins[j ?? 'auto']}</option>)}
                </select>
              </label>
            )}
          </div>
          {examples.length > 0 && (
            <>
              <p className="scope__hint">{L.preview}</p>
              <div className="scope__row">
                {examples.map(({ src, id, fa }) => (
                  <button
                    key={id}
                    type="button"
                    className={`chip${except.includes(id) ? ' chip--off' : ''}`}
                    aria-pressed={!except.includes(id)}
                    onMouseDown={keep}
                    onClick={() => toggleExample(id)}
                  >
                    <span className="chip__num" dir="ltr">{src}</span>
                    {fa}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
      <div className="scope__row">
        <button type="button" className="btn btn--primary" onMouseDown={keep} disabled={!value || !scope || (scope === 'part' && !anyPosition)} onClick={() => onSave(scope, part)}>
          {L.save}
        </button>
        <button type="button" className="btn btn--ghost" onMouseDown={keep} onClick={onClose}>
          {t.kb.close}
        </button>
      </div>
    </div>
  );
}
