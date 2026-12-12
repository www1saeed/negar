import { useRef, type KeyboardEvent } from 'react';

interface Props<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: string; className?: string }[];
  onChange: (value: T) => void;
  dir?: 'rtl' | 'ltr';
}

/**
 * Segmentierte Auswahl mit Radio-Semantik nach dem WAI-ARIA-Muster: ein Tab-Stopp,
 * Pfeiltasten (in Leserichtung), Pos1/Ende wählen und fokussieren die Option.
 */
export function Segmented<T extends string>({ label, value, options, onChange, dir }: Props<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.max(0, options.findIndex((o) => o.value === value));

  const onKey = (e: KeyboardEvent<HTMLSpanElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    const step: Record<string, number> = {
      ArrowRight: rtl ? -1 : 1,
      ArrowLeft: rtl ? 1 : -1,
      ArrowDown: 1,
      ArrowUp: -1,
    };
    let next: number | null = null;
    if (e.key in step) next = (current + step[e.key] + options.length) % options.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = options.length - 1;
    if (next === null) return;
    e.preventDefault();
    onChange(options[next].value);
    refs.current[next]?.focus();
  };

  return (
    <span className="seg" role="radiogroup" aria-label={label} dir={dir} onKeyDown={onKey}>
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={i === current}
          tabIndex={i === current ? 0 : -1}
          className={`seg__opt${o.className ? ` ${o.className}` : ''}${i === current ? ' is-on' : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </span>
  );
}
