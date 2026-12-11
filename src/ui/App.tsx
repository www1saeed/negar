import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  applyOutputEdit,
  convertText,
  normalizeChars,
  normalizePersian,
  realignOverrides,
  segmentAt,
  segmentsToText,
  ZWNJ,
  type LearnEvent,
  type Overrides,
  type Segment,
} from '../engine';
import { CorrectionsStore } from '../storage/correctionsStore';
import { browserKV } from '../storage/kv';
import { loadDraft, loadSettings, saveDraft, saveSettings, type Settings } from '../storage/settingsStore';
import { CandidateBar } from './CandidateBar';
import { CorrectionsDialog } from './CorrectionsDialog';
import { GuideDialog } from './GuideDialog';
import { handlePhysicalKey, useKeyFlash, useTextInsertion, VirtualKeyboard } from './keyboard';
import { WordComposer } from './WordComposer';
import { BookIcon, InstallIcon, KeyboardIcon, SettingsIcon } from './icons';
import { langSwitchUrl } from './langUrl';
import { OfflineStatus } from './OfflineStatus';
import { APP_NAME, APP_NAME_FA, AUTHOR, DICT, detectLang, LANGS, type Lang } from './i18n';
import logoUrl from './logo.svg';

/** Sichtbarer Platzhalter für نیم‌فاصله (1:1 → Cursor-Offsets bleiben gleich). */
const ZWNJ_VISIBLE = '·';
const LEARN_DELAY_MS = 1200;
/** Id eines Wortes samt Kontext für die entprellte Lern-Warteschlange. */
const learnId = (key: string, prev?: string, next?: string) => `${prev ?? ''}\u241f${key}\u241f${next ?? ''}`;

const kv = browserKV();
const store = new CorrectionsStore(kv);

/** Optionale Vorbelegung per Link: #lang=en&text=salam (Hash wird nie an einen Server gesendet). */
const hashParams = new URLSearchParams(typeof location !== 'undefined' ? location.hash.slice(1) : '');

/** Chromium-Ereignis für "App installieren" (nicht in lib.dom enthalten). */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface OvState {
  segs: Segment[];
  ov: Overrides;
}

/**
 * Statische Web-Seiten (Startseite und Landingpages) bringen Titel, Sprache und Metadaten
 * selbst mit – die App überschreibt sie dort nicht (wichtig für Suchmaschinen).
 */
const staticHead = typeof document !== 'undefined' && !!document.documentElement.dataset.page;

export interface AppProps {
  /** Eingebettet in eine Landingpage (/fa/, /en/ …): feste Seitensprache. */
  page?: { lang: Lang };
}

