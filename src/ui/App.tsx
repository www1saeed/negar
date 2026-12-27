import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  carryOverrides,
  normalizeChars,
  normalizePersian,
  visibleOverrides,
  segmentAt,
  segmentsToText,
  ZWNJ,
  type LearnEvent,
  type Overrides,
  type Segment,
} from '../engine';
import { createLineConverter } from '../engine/lineConverter';
import { loadLeipzigPairs } from '../engine/leipzigPairs';
import { CorrectionsStore, type PartOptions, type Scope } from '../storage/correctionsStore';
import { browserKV } from '../storage/kv';
import { loadDraft, loadDraftChoices, loadSettings, saveDraft, saveDraftChoices, saveSettings, type Settings } from '../storage/settingsStore';
import { CandidateBar, ltr } from './CandidateBar';
import { choicesAt, followChoices, packChoices, separatorsToRestore, spacesToRestore, unpackChoices, type OvState, type Places } from './chosenSpellings';
import { outputOffset, useFollowCaret } from './followCaret';
import { hasContent, OutputEdits, PAUSE_MS } from './outputEdits';
import { SplitHistory } from './splitHistory';
import { CorrectionsDialog } from './CorrectionsDialog';
import { GuideDialog } from './GuideDialog';
import { handlePhysicalKey, useKeyFlash, useTextInsertion, VirtualKeyboard } from './keyboard';
import { ScopePanel } from './ScopePanel';
import { WordComposer } from './WordComposer';
import { AboutDialog } from './AboutDialog';
import { BookIcon, CorrectionsIcon, InfoIcon, InstallIcon, KeyboardIcon, SettingsIcon } from './icons';
import { SettingsDialog } from './SettingsDialog';
import { langSwitchUrl } from './langUrl';
import { OfflineStatus } from './OfflineStatus';
import { APP_NAME, APP_NAME_FA, AUTHOR, DICT, detectLang, LANGS, type Lang } from './i18n';
import logoUrl from './logo.svg';

/** Visible ZWNJ placeholder that preserves caret offsets. */
const ZWNJ_VISIBLE = '·';
const NOTICE_MS = 8000;

/** A word changed by a learning step. */
interface UndoWord {
  /** For a word that was deleted: its segment, the separators that returned with it as shown now and before, and whether no other word had this context. */
  deleted?: { at: number; separators: { at: number; shown?: string; before: string }[]; unique: boolean };
  key: string;
  prevKey?: string;
  nextKey?: string;
  /** The value this step gave the word. Undefined after a reset to the computed value. */
  value?: string;
  /** The manual output value to put back. */
  restore?: string;
}
/** Word and context ID for queued learning events. */
const learnId = (key: string, prev?: string, next?: string) => `${prev ?? ''}\u241f${key}\u241f${next ?? ''}`;

const kv = browserKV();
const store = new CorrectionsStore(kv);

/** Optional draft in the URL fragment, such as #lang=en&text=salam. */
const hashParams = new URLSearchParams(typeof location !== 'undefined' ? location.hash.slice(1) : '');

/** Chromium install prompt event, absent from lib.dom. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * The root and localized pages supply their own title, language and metadata.
 * Keep those values when mounting the app on a static page.
 */
const staticHead = typeof document !== 'undefined' && !!document.documentElement.dataset.page;

export interface AppProps {
  /** Fixed locale when mounted on a localized landing page. */
  page?: { lang: Lang };
}

const inContext = (s: Segment, shown?: string) => ({ key: s.key ?? '', prev: s.prevKey, next: s.nextKey, base: s.base, shown: shown ?? s.auto });

