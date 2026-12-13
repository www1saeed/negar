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

export function loadDraft(kv: KeyValueStore, kind: DraftKind = 'pinglish'): string {
  return kv.getItem(draftKey(kind)) ?? '';
}

export function saveDraft(kv: KeyValueStore, text: string, kind: DraftKind = 'pinglish'): void {
  if (text) kv.setItem(draftKey(kind), text);
  else kv.removeItem(draftKey(kind));
}