export function App({ page }: AppProps = {}) {
  const [settings, setSettings] = useState<Settings>(() => {
    const s = loadSettings(kv);
    const lang = hashParams.get('lang');
    return lang ? { ...s, lang } : s;
  });
  const [input, setInput] = useState(() => hashParams.get('text') ?? loadDraft(kv));
  /** Text des Tastaturmodus – eigenständig, unabhängig vom Pinglish-Text. */
  const [faText, setFaText] = useState(() => loadDraft(kv, 'persian'));
  const [ovState, setOvState] = useState<OvState>({ segs: [], ov: [] });
  const [active, setActive] = useState<{ field: 'in' | 'out'; pos: number }>({ field: 'in', pos: 0 });
  const [copied, setCopied] = useState<'idle' | 'ok' | 'err'>('idle');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const [kbOpen, setKbOpen] = useState(false);
  const [installEvt, setInstallEvt] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as InstallPromptEvent);
    };
    const onInstalled = () => setInstallEvt(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = async () => {
    if (!installEvt) return;
    await installEvt.prompt();
    await installEvt.userChoice.catch(() => undefined);
    setInstallEvt(null);
  };

  const lang: Lang = page
    ? page.lang
    : LANGS.some((l) => l.code === settings.lang)
      ? (settings.lang as Lang)
      : detectLang();
  const langDir = LANGS.find((l) => l.code === lang)!.dir;
  const t = DICT[lang];
  useEffect(() => {
    if (staticHead) return;
    document.documentElement.lang = lang;
    document.title = `${APP_NAME} · ${APP_NAME_FA} – ${t.tagline}`;
  }, [lang, t]);

  const version = useSyncExternalStore(store.subscribe, store.getVersion);
  const outRef = useRef<HTMLTextAreaElement>(null);
  const inRef = useRef<HTMLTextAreaElement>(null);
  const faRef = useRef<HTMLTextAreaElement>(null);
  const pendingSelection = useRef<number | null>(null);
  const pendingLearn = useRef(new Map<string, LearnEvent>());
  const learnTimer = useRef<number | undefined>(undefined);

  // --- Persistenz von Einstellungen & Entwurf ---------------------------------
  useEffect(() => saveSettings(kv, settings), [settings]);
  useEffect(() => {
    const t = window.setTimeout(() => saveDraft(kv, input), 300);
    return () => window.clearTimeout(t);
  }, [input]);
  useEffect(() => {
    const t = window.setTimeout(() => saveDraft(kv, faText, 'persian'), 300);
    return () => window.clearTimeout(t);
  }, [faText]);

  // --- Pipeline ---------------------------------------------------------------
  const segments = useMemo(
    () =>
      convertText(input, {
        lookup: store.lookup,
        stems: store.stems(),
        astMode: settings.astMode,
        persianDigits: settings.persianDigits,
      }),
    // version: gelernte Korrekturen haben sich geändert
    [input, version, settings.astMode, settings.persianDigits],
  );

  const overrides = useMemo(
    () => (ovState.segs === segments ? ovState.ov : realignOverrides(ovState.segs, ovState.ov, segments)),
    [ovState, segments],
  );

  const outputText = useMemo(() => segmentsToText(segments, overrides), [segments, overrides]);
  const display = settings.showZwnj ? outputText.replaceAll(ZWNJ, ZWNJ_VISIBLE) : outputText;

  // Cursor nach kontrolliertem Re-Render wiederherstellen
  useLayoutEffect(() => {
    const pos = pendingSelection.current;
    if (pos !== null && outRef.current) {
      outRef.current.setSelectionRange(pos, pos);
      pendingSelection.current = null;
    }
  });

  // --- Lernen (entprellt, damit Zwischenstände beim Tippen nicht gespeichert werden) ---
  const flushLearn = useCallback(() => {
    window.clearTimeout(learnTimer.current);
    const events = [...pendingLearn.current.values()];
    pendingLearn.current.clear();
    for (const ev of events) store.learn(ev.key, ev.value, { prev: ev.prevKey, next: ev.nextKey, base: ev.base });
  }, []);

  const queueLearn = useCallback(
    (events: LearnEvent[]) => {
      if (!events.length) return;
      for (const ev of events) pendingLearn.current.set(learnId(ev.key, ev.prevKey, ev.nextKey), ev);
      window.clearTimeout(learnTimer.current);
      learnTimer.current = window.setTimeout(flushLearn, LEARN_DELAY_MS);
    },
    [flushLearn],
  );

  useEffect(() => {
    window.addEventListener('beforeunload', flushLearn);
    return () => window.removeEventListener('beforeunload', flushLearn);
  }, [flushLearn]);

  // --- Ausgabe bearbeiten -------------------------------------------------------
  const applyEdit = useCallback(
    (raw: string, caret: number) => {
      let next = normalizeChars(raw); // längenerhaltend (ي→ی, ك→ک)
      if (settings.showZwnj) next = next.replaceAll(ZWNJ_VISIBLE, ZWNJ);
      const res = applyOutputEdit(segments, overrides, outputText, next, caret);
      setOvState({ segs: segments, ov: res.overrides });
      pendingSelection.current = caret;
      // Zwischenstände dieser Wörter verwerfen (z. B. Buchstabe getippt und wieder gelöscht)
      for (const i of res.touched) {
        const s = segments[i];
        if (s.key) pendingLearn.current.delete(learnId(s.key, s.prevKey, s.nextKey));
      }
      queueLearn(res.learn);
    },
    [segments, overrides, outputText, settings.showZwnj, queueLearn],
  );

  const activeIndex = useMemo(() => {
    if (active.field === 'out') return segmentAt(segments, overrides, active.pos);
    // Cursor im Pinglish-Feld → Segment über Quell-Offsets finden
    let acc = 0;
    let fallback = -1;
    for (let i = 0; i < segments.length; i++) {
      const len = segments[i].src.length;
      if (segments[i].kind === 'word' && active.pos >= acc && active.pos <= acc + len) {
        if (active.pos < acc + len) return i;
        fallback = i;
      }
      acc += len;
    }
    return fallback;
  }, [active, segments, overrides]);

  const activeSeg = activeIndex >= 0 ? segments[activeIndex] : null;
  const activeValue = activeSeg ? (overrides[activeIndex] ?? activeSeg.auto) : null;
  const activeOptions = useMemo(() => {
    if (!activeSeg) return [];
    const list = [activeSeg.auto, activeSeg.base, ...activeSeg.candidates];
    const ov = overrides[activeIndex];
    if (ov !== undefined && ov !== '') list.unshift(ov);
    // die lateinische Form hat einen eigenen Chip (Alt+0)
    return [...new Set(list.filter((v) => v && v !== activeSeg.latin))].slice(0, 9);
  }, [activeSeg, activeIndex, overrides]);

  const segmentStart = (idx: number, ov: Overrides) => {
    let acc = 0;
    for (let i = 0; i < idx; i++) acc += (ov[i] ?? segments[i].auto).length;
    return acc;
  };

  const pickCandidate = useCallback(
    (value: string) => {
      if (!activeSeg || activeIndex < 0) return;
      const ov = segments.map((_, i) => overrides[i]);
      ov[activeIndex] = value === activeSeg.auto ? undefined : value;
      setOvState({ segs: segments, ov });
      if (activeSeg.key) {
        pendingLearn.current.delete(learnId(activeSeg.key, activeSeg.prevKey, activeSeg.nextKey));
        store.learn(activeSeg.key, value, { prev: activeSeg.prevKey, next: activeSeg.nextKey, base: activeSeg.base });
      }
      if (active.field === 'out') {
        const pos = segmentStart(activeIndex, ov) + value.length;
        pendingSelection.current = pos;
        setActive({ field: 'out', pos });
      }
    },
    [activeSeg, activeIndex, segments, overrides, active.field],
  );

  const resetActive = useCallback(() => {
    if (!activeSeg || activeIndex < 0) return;
    if (activeSeg.key) {
      pendingLearn.current.delete(learnId(activeSeg.key, activeSeg.prevKey, activeSeg.nextKey));
      store.removeKey(activeSeg.key);
    }
    const ov = segments.map((_, i) => overrides[i]);
    ov[activeIndex] = undefined;
    setOvState({ segs: segments, ov });
    if (active.field === 'out') {
      const pos = segmentStart(activeIndex, ov) + activeSeg.base.length;
      pendingSelection.current = pos;
      setActive({ field: 'out', pos });
    }
  }, [activeSeg, activeIndex, segments, overrides, active.field]);

  // --- Wortstamm: Korrektur auch für längere Wörter mit gleichem Anfang (optional) ---
  const stemAvailable = !!activeSeg?.key && !/[\s\-_]/.test(activeSeg.src.trim());
  const stemOn = stemAvailable && store.isStem(activeSeg!.key!);

  const toggleStem = useCallback(() => {
    if (!activeSeg?.key || activeValue === null) return;
    flushLearn(); // eben getippte Korrektur zuerst speichern
    store.setStem(activeSeg.key, !store.isStem(activeSeg.key), activeValue);
  }, [activeSeg, activeValue, flushLearn]);

  /** Wort von der Bildschirmtastatur übernehmen, lernen und Fokus zurückgeben. */
  const applyKeyboard = useCallback(
    (value: string, stem: boolean) => {
      pickCandidate(value);
      if (activeSeg?.key && (stem || store.isStem(activeSeg.key))) store.setStem(activeSeg.key, stem, value);
      (active.field === 'out' ? outRef : inRef).current?.focus({ preventScroll: true });
    },
    [pickCandidate, active.field, activeSeg],
  );

  const closeKeyboard = useCallback(() => {
    setKbOpen(false);
    (active.field === 'out' ? outRef : inRef).current?.focus({ preventScroll: true });
  }, [active.field]);

  // --- Aktionen -----------------------------------------------------------------
  const kbMode = settings.inputMode === 'keyboard';

  const copy = useCallback(async () => {
    flushLearn();
    const text = normalizePersian(kbMode ? faText : outputText); // echter Unicode-Text mit ‌
    try {
      await navigator.clipboard.writeText(text);
      setCopied('ok');
    } catch {
      // Fallback für Umgebungen ohne Clipboard-API
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      setCopied(ok ? 'ok' : 'err');
    }
    window.setTimeout(() => setCopied('idle'), 1600);
  }, [outputText, faText, kbMode, flushLearn]);

  const clearAll = useCallback(() => {
    if (kbMode) {
      setFaText('');
      faRef.current?.focus();
      return;
    }
    flushLearn();
    setInput('');
    setOvState({ segs: [], ov: [] });
    setActive({ field: 'in', pos: 0 });
    inRef.current?.focus();
  }, [flushLearn, kbMode]);

  const update = <K extends keyof Settings>(k: K, v: Settings[K]) => setSettings((s) => ({ ...s, [k]: v }));

  /** Sprache wechseln – auf Landingpages durch Wechsel zur Seite der anderen Sprache. */
  const changeLang = (code: string) => {
    if (!page) return update('lang', code);
    flushLearn();
    saveSettings(kv, { ...settings, lang: code });
    saveDraft(kv, input);
    saveDraft(kv, faText, 'persian');
    location.assign(langSwitchUrl(code, location.hash));
  };

  // --- Tastaturmodus: eigener persischer Editor --------------------------------------
  // Getrennter Text: Pinglish-Text und -Ausgabe bleiben unberührt. Beim Umschalten wird
  // der umgewandelte persische Text übernommen – aber nie über eigene Änderungen hinweg.
  const takenOver = useRef<string | null>(null);
  const convertedFa = useMemo(() => normalizePersian(outputText).trim(), [outputText]);

  const takeOver = useCallback(() => {
    setFaText(convertedFa);
    takenOver.current = convertedFa;
    requestAnimationFrame(() => {
      const el = faRef.current;
      el?.focus({ preventScroll: true });
      el?.setSelectionRange(convertedFa.length, convertedFa.length);
    });
  }, [convertedFa]);

  const setInputMode = useCallback(
    (mode: Settings['inputMode']) => {
      if (mode === settings.inputMode) return;
      flushLearn();
      setKbOpen(false);
      setSettings((s) => ({ ...s, inputMode: mode }));
      if (mode === 'keyboard') {
        // leer oder seit der letzten Übernahme unverändert → aktuellen Text übernehmen
        const untouched = !faText.trim() || faText === takenOver.current;
        if (convertedFa && untouched && faText !== convertedFa) takeOver();
        else requestAnimationFrame(() => faRef.current?.focus({ preventScroll: true }));
      } else {
        requestAnimationFrame(() => inRef.current?.focus({ preventScroll: true }));
      }
    },
    [settings.inputMode, faText, convertedFa, takeOver, flushLearn],
  );
  const toggleInputMode = useCallback(
    () => setInputMode(kbMode ? 'pinglish' : 'keyboard'),
    [kbMode, setInputMode],
  );

  /** Schaltfläche „Aus Pinglish übernehmen“: ersetzt den Text (mit Rückfrage bei eigenen Änderungen). */
  const canTakeOver = kbMode && !!convertedFa && convertedFa !== faText;
  const confirmTakeOver = () => {
    const edited = faText.trim() && faText !== takenOver.current;
    if (!edited || window.confirm(t.mode.confirmTakeover)) takeOver();
  };

  // Anzeige mit sichtbarem نیم‌فاصله (1:1, Schreibmarken bleiben gültig)
  const faDisplay = settings.showZwnj ? faText.replaceAll(ZWNJ, ZWNJ_VISIBLE) : faText;
  const fromDisplay = useCallback(
    (v: string) => (settings.showZwnj ? v.replaceAll(ZWNJ_VISIBLE, ZWNJ) : v),
    [settings.showZwnj],
  );
  const faKeys = useKeyFlash();
  const onFaEdit = useCallback((next: string) => setFaText(fromDisplay(next)), [fromDisplay]);
  const zwnjShown = useCallback((ch: string) => (settings.showZwnj && ch === ZWNJ ? ZWNJ_VISIBLE : ch), [settings.showZwnj]);
  const faTyping = useTextInsertion(faRef, faDisplay, onFaEdit, zwnjShown);
  const faWords = faText.split(/[\s\u200C]+/u).filter((w) => /[\u0600-\u06FF]/.test(w)).length;

  // --- Einstellungsmenü (nur Mobilansicht sichtbar) ------------------------------
  /**
   * Aktion aus dem Menü ausführen und das Menü dabei schließen. Ist das mobile Menü offen,
   * wandert der Fokus vorher auf den sichtbaren Einstellungsbutton: Ein per showModal()
   * geöffneter Dialog gibt den Fokus beim Schließen dorthin zurück statt an den
   * ausgeblendeten Menüeintrag.
   */
  const runFromMenu = (fn: () => void) => {
    if (menuOpen) {
      menuBtnRef.current?.focus();
      setMenuOpen(false);
    }
    fn();
  };
  useEffect(() => {
    if (!menuOpen) return;
    menuRef.current?.querySelector<HTMLElement>('input, select, button')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      setMenuOpen(false);
      menuBtnRef.current?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!menuRef.current?.contains(target) && !menuBtnRef.current?.contains(target)) setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [menuOpen]);

  // --- Tastenkürzel ---------------------------------------------------------------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        setGuideOpen((o) => !o);
        return;
      }
      if (e.ctrlKey && !e.altKey && e.key === 'Enter') {
        e.preventDefault();
        void copy();
        return;
      }
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const digit = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
      if (digit && !kbMode) {
        const n = Number(digit[1]);
        const opt = n === 0 ? activeSeg?.latin : activeOptions[n - 1];
        if (opt) {
          e.preventDefault();
          pickCandidate(opt);
        }
        return;
      }
      const actions: Record<string, () => void> = {
        KeyC: () => void copy(),
        KeyL: clearAll,
        ...(kbMode ? {} : { KeyR: resetActive, KeyT: () => setKbOpen((o) => !o) }),
        KeyN: () => setSettings((s) => ({ ...s, showZwnj: !s.showZwnj })),
        ...(kbMode ? {} : { KeyK: () => setDialogOpen((o) => !o) }),
        KeyH: () => setGuideOpen((o) => !o),
        KeyM: toggleInputMode,
      };
      const fn = actions[e.code];
      if (fn) {
        e.preventDefault();
        fn();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [copy, clearAll, resetActive, pickCandidate, activeOptions, activeSeg, toggleInputMode, kbMode]);

  const onOutputKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Shift+Leertaste → نیم‌فاصله (wie im persischen Standard-Tastaturlayout)
    if (e.shiftKey && !e.ctrlKey && !e.altKey && (e.key === ' ' || e.code === 'Space')) {
      e.preventDefault();
      const ta = e.currentTarget;
      const insert = settings.showZwnj ? ZWNJ_VISIBLE : ZWNJ;
      const v = ta.value.slice(0, ta.selectionStart) + insert + ta.value.slice(ta.selectionEnd);
      applyEdit(v, ta.selectionStart + 1);
    }
  };

  const trackOut = (e: React.SyntheticEvent<HTMLTextAreaElement>) =>
    setActive({ field: 'out', pos: e.currentTarget.selectionStart });
  const trackIn = (e: React.SyntheticEvent<HTMLTextAreaElement>) =>
    setActive({ field: 'in', pos: e.currentTarget.selectionStart });

  // direkt persisch getippte Wörter sind Rohsegmente – mitzählen
  const wordCount = segments.filter((s) => s.kind === 'word' || (s.kind === 'raw' && /[\u0600-\u06FF]/.test(s.src))).length;
  const manualCount = overrides.filter((v) => v !== undefined).length;

  const modeSwitch = (
    <div className="modeswitch" role="radiogroup" aria-label={t.mode.label} title={t.mode.title}>
      <button
        type="button"
        role="radio"
        aria-checked={!kbMode}
        className={`modeswitch__opt${!kbMode ? ' is-on' : ''}`}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setInputMode('pinglish')}
      >
        <span className="modeswitch__abc" aria-hidden="true">Aa</span>
        {t.mode.pinglish}
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={kbMode}
        className={`modeswitch__opt${kbMode ? ' is-on' : ''}`}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setInputMode('keyboard')}
      >
        <KeyboardIcon size={15} />
        {t.mode.keyboard}
      </button>
    </div>
  );

  const copyButton = (disabled: boolean) => (
    <button
      type="button"
      className={`btn btn--primary copy copy--${copied}`}
      onClick={() => void copy()}
      disabled={disabled}
      title="Ctrl+Enter / Alt+C"
    >
      {copied === 'ok' ? t.copied : copied === 'err' ? t.copyError : t.copy}
    </button>
  );

  const Brand = page ? 'div' : 'h1';

  const kbd = (...keys: string[]) =>
    keys.map((k, i) => (
      <span key={k + i}>
        {i > 0 && '+'}
        <kbd>{k}</kbd>
      </span>
    ));

  return (
    <div
      className={`app${page ? ' app--embedded' : ''}`}
      lang={lang}
      dir={langDir}
      style={{ ['--fa-size' as string]: `${settings.fontSize}px` }}
    >
      <header className="topbar">
        {/* Auf Landingpages trägt der statische Hero-Bereich die <h1>. */}
        <Brand className="brand">
          <img src={logoUrl} alt="" width={30} height={30} />
          <span>{APP_NAME}</span>
          <span className="brand__fa fa">{APP_NAME_FA}</span>
          <span className="brand__tag">{t.tagline}</span>
        </Brand>
        <div className="toolbar">
          <OfflineStatus t={t} />
          <button
            ref={menuBtnRef}
            type="button"
            className="btn btn--icon toolbar__toggle"
            aria-expanded={menuOpen}
            aria-controls="settings-menu"
            aria-label={t.settings}
            title={t.settings}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <SettingsIcon size={20} />
          </button>
          {/* Desktop: Teil der Leiste (display: contents); Mobil: Dropdown hinter dem Button */}
          <div
            ref={menuRef}
            id="settings-menu"
            className={`toolbar__menu${menuOpen ? ' is-open' : ''}`}
            onBlur={(e) => {
              const to = e.relatedTarget as Node | null;
              if (to && !menuRef.current?.contains(to) && to !== menuBtnRef.current) setMenuOpen(false);
            }}
          >
            <label className="toggle" title="Alt+N">
              <input type="checkbox" checked={settings.showZwnj} onChange={(e) => update('showZwnj', e.target.checked)} />
              {t.showZwnj}
            </label>
            {!kbMode && (
              <>
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={settings.persianDigits}
                    onChange={(e) => update('persianDigits', e.target.checked)}
                  />
                  {t.persianDigits}
                </label>
                <label className="select">
                  {t.astLabel}
                  <select value={settings.astMode} onChange={(e) => update('astMode', e.target.value as Settings['astMode'])}>
                    <option value="zwnj">رفته‌است</option>
                    <option value="space">رفته است</option>
                  </select>
                </label>
              </>
            )}
            <span className="sizer" role="group" aria-label={t.fontSize} title={t.fontSize}>
              <span className="menu-only" aria-hidden="true">{t.fontSize}</span>
              <button type="button" className="btn btn--ghost btn--small" onClick={() => update('fontSize', Math.max(14, settings.fontSize - 2))}>
                A−
              </button>
              <button type="button" className="btn btn--ghost btn--small" onClick={() => update('fontSize', Math.min(40, settings.fontSize + 2))}>
                A+
              </button>
            </span>
            <label className="select" title={t.language}>
              <span aria-hidden="true">🌐</span>
              <span className="menu-only" aria-hidden="true">{t.language}</span>
              <select aria-label={t.language} value={lang} onChange={(e) => changeLang(e.target.value)}>
                {LANGS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            {!kbMode && (
              <button type="button" className="btn" onClick={() => runFromMenu(() => setDialogOpen(true))} title="Alt+K">
                {t.corrections(store.size)}
              </button>
            )}
            {installEvt && (
              <button type="button" className="btn btn--icon btn--primary" onClick={() => runFromMenu(() => void install())} title={t.installTitle}>
                <InstallIcon />
                {t.install}
              </button>
            )}
            <button type="button" className="btn btn--icon" onClick={() => runFromMenu(() => setGuideOpen(true))} title="F1 / Alt+H">
              <BookIcon />
              {t.help}
            </button>
          </div>
        </div>
      </header>

      {kbMode ? (
        <main className="panes panes--single" dir="ltr">
          <section className="pane" dir={langDir}>
            <div className="pane__head">
              {modeSwitch}
              <span className="muted small">{t.words(faWords)}</span>
              {canTakeOver && (
                <button type="button" className="btn btn--ghost btn--small" onClick={confirmTakeOver} title={t.mode.takeoverTitle}>
                  ↻ {t.mode.takeover}
                </button>
              )}
              <button type="button" className="btn btn--ghost btn--small" onClick={clearAll} title="Alt+L">
                {t.clear}
              </button>
              {copyButton(!faText.trim())}
            </div>
            <textarea
              ref={faRef}
              className={`editor editor--out editor--fa${settings.showZwnj ? ' editor--zwnj' : ''}`}
              dir="rtl"
              lang="fa"
              inputMode="none"
              spellCheck={false}
              autoFocus
              placeholder={t.mode.placeholder}
              value={faDisplay}
              onChange={(e) => setFaText(fromDisplay(e.target.value))}
              onKeyDown={(e) => handlePhysicalKey(e, { insert: faTyping.insert, pulse: faKeys.pulse })}
            />
            <div className="inkb">
              <VirtualKeyboard
                onInput={faTyping.insert}
                onBackspace={faTyping.backspace}
                onEnter={() => faTyping.insert('\n')}
                enter={{ variant: 'newline', title: t.mode.newline }}
                labels={t.kb}
                flash={faKeys.flash}
                onPulse={faKeys.pulse}
                ariaLabel={t.kb.title}
              />
              <p className="kb__tip">{t.mode.tip}</p>
            </div>
          </section>
        </main>
      ) : (
      <main className="panes" dir="ltr">
        <section className="pane" dir={langDir}>
          <div className="pane__head">
            {modeSwitch}
            <button type="button" className="btn btn--ghost btn--small" onClick={clearAll} title="Alt+L">
              {t.clear}
            </button>
          </div>
          <textarea
            ref={inRef}
            className="editor editor--in"
            dir="ltr"
            lang="fa-Latn"
            spellCheck={false}
            autoFocus
            placeholder={t.inputPlaceholder}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setActive({ field: 'in', pos: e.target.selectionStart });
            }}
            onSelect={trackIn}
            onClick={trackIn}
            onKeyUp={trackIn}
          />
        </section>

        <section className="pane" dir={langDir}>
          <div className="pane__head">
            <h2 className="fa">فارسی</h2>
            <span className="muted small">
              {t.words(wordCount)}
              {manualCount ? ` · ${t.manual(manualCount)}` : ''}
            </span>
            {copyButton(!outputText)}
          </div>
          <textarea
            ref={outRef}
            className={`editor editor--out${settings.showZwnj ? ' editor--zwnj' : ''}`}
            dir="rtl"
            lang="fa"
            spellCheck={false}
            value={display}
            onChange={(e) => applyEdit(e.target.value, e.target.selectionStart)}
            onKeyDown={onOutputKeyDown}
            onSelect={trackOut}
            onClick={trackOut}
            onKeyUp={trackOut}
            onBlur={flushLearn}
            placeholder="متن فارسی اینجا ظاهر می‌شود…"
          />
          <CandidateBar
            t={t}
            segment={activeSeg}
            current={activeValue}
            isOverridden={activeIndex >= 0 && overrides[activeIndex] !== undefined}
            options={activeOptions}
            onPick={pickCandidate}
            onReset={resetActive}
            keyboardOpen={kbOpen}
            onToggleKeyboard={() => setKbOpen((o) => !o)}
            stemAvailable={stemAvailable}
            stemOn={stemOn}
            onToggleStem={toggleStem}
          />
          {kbOpen && activeSeg && activeValue !== null && (
            <WordComposer
              t={t}
              src={activeSeg.src}
              initial={activeValue}
              resetKey={`${activeIndex}:${activeSeg.src}`}
              stemAvailable={stemAvailable}
              stemInitial={stemOn}
              onApply={applyKeyboard}
              onClose={closeKeyboard}
            />
          )}
        </section>
      </main>
      )}

      <footer className="help">
        <span>{kbd('Ctrl', 'Enter')} / {kbd('Alt', 'C')} {t.sc.copy}</span>
        <span>{kbd('Alt', 'L')} {t.sc.clear}</span>
        {!kbMode && (
          <>
            <span>{kbd('Alt', '1…9')} {t.sc.pick}</span>
            <span>{kbd('Alt', '0')} {t.sc.latin}</span>
            <span>{kbd('Alt', 'R')} {t.sc.reset}</span>
          </>
        )}
        <span>{kbd('Shift', 'Space')} {t.sc.zwnjInsert}</span>
        <span>{kbd('Alt', 'N')} {t.sc.zwnjShow}</span>
        {!kbMode && (
          <>
            <span>{kbd('Alt', 'K')} {t.sc.corrections}</span>
            <span>{kbd('Alt', 'T')} {t.sc.keyboard}</span>
          </>
        )}
        <span>{kbd('Alt', 'M')} {t.sc.mode}</span>
        <span>{kbd('F1')} {t.sc.help}</span>
        {!kbMode && <span className="muted">{t.sc.backticks}</span>}
        <span className="credit">
          {t.developedBy}{' '}
          <a href={AUTHOR.url} target="_blank" rel="noopener noreferrer">
            {AUTHOR.name}
          </a>
        </span>
      </footer>

      <CorrectionsDialog t={t} dir={langDir} open={dialogOpen} store={store} version={version} onClose={() => setDialogOpen(false)} />
      <GuideDialog t={t} dir={langDir} open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
