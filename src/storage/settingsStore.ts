import type { AstMode } from '../engine';
import type { KeyValueStore } from './kv';

export interface Settings {
  /** Display the ZWNJ in the output field as a visible marker. */
  showZwnj: boolean;
  /** رفته‌است with a ZWNJ, or رفته است with a space. */
  astMode: AstMode;
  persianDigits: boolean;
  fontSize: number;
  /** Two-field Pinglish conversion or the separate direct Persian editor. */
  inputMode: 'pinglish' | 'keyboard';
  /** UI locale. An unset value follows the system language. */
  lang?: string;
  /** Theme preference, including the system default. */
  theme: 'system' | 'light' | 'dark';
}

export const DEFAULT_SETTINGS: Settings = {
  showZwnj: false,
  astMode: 'zwnj',
  persianDigits: true,
  fontSize: 22,
  inputMode: 'pinglish',
  theme: 'system',
};

const SETTINGS_KEY = 'pinglish.settings.v1';
const DRAFT_KEY = 'pinglish.draft.v1';
/** The direct Persian editor has its own draft key. */
const DRAFT_KEY_FA = 'pinglish.draft-fa.v1';

export type DraftKind = 'pinglish' | 'persian';
const draftKey = (kind: DraftKind) => (kind === 'persian' ? DRAFT_KEY_FA : DRAFT_KEY);

export function loadSettings(kv: KeyValueStore): Settings {
  try {
    const raw = kv.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) } : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(kv: KeyValueStore, s: Settings): void {
  kv.setItem(SETTINGS_KEY, JSON.stringify(s));
}

/** Spellings chosen by hand in the Pinglish draft, valid only for exactly this text. */
const CHOICES_KEY = 'pinglish.draft-choices.v1';
type DraftChoice = [start: number, src: string, value: string, merged?: boolean];

export function loadDraftChoices(kv: KeyValueStore, text: string): DraftChoice[] {
  try {
    const saved = JSON.parse(kv.getItem(CHOICES_KEY) ?? 'null') as { text?: unknown; choices?: unknown } | null;
    if (!text || saved?.text !== text || !Array.isArray(saved.choices)) return [];
    return saved.choices.filter((c): c is DraftChoice =>
      Array.isArray(c) && typeof c[0] === 'number' && typeof c[1] === 'string' && typeof c[2] === 'string' && (c[3] === undefined || typeof c[3] === 'boolean'));
  } catch {
    return [];
  }
}

export function saveDraftChoices(kv: KeyValueStore, text: string, choices: DraftChoice[]): void {
  try {
    if (text && choices.length) return kv.setItem(CHOICES_KEY, JSON.stringify({ text, choices }));
  } catch {
    // The storage is full. Without the choices, the draft still converts automatically.
  }
  kv.removeItem(CHOICES_KEY);
}

export function loadDraft(kv: KeyValueStore, kind: DraftKind = 'pinglish'): string {
  return kv.getItem(draftKey(kind)) ?? '';
}

export function saveDraft(kv: KeyValueStore, text: string, kind: DraftKind = 'pinglish'): void {
  if (text) kv.setItem(draftKey(kind), text);
  else kv.removeItem(draftKey(kind));
}
