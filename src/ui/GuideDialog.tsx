import { useEffect, useRef } from 'react';
import { APP_NAME, APP_NAME_FA, AUTHOR, REPO_URL, type Dict } from './i18n';
import { BookIcon } from './icons';
import logoUrl from './logo.svg';

interface Props {
  t: Dict;
  dir: 'rtl' | 'ltr';
  open: boolean;
  onClose: () => void;
}

/**
 * Rendert Anleitungstext: `code` als <code>, und jede persische bzw. lateinische
 * Wortgruppe als isolierter Bidi-Block – so bleiben gemischte Zeilen wie
 * "kh → خ · gh/q → ق" in LTR- und RTL-Absätzen korrekt geordnet.
 */
const TOKEN = /(`[^`]+`|[\u0600-\u06FF\u200C][\u0600-\u06FF\u200C/]*|[A-Za-z0-9'](?:[A-Za-z0-9'+\-/…:.]*[A-Za-z0-9'+\-/…])?)/g;

export function rich(text: string) {
  return text.split(TOKEN).map((part, i) => {
    if (!part) return null;
    if (part.startsWith('`') && part.endsWith('`') && part.length > 1)
      return (
        <code key={i} dir="ltr">
          {part.slice(1, -1)}
        </code>
      );
    if (/^[\u0600-\u06FF\u200C]/.test(part))
      return (
        <bdi key={i} dir="rtl">
          {part}
        </bdi>
      );
    if (/^[A-Za-z0-9']/.test(part))
      return (
        <bdi key={i} dir="ltr">
          {part}
        </bdi>
      );
    return <span key={i}>{part}</span>;
  });
}

export function GuideDialog({ t, dir, open, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={ref} dir={dir} className="dialog dialog--guide" onClose={onClose} onCancel={onClose}>
      <header className="dialog__head">
        <h2 className="brand">
          <BookIcon size={20} />
          {t.guideTitle}
        </h2>
        <button type="button" className="btn btn--ghost" onClick={onClose} aria-label={t.dlg.close}>
          ✕
        </button>
      </header>
      <div className="dialog__body guide">
        {t.guide.map((sec) => (
          <section key={sec.title}>
            <h3>{sec.title}</h3>
            <ul>
              {sec.items.map((item) => (
                <li key={item}>{rich(item)}</li>
              ))}
            </ul>
          </section>
        ))}
        <footer className="about">
          <img src={logoUrl} alt="" width={40} height={40} />
          <div>
            <strong>
              {APP_NAME} · {APP_NAME_FA}
            </strong>
            <div>
              {t.developedBy}{' '}
              <a href={AUTHOR.url} target="_blank" rel="noopener noreferrer">
                {AUTHOR.name}
              </a>{' '}
              ·{' '}
              <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>{' '}
              · MIT License
            </div>
          </div>
        </footer>
      </div>
    </dialog>
  );
}