export function App({ page }: AppProps = {}) {
  const [settings, setSettings] = useState<Settings>(() => {
    const s = loadSettings(kv);
    const lang = hashParams.get('lang');
    return lang ? { ...s, lang } : s;
  });
  const [input, setInput] = useState(() => hashParams.get('text') ?? loadDraft(kv));
  /** Independent draft for the direct Persian keyboard mode. */
  const [faText, setFaText] = useState(() => loadDraft(kv, 'persian'));
  const [ovState, setOvState] = useState<OvState>({ segs: [], ov: [] });
  const [active, setActive] = useState<{ field: 'in' | 'out'; pos: number }>({ field: 'in', pos: 0 });
  const [copied, setCopied] = useState<'idle' | 'ok' | 'err'>('idle');
  const [scopeOpen, setScopeOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [kbOpen, setKbOpen] = useState(false);
  const [installEvt, setInstallEvt] = useState<InstallPromptEvent | null>(null);
  // Becomes true once the lazily loaded Leipzig word pairs are available (#37).
  const [morePairs, setMorePairs] = useState(false);
  /** Last learning step, shown until it times out or is undone. */
  const [notice, setNotice] = useState<{ text: string; undo: () => void } | null>(null);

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
  const outputEdits = useRef(new OutputEdits());
  const learnTimer = useRef<number | undefined>(undefined);

  // Persist settings and drafts.
  useEffect(() => saveSettings(kv, settings), [settings]);
  // On iOS, the virtual keyboard shrinks only the visual viewport.
  // Track its height so the fields and suggestions remain reachable.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    const sync = () => {
      const open = window.innerHeight - vv.height > 120;
      root.classList.toggle('kb-open', open);
      if (open) root.style.setProperty('--vvh', `${Math.round(vv.height)}px`);
      else root.style.removeProperty('--vvh');
    };
    sync();
    vv.addEventListener('resize', sync);
    return () => {
      vv.removeEventListener('resize', sync);
      root.classList.remove('kb-open');
      root.style.removeProperty('--vvh');
    };
  }, []);

  // The system theme follows prefers-color-scheme.
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = settings.theme;
  }, [settings.theme]);
  useEffect(() => {
    const t = window.setTimeout(() => saveDraft(kv, input), 300);
    return () => window.clearTimeout(t);
  }, [input]);
  useEffect(() => {
    const t = window.setTimeout(() => saveDraft(kv, faText, 'persian'), 300);
    return () => window.clearTimeout(t);
  }, [faText]);

  // --- Pipeline ---------------------------------------------------------------
  useEffect(() => {
    let live = true;
    loadLeipzigPairs().then((ok) => { if (live && ok) setMorePairs(true); }, () => {});
    return () => { live = false; };
  }, []);
  const convertInput = useMemo(
    () => createLineConverter({
      lookup: store.lookup,
      stems: store.stems(),
      parts: store.parts(),
      astMode: settings.astMode,
      persianDigits: settings.persianDigits,
    }),
    // Discard cached lines whenever learned corrections, conversion settings or word pairs change.
    [version, settings.astMode, settings.persianDigits, morePairs],
  );
  const segments = useMemo(() => convertInput(input), [convertInput, input]);

  const lastPlaces = useRef<{ state: OvState; places: Places } | null>(null);
  const places = useMemo(
    () => followChoices(ovState, lastPlaces.current?.state === ovState ? lastPlaces.current.places : null, segments),
    [ovState, segments],
  );
  useLayoutEffect(() => {
    lastPlaces.current = { state: ovState, places };
  }, [ovState, places]);
  /** Every chosen spelling, even while it matches the automatic output because it was learned. */
  const chosen = useMemo(() => choicesAt(ovState, places), [ovState, places]);
  const overrides = useMemo(() => visibleOverrides(segments, chosen), [segments, chosen]);
  // Restore the choices of the draft before they are saved again.
  const restored = useRef(false);
  useLayoutEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const saved = loadDraftChoices(kv, input);
    for (const [, src, value, merged] of saved) if (merged !== undefined) outputEdits.current.remember(src, value, merged);
    if (saved.length) setOvState({ segs: segments, ov: unpackChoices(segments, saved) });
  }, [input, segments]);
  const saveChoices = useCallback(() => saveDraftChoices(kv, input, packChoices(segments, chosen, (i) => outputEdits.current.isMerged(i))), [input, segments, chosen]);
  useEffect(() => {
    const timer = window.setTimeout(saveChoices, 300);
    // Choices only fit their draft, so save both before the page closes.
    const saveNow = () => {
      saveChoices();
      saveDraft(kv, input);
    };
    window.addEventListener('beforeunload', saveNow);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('beforeunload', saveNow);
    };
  }, [saveChoices, input]);
  // Changing a correction in the list also changes the words that only repeat it.
  const beforeDialog = useRef({ version, segments, chosen, overrides });
  useLayoutEffect(() => {
    const before = beforeDialog.current;
    beforeDialog.current = { version, segments, chosen, overrides };
    if (!dialogOpen || before.version === version) return;
    const released = (i: number) => before.chosen[i] !== undefined && before.overrides[i] === undefined &&
      before.segments[i]?.auto !== segments[i].auto;
    if (segments.some((_, i) => released(i)) || places.paused.some((o) => o !== undefined)) setOvState({ segs: segments, ov: chosen.map((v, i) => (released(i) ? undefined : v)) });
  }, [dialogOpen, version, segments, chosen, overrides, places]);

  const outputText = useMemo(() => segmentsToText(segments, overrides), [segments, overrides]);
  const display = settings.showZwnj ? outputText.replaceAll(ZWNJ, ZWNJ_VISIBLE) : outputText;

  // Restore the caret after the controlled field renders.
  useLayoutEffect(() => {
    const pos = pendingSelection.current;
    if (pos !== null && outRef.current) {
      outRef.current.setSelectionRange(pos, pos);
      pendingSelection.current = null;
    }
  });

  useFollowCaret(outRef, active.field === 'in' ? outputOffset(segments, overrides, active.pos) : null, display);

  const shown = useRef({ segs: segments, ov: overrides, chosen });
  shown.current = { segs: segments, ov: overrides, chosen };

  /** Where the word of the last undo step is now, if it had been deleted. */
  const undoPlace = useRef<{ segs: Segment[]; marks: (true | undefined)[] }>({ segs: [], marks: [] });
  useLayoutEffect(() => {
    const { segs, marks } = undoPlace.current;
    if (marks.includes(true)) undoPlace.current = { segs: segments, marks: carryOverrides(segs, marks, segments) };
  }, [segments]);

  /** Say whether a chosen spelling was saved or an earlier correction was dropped. */
  const learningNotice = useCallback((key: string, src: string, value: string) => {
    const left = store.entriesFor(key);
    if (left.some((e) => e.value === normalizePersian(value) && !e.partOnly)) return t.notice.learned(ltr(src), value);
    return (left.length ? t.notice.forgottenHere : t.notice.forgottenAll)(ltr(src));
  }, [t]);

  /**
   * Run a change to saved corrections and offer to undo it. In the output, undo only touches the
   * given words, and only while they still show the value from this step.
   */
  const withUndo = useCallback((words: UndoWord[], change: () => string | undefined) => {
    const saved = [...new Set(words.map((w) => w.key))].map((key) => [key, store.entriesFor(key)] as const);
    const before = store.getVersion();
    const { segs } = shown.current;
    const text = change();
    if (!text || store.getVersion() === before) return;
    undoPlace.current = { segs, marks: segs.map((_, i) => (words.some((w) => w.deleted?.at === i) ? true : undefined)) };
    setNotice({
      text,
      undo: () => {
        const { segs, ov, chosen } = shown.current;
        const restored = segs.map((_, i) => chosen[i]);
        const isAt = (w: UndoWord, s?: Segment) => s?.key === w.key && s.prevKey === w.prevKey && s.nextKey === w.nextKey;
        // Other words may look the same, so only touch the one followed since. A retyped word is found by its context.
        const findDeleted = (w: UndoWord) => {
          const at = undoPlace.current.marks.indexOf(true);
          if (at >= 0 && isAt(w, segs[at])) return at;
          return w.deleted!.unique ? segs.findIndex((s) => isAt(w, s)) : -1;
        };
        segs.forEach((s, i) => {
          const word = words.find((w) => isAt(w, s));
          if (word?.deleted && findDeleted(word) !== i) return;
          if (word && (word.value === undefined ? ov[i] === undefined : (ov[i] ?? s.auto) === word.value)) {
            restored[i] = word.restore;
            for (const { at, shown, before } of word.deleted?.separators ?? []) {
              const j = at + i - word.deleted!.at;
              if (segs[j] && !hasContent(segs[j]) && restored[j] === shown) restored[j] = before;
            }
          }
        });
        for (const [key, entries] of saved) {
          for (const [id, ev] of pendingLearn.current) if (ev.key === key) pendingLearn.current.delete(id);
          store.restoreKey(key, entries);
        }
        setOvState({ segs, ov: restored });
        setNotice(null);
      },
    });
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Debounce learning so interim spelling edits are discarded.
  const flushLearn = useCallback(() => {
    window.clearTimeout(learnTimer.current);
    const events = [...pendingLearn.current.values()];
    pendingLearn.current.clear();
    if (!events.length) return;
    withUndo(events.map((ev) => ({ ...ev, restore: ev.value })), () => {
      for (const ev of events) store.learn(ev.key, ev.value, { prev: ev.prevKey, next: ev.nextKey, base: ev.base });
      const last = events[events.length - 1];
      return learningNotice(last.key, last.src, last.value);
    });
  }, [withUndo, learningNotice]);

  const queueLearn = useCallback(
    (events: LearnEvent[]) => {
      if (!events.length) return;
      for (const ev of events) pendingLearn.current.set(learnId(ev.key, ev.prevKey, ev.nextKey), ev);
      window.clearTimeout(learnTimer.current);
      learnTimer.current = window.setTimeout(flushLearn, PAUSE_MS);
    },
    [flushLearn],
  );

  useEffect(() => {
    window.addEventListener('beforeunload', flushLearn);
    return () => {
      window.removeEventListener('beforeunload', flushLearn);
      flushLearn(); // Leave no timer behind that saves after the app is gone.
    };
  }, [flushLearn]);

  useLayoutEffect(() => outputEdits.current.follow(segments, overrides), [segments, overrides]);
  // Editable Persian output.
  const applyEdit = useCallback(
    (raw: string, caret: number) => {
      let next = normalizeChars(raw); // This preserves offsets (ي→ی, ك→ک).
      if (settings.showZwnj) next = next.replaceAll(ZWNJ_VISIBLE, ZWNJ);
      const res = outputEdits.current.apply(segments, overrides, outputText, next, caret);
      const touched = new Set(res.touched);
      setOvState({ segs: segments, ov: res.overrides.map((v, i) => (touched.has(i) ? v : chosen[i])) });
      pendingSelection.current = caret;
      // Drop intermediate corrections for these words.
      for (const s of [...res.touched.map((i) => segments[i]), ...res.replaced]) {
        if (s.key) pendingLearn.current.delete(learnId(s.key, s.prevKey, s.nextKey));
      }
      queueLearn(res.learn);
    },
    [segments, overrides, chosen, outputText, settings.showZwnj, queueLearn],
  );

  const activeIndex = useMemo(() => {
    if (active.field === 'out') return segmentAt(segments, overrides, active.pos);
    // Find the segment at the Pinglish caret by source offset.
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
    // The original Latin spelling has its own button (Alt+0).
    return [...new Set(list.filter((v) => v && v !== activeSeg.latin))].slice(0, 9);
  }, [activeSeg, activeIndex, overrides]);

  const segmentStart = (idx: number, ov: Overrides) => {
    let acc = 0;
    for (let i = 0; i < idx; i++) acc += (ov[i] ?? segments[i].auto).length;
    return acc;
  };

  /** Chosen spellings with a new one for the active word. Words with the same neighbours follow the saved correction. */
  const withActive = useCallback((value: string | undefined): { ov: Overrides; deleted?: UndoWord['deleted'] } => {
    const ov = segments.map((s, i) => {
      if (i === activeIndex) return value;
      const twin = s.key && s.key === activeSeg?.key && s.prevKey === activeSeg.prevKey && s.nextKey === activeSeg.nextKey;
      return twin ? overrides[i] : chosen[i];
    });
    if (chosen[activeIndex] !== '') return { ov };
    const isActive = (word: number) => word === activeIndex;
    const returned = [
      ...[...separatorsToRestore(segments, ov, isActive)].map((at) => ({ at, shown: undefined })),
      ...[...spacesToRestore(segments, ov, isActive)].map(([at, shown]) => ({ at, shown })),
    ];
    const separators = returned.map((s) => ({ ...s, before: ov[s.at]! }));
    for (const { at, shown } of separators) ov[at] = shown;
    const same = segments.filter((s) => s.key === activeSeg?.key && s.prevKey === activeSeg?.prevKey && s.nextKey === activeSeg?.nextKey);
    return { ov, deleted: { at: activeIndex, separators, unique: same.length === 1 } };
  }, [segments, activeIndex, activeSeg, overrides, chosen]);

  const pickCandidate = useCallback(
    (value: string, save?: () => void) => {
      if (!activeSeg || activeIndex < 0) return;
      const { ov, deleted } = withActive(value === activeSeg.auto && !save ? undefined : value);
      setOvState({ segs: segments, ov });
      if (activeSeg.key) {
        pendingLearn.current.delete(learnId(activeSeg.key, activeSeg.prevKey, activeSeg.nextKey));
        const { key, prevKey: prev, nextKey: next, base, src } = activeSeg;
        withUndo([{ key, prevKey: prev, nextKey: next, value, restore: chosen[activeIndex], deleted }], () => {
          const hadPart = store.parts().has(key);
          if (save) save();
          else store.learn(key, value, { prev, next, base });
          const text = learningNotice(key, src, value);
          return hadPart && !store.parts().has(key) ? `${text} – ${t.notice.partRemoved}` : text;
        });
      }
      if (active.field === 'out') {
        const pos = segmentStart(activeIndex, ov) + value.length;
        pendingSelection.current = pos;
        setActive({ field: 'out', pos });
      }
    },
    [activeSeg, activeIndex, segments, chosen, withActive, active.field, withUndo, learningNotice, t],
  );

  const splits = useRef(new SplitHistory(store));
  useEffect(() => {
    if (!input.trim()) splits.current.clear(); // A new text starts here.
    splits.current.track(segments.map((s, i) => inContext(s, overrides[i])));
  }, [input, segments, overrides]);
  const respace = useCallback((value: string, split: boolean) => {
    if (!activeSeg?.key || activeValue === null) return pickCandidate(value);
    const word = inContext(activeSeg);
    const words = segments.map((s, i) => inContext(s, overrides[i]));
    if (split) {
      flushLearn(); // Include a spelling typed just before.
      return splits.current.split(word, activeValue, value, words, () => pickCandidate(value));
    }
    const joined = splits.current.join(word, activeValue, words);
    pickCandidate(joined?.value ?? value, joined?.save);
  }, [activeSeg, activeValue, segments, overrides, flushLearn, pickCandidate]);

  const resetActive = useCallback(() => {
    if (!activeSeg || activeIndex < 0) return;
    const { ov, deleted } = withActive(undefined);
    if (activeSeg.key) {
      pendingLearn.current.delete(learnId(activeSeg.key, activeSeg.prevKey, activeSeg.nextKey));
      const { key, prevKey, nextKey, src } = activeSeg;
      withUndo([{ key, prevKey, nextKey, restore: chosen[activeIndex], deleted }], () => {
        const scope = store.forget(key, prevKey, nextKey);
        if (!scope) return undefined;
        const { forgottenHere, forgottenAll, forgottenGeneral } = t.notice;
        return (!store.entriesFor(key).length ? forgottenAll : scope === 'context' ? forgottenHere : forgottenGeneral)(ltr(src));
      });
    }
    setOvState({ segs: segments, ov });
    if (active.field === 'out') {
      const pos = segmentStart(activeIndex, ov) + activeSeg.base.length;
      pendingSelection.current = pos;
      setActive({ field: 'out', pos });
    }
  }, [activeSeg, activeIndex, segments, chosen, withActive, active.field, withUndo, t]);

  /** Save the active spelling for the chosen scope. */
  const saveScope = useCallback((scope: Scope, part: PartOptions) => {
    if (!activeSeg?.key || activeValue === null) return;
    flushLearn(); // Save the current correction before changing its scope.
    const { key, prevKey, nextKey, src } = activeSeg;
    withUndo([{ key, prevKey, nextKey, value: activeValue, restore: chosen[activeIndex] }], () => {
      store.setScope(key, activeValue, scope, { prev: prevKey, next: nextKey }, part);
      return `${t.notice.learned(ltr(src), activeValue)} (${t.scope[scope]})`;
    });
    setScopeOpen(false);
  }, [activeSeg, activeIndex, activeValue, chosen, flushLearn, withUndo, t]);

  const closeKeyboard = useCallback(() => {
    setKbOpen(false);
    (active.field === 'out' ? outRef : inRef).current?.focus({ preventScroll: true });
  }, [active.field]);

  const toggleKeyboard = useCallback(() => {
    if (kbOpen) closeKeyboard();
    else if (activeSeg) setKbOpen(true);
  }, [kbOpen, closeKeyboard, activeSeg]);

  /** Apply the on-screen spelling, learn it, and restore focus. */
  const applyKeyboard = useCallback(
    (value: string) => {
      pickCandidate(value);
      closeKeyboard();
    },
    [pickCandidate, closeKeyboard],
  );

  // Editor actions.
  const kbMode = settings.inputMode === 'keyboard';

  const copy = useCallback(async () => {
    flushLearn();
    const text = normalizePersian(kbMode ? faText : outputText); // Copy the actual Unicode text, including ZWNJ.
    try {
      await navigator.clipboard.writeText(text);
      setCopied('ok');
    } catch {
      // Fallback when the Clipboard API is unavailable.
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

  /** Navigate to the corresponding landing page when changing its language. */
  const changeLang = (code: string) => {
    if (!page) return update('lang', code);
    flushLearn();
    saveSettings(kv, { ...settings, lang: code });
    saveDraft(kv, input);
    saveChoices();
    saveDraft(kv, faText, 'persian');
    location.assign(langSwitchUrl(code, location.hash));
  };

  // Direct Persian editor.
  // Keep the Pinglish input and output separate from the Persian draft.
  // Copy the conversion on mode switch when it will preserve manual edits.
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
        // Refresh an empty draft or an unedited copy of the previous conversion.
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

  /** Replace the Persian draft, with confirmation if it has manual edits. */
  const canTakeOver = kbMode && !!convertedFa && convertedFa !== faText;
  const confirmTakeOver = () => {
    const edited = faText.trim() && faText !== takenOver.current;
    if (!edited || window.confirm(t.mode.confirmTakeover)) takeOver();
  };

  // Preserve caret offsets when showing a visible ZWNJ.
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

  // Keyboard shortcuts.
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
        ...(kbMode ? {} : { KeyR: resetActive, KeyT: toggleKeyboard }),
        KeyN: () => setSettings((s) => ({ ...s, showZwnj: !s.showZwnj })),
        ...(kbMode ? {} : { KeyK: () => setDialogOpen((o) => !o) }),
        KeyH: () => setGuideOpen((o) => !o),
        KeyS: () => setPrefsOpen((o) => !o),
        KeyM: toggleInputMode,
      };
      const fn = actions[e.code];
      if (fn) {
        e.preventDefault();
        if (e.code === 'KeyT' && e.repeat) return;
        fn();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [copy, clearAll, resetActive, pickCandidate, activeOptions, activeSeg, toggleInputMode, toggleKeyboard, kbMode]);

  const onOutputKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Shift+Space inserts a ZWNJ as on the standard Persian layout.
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

  // Include words entered directly in Persian in the word count.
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
          {lang === 'fa' ? <span className="brand__fa fa">{APP_NAME_FA}</span> : <span>{APP_NAME}</span>}
          <span className="brand__tag">{t.tagline}</span>
        </Brand>
        <div className="toolbar">
          <OfflineStatus t={t} />
          <label className="select toolbar__lang" title={t.language}>
            <span aria-hidden="true">🌐</span>
            <select aria-label={t.language} value={lang} onChange={(e) => changeLang(e.target.value)}>
              {LANGS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          {installEvt && (
            <button type="button" className="btn btn--icon btn--primary toolbar__install" onClick={() => void install()} title={t.installTitle} aria-label={t.install}>
              <InstallIcon />
              <span className="toolbar__label">{t.install}</span>
            </button>
          )}
          <button type="button" className="btn btn--icon toolbar__btn" onClick={() => setGuideOpen(true)} title={`${t.help} (F1 / Alt+H)`} aria-label={t.help}>
            <BookIcon size={18} />
            <span className="toolbar__label">{t.help}</span>
          </button>
          <button type="button" className="btn btn--icon toolbar__btn" onClick={() => setDialogOpen(true)} title={`${t.dlg.title(store.list().length)} (Alt+K)`} aria-label={t.dlg.title(store.list().length)}>
            <CorrectionsIcon size={18} />
          </button>
          <button type="button" className="btn btn--icon toolbar__btn" onClick={() => setAboutOpen(true)} title={t.about.title} aria-label={t.about.title}>
            <InfoIcon size={18} />
          </button>
          <button type="button" className="btn btn--icon toolbar__btn" onClick={() => setPrefsOpen(true)} title={`${t.prefs.title} (Alt+S)`} aria-label={t.prefs.title}>
            <SettingsIcon size={18} />
          </button>
        </div>
      </header>

      {kbMode ? (
        <main className="panes panes--single" dir="ltr">
          <section className="pane" dir={langDir}>
            <div className="pane__head pane__head--keyboard">
              {modeSwitch}
              <div className="pane__actions">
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
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            enterKeyHint="enter"
            autoFocus
            placeholder={t.inputPlaceholder}
            value={input}
            onFocus={() => setKbOpen(false)}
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
            onFocus={() => setKbOpen(false)}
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
            onPick={(value) => pickCandidate(value)}
            saved={activeSeg?.key ? [store.lookup(activeSeg.key, activeSeg.prevKey, activeSeg.nextKey), store.lookup(activeSeg.key)] : []}
            onRespace={respace}
            onReset={resetActive}
            keyboardOpen={kbOpen}
            onToggleKeyboard={toggleKeyboard}
            scopeOpen={scopeOpen}
            onToggleScope={() => setScopeOpen((o) => !o)}
          />
          {scopeOpen && activeSeg?.key && activeValue !== null && (
            <ScopePanel
              key={`${activeIndex}:${activeSeg.key}:${activeValue}`}
              t={t}
              store={store}
              correctionKey={activeSeg.key}
              value={activeValue}
              prev={activeSeg.prevKey}
              next={activeSeg.nextKey}
              single={!/[\s\-_]/.test(activeSeg.src.trim())}
              text={input}
              onSave={saveScope}
              onClose={() => setScopeOpen(false)}
            />
          )}
          <div className="notice" role="status">
            {notice && (
              <>
                <span className="notice__text">{notice.text}</span>
                <button type="button" className="btn btn--ghost btn--small" onMouseDown={(e) => e.preventDefault()} onClick={notice.undo}>
                  {t.notice.undo}
                </button>
              </>
            )}
          </div>
          {kbOpen && activeSeg && activeValue !== null && (
            <WordComposer
              t={t}
              src={activeSeg.src}
              initial={activeValue}
              resetKey={`${activeIndex}:${activeSeg.src}`}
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
      <AboutDialog t={t} lang={lang} dir={langDir} open={aboutOpen} onClose={() => setAboutOpen(false)} />
      <SettingsDialog
        t={t}
        dir={langDir}
        open={prefsOpen}
        onClose={() => setPrefsOpen(false)}
        settings={settings}
        update={update}
        lang={lang}
        onLang={changeLang}
        corrections={store.size}
        onCorrections={() => {
          // Close Settings first so it can return focus to the visible toolbar button
          // before the Corrections dialog takes focus.
          setPrefsOpen(false);
          window.setTimeout(() => setDialogOpen(true), 0);
        }}
        onInstall={installEvt ? () => void install() : undefined}
      />
    </div>
  );
}
