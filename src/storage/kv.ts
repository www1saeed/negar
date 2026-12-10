/** Minimale Key-Value-Schnittstelle → austauschbar (localStorage, Speicher, Datei via Tauri …). */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function memoryKV(initial: Record<string, string> = {}): KeyValueStore {
  const m = new Map(Object.entries(initial));
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  };
}

/** localStorage, mit Fallback auf Speicher (z. B. wenn Storage blockiert ist). */
export function browserKV(): KeyValueStore {
  try {
    const probe = '__pinglish_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return memoryKV();
  }
}
