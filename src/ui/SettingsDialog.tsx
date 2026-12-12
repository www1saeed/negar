import type { Settings } from '../storage/settingsStore';
import { rich } from './GuideDialog';
import { LANGS, type Dict, type Lang } from './i18n';
import { InstallIcon, SettingsIcon } from './icons';
import { useModal } from './useModal';

interface Props {
  t: Dict;
  dir: 'rtl' | 'ltr';
  open: boolean;
  onClose: () => void;
  settings: Settings;
  update: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  lang: Lang;
  /** Auf Landingpages ist die Sprache durch die Seite festgelegt (Links statt Auswahl). */
  onLang: (code: string) => void;
  corrections: number;
  onCorrections: () => void;
  onInstall?: () => void;
}

const FONT_MIN = 14;
const FONT_MAX = 40;

/**
 * Alle Einstellungen an einem Ort, in drei Gruppen. Auf dem Handy erscheint der Dialog
 * als Blatt am unteren Rand (CSS), mit großen Tippflächen.
 */
export function SettingsDialog({ t, dir, open, onClose, settings, update, lang, onLang, corrections, onCorrections, onInstall }: Props) {
  const ref = useModal(open);
  const p = t.prefs;

  return (
    <dialog ref={ref} dir={dir} className="dialog dialog--sheet dialog--prefs" onClose={onClose} onCancel={onClose} aria-labelledby="prefs-title">
      <header className="dialog__head">
        <h2 className="brand" id="prefs-title">
          <SettingsIcon size={20} />
          {p.title}
        </h2>
        <button type="button" className="btn btn--ghost" onClick={onClose} aria-label={t.dlg.close}>
          ✕
        </button>
      </header>
      <div className="dialog__body prefs">
        <section>
          <h3>{p.writing}</h3>
          <label className="pref">
            <span className="pref__text">
              <span className="pref__label">{p.digits}</span>
              <span className="pref__hint">{rich(p.digitsHint)}</span>
            </span>
            <input type="checkbox" className="switch" checked={settings.persianDigits} onChange={(e) => update('persianDigits', e.target.checked)} />
          </label>
          <div className="pref" role="radiogroup" aria-label={p.perfect}>
            <span className="pref__text">
              <span className="pref__label">{p.perfect}</span>
              <span className="pref__hint">{rich(p.perfectHint)}</span>
            </span>
            <span className="seg" dir="rtl">
              {(['zwnj', 'space'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={settings.astMode === m}
                  className={`seg__opt fa${settings.astMode === m ? ' is-on' : ''}`}
                  onClick={() => update('astMode', m)}
                >
                  {m === 'zwnj' ? 'رفته‌است' : 'رفته است'}
                </button>
              ))}
            </span>
          </div>
          <label className="pref">
            <span className="pref__text">
              <span className="pref__label">{p.zwnj}</span>
              <span className="pref__hint">{rich(p.zwnjHint)}</span>
            </span>
            <input type="checkbox" className="switch" checked={settings.showZwnj} onChange={(e) => update('showZwnj', e.target.checked)} />
          </label>
        </section>

        <section>
          <h3>{p.display}</h3>
          <label className="pref">
            <span className="pref__label">{t.language}</span>
            <select className="pref__select" value={lang} onChange={(e) => onLang(e.target.value)}>
              {LANGS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          <div className="pref" role="radiogroup" aria-label={p.theme}>
            <span className="pref__label">{p.theme}</span>
            <span className="seg">
              {(['system', 'light', 'dark'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={settings.theme === m}
                  className={`seg__opt${settings.theme === m ? ' is-on' : ''}`}
                  onClick={() => update('theme', m)}
                >
                  {m === 'system' ? p.themeSystem : m === 'light' ? p.themeLight : p.themeDark}
                </button>
              ))}
            </span>
          </div>
          <div className="pref pref--font">
            <span className="pref__label">{t.fontSize}</span>
            <span className="sizer">
              <button
                type="button"
                className="btn btn--small"
                aria-label={`${t.fontSize} −`}
                disabled={settings.fontSize <= FONT_MIN}
                onClick={() => update('fontSize', Math.max(FONT_MIN, settings.fontSize - 2))}
              >
                A−
              </button>
              <output className="sizer__value">{settings.fontSize}</output>
              <button
                type="button"
                className="btn btn--small"
                aria-label={`${t.fontSize} +`}
                disabled={settings.fontSize >= FONT_MAX}
                onClick={() => update('fontSize', Math.min(FONT_MAX, settings.fontSize + 2))}
              >
                A+
              </button>
            </span>
            <span className="pref__preview fa" dir="rtl" lang="fa" style={{ fontSize: settings.fontSize }}>
              سلام، چطوری؟
            </span>
          </div>
        </section>

        <section>
          <h3>{p.data}</h3>
          <p className="pref__hint">{p.dataHint}</p>
          <div className="prefs__actions">
            <button type="button" className="btn" onClick={onCorrections} title="Alt+K">
              {t.corrections(corrections)}
            </button>
            {onInstall && (
              <button type="button" className="btn btn--icon btn--primary" onClick={onInstall} title={t.installTitle}>
                <InstallIcon />
                {t.install}
              </button>
            )}
          </div>
        </section>
      </div>
    </dialog>
  );
}
