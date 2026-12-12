import { CORRECTIONS_STORAGE_KEY, CorrectionsStore } from '../src/storage/correctionsStore';
import { memoryKV } from '../src/storage/kv';
import type { Correction } from './convert';

interface Storage {
  get(key: string): Promise<Record<string, unknown>>;
  set(entries: Record<string, unknown>): Promise<void>;
}

/** Reuse the app's synchronous store within a serialized browser-storage transaction. */
export class ExtensionCorrections {
  private pending = Promise.resolve();

  constructor(private readonly storage: Storage) {}

  async read(): Promise<CorrectionsStore> {
    await this.pending;
    const raw = (await this.storage.get(CORRECTIONS_STORAGE_KEY))[CORRECTIONS_STORAGE_KEY];
    return new CorrectionsStore(memoryKV(typeof raw === 'string' ? { [CORRECTIONS_STORAGE_KEY]: raw } : {}));
  }

  write(correction: Correction, allowed: () => Promise<boolean>): Promise<boolean> {
    const next = this.pending.then(async () => {
      if (!(await allowed())) return false;
      const key = CORRECTIONS_STORAGE_KEY;
      const raw = (await this.storage.get(key))[key];
      const kv = memoryKV(typeof raw === 'string' ? { [key]: raw } : {});
      const store = new CorrectionsStore(kv);
      if (correction.action === 'reset') store.removeKey(correction.key);
      else {
        const { key: word, value, prev, next, base, stem } = correction;
        if (stem === false) store.setStem(word, false);
        store.learn(word, value, { prev, next, base, stem });
      }
      const updated = kv.getItem(key);
      if (updated !== null && updated !== raw) await this.storage.set({ [key]: updated });
      return true;
    });
    this.pending = next.then(() => {}, () => {});
    return next;
  }
}
