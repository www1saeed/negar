import { version } from '../../package.json';
import { rich } from './GuideDialog';
import { APP_NAME, APP_NAME_FA, AUTHOR, REPO_URL, type Dict, type Lang } from './i18n';
import logoUrl from './logo.svg';
import { useModal } from './useModal';

interface Props {
  t: Dict;
  lang: Lang;
  dir: 'rtl' | 'ltr';
  open: boolean;
  onClose: () => void;
}

const SITE_URL = 'https://negar.1irani.com';
const INFO_PAGES = ['algorithm', 'extension', 'benchmark'] as const;

/**
 * Link to an info page of the website. Those pages exist in Persian, English
 * and German; other languages get the English one. On the website a relative
 * link stays on the current host; the desktop file needs the public URL.
 */
function infoHref(lang: Lang, page: (typeof INFO_PAGES)[number]): string {
  const l = lang === 'fa' || lang === 'de' ? lang : 'en';
  const base = /^https?:$/.test(location.protocol) ? '' : SITE_URL;
  return `${base}/${l}/${page}/`;
}

/** About dialog with features, data sources and links to the info pages. */
export function AboutDialog({ t, lang, dir, open, onClose }: Props) {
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
        <nav className="aboutpage__more" aria-label={a.more}>
          <strong>{a.more}</strong>
          <ul>
            {INFO_PAGES.map((p) => (
              <li key={p}>
                <a href={infoHref(lang, p)} target="_blank" rel="noopener">
                  {a.pages[p]}
                </a>
              </li>
            ))}
          </ul>
        </nav>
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
