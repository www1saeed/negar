import type { AstMode } from '../engine';
import type { KeyValueStore } from './kv';

export interface Settings {
  /** نیم‌فاصله im Ausgabefeld als sichtbares Symbol anzeigen. */
  showZwnj: boolean;
  /** رفته‌است (zwnj) oder رفته است (space). */
  astMode: AstMode;
  persianDigits: boolean;
  fontSize: number;
  /** UI-Sprache (fa/en/de/fr/es/it); leer = Systemsprache. */
  lang?: string;
}

export const DEFAULT_SETTINGS: Settings = {
  showZwnj: false,
  astMode: 'zwnj',
  persianDigits: true,
  fontSize: 22,
};

const SETTINGS_KEY = 'pinglish.settings.v1';
const DRAFT_KEY = 'pinglish.draft.v1';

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

export function loadDraft(kv: KeyValueStore): string {
  return kv.getItem(DRAFT_KEY) ?? '';
}

export function saveDraft(kv: KeyValueStore, text: string): void {
  if (text) kv.setItem(DRAFT_KEY, text);
  else kv.removeItem(DRAFT_KEY);
}
