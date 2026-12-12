import { version } from '../../package.json';
import { rich } from './GuideDialog';
import { APP_NAME, APP_NAME_FA, AUTHOR, REPO_URL, type Dict } from './i18n';
import logoUrl from './logo.svg';
import { useModal } from './useModal';

interface Props {
  t: Dict;
  dir: 'rtl' | 'ltr';
  open: boolean;
  onClose: () => void;
}

/** „Über Negar“: was Negar kann und woher die Daten stammen. */
export function AboutDialog({ t, dir, open, onClose }: Props) {
  const ref = useModal(open);
  const a = t.about;
  return (
    <dialog ref={ref} dir={dir} className="dialog dialog--sheet dialog--about" onClose={onClose} onCancel={onClose} aria-labelledby="about-title">
      <header className="dialog__head">
        <h2 className="brand" id="about-title">
          <img src={logoUrl} alt="" width={24} height={24} />
          {a.title}
        </h2>
        <button type="button" className="btn btn--ghost" onClick={onClose} aria-label={t.dlg.close}>
          ✕
        </button>
      </header>
      <div className="dialog__body aboutpage">
        <p className="aboutpage__lead">
          <strong>
            {APP_NAME} · <span className="fa">{APP_NAME_FA}</span>
          </strong>{' '}
          – {rich(a.lead)}
        </p>
        <ul className="aboutpage__points">
          {a.points.map((pt) => (
            <li key={pt.title}>
              <strong>{pt.title}</strong>
              <span>{rich(pt.text)}</span>
            </li>
          ))}
        </ul>
        <p className="pref__hint">{rich(a.sources)}</p>
        <footer className="about">
          <img src={logoUrl} alt="" width={40} height={40} />
          <div>
            <strong>
              {APP_NAME} · {APP_NAME_FA}
            </strong>{' '}
            <span className="muted">
              {a.version} {version}
            </span>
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
