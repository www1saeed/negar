import { useEffect, useMemo, useRef, useState } from 'react';
import { canonical, convertText, normalizePersian } from '../engine';
import { entryId, type CorrectionEntry, type CorrectionsStore } from '../storage/correctionsStore';
import type { Dict } from './i18n';
import { ScopePanel } from './ScopePanel';

/** Canonical key of typed Pinglish, joined as the engine does for word groups (dafe ye → dafeye). */
const toKey = (src: string) => src.trim().split(/[\s\-_]+/).map(canonical).join('');

/** Does the converter treat this text as one word with this key (dafe ye, but not salam khubi)? */
function isOneWord(src: string, key: string): boolean {
  const segments = convertText(src.trim()).filter((s) => s.src);
  return !!key && segments.length === 1 && segments[0].key === key;
}

/** Create a correction or edit a saved one. The context of an entry stays fixed. */
function EntryEditor({ t, store, entry, onClose }: { t: Dict; store: CorrectionsStore; entry: CorrectionEntry | null; onClose: () => void }) {
  const [src, setSrc] = useState(entry?.key ?? '');
  const [value, setValue] = useState(entry?.value ?? '');
  const contextual = !!(entry?.prev || entry?.next);
  // A stored key is final. Canonicalizing it again could change it (tup ha: tupha → tufa).
  const key = entry ? entry.key : toKey(src);
  const valid = !!entry || isOneWord(src, key);
  const clean = normalizePersian(value).trim();
  const taken = !entry && !!key && store.entriesFor(key).some((e) => !e.prev && !e.next);

  return (
    <div className="entry" role="group" aria-label={entry ? t.dlg.edit : t.dlg.add}>
      <div className="entry__fields">
        <label>
          {t.dlg.colKey}
          <input dir="ltr" value={src} readOnly={!!entry} autoFocus={!entry} autoCapitalize="off" autoComplete="off" spellCheck={false} onChange={(e) => setSrc(e.target.value)} />
        </label>
        <label>
          {t.dlg.colPersian}
          <input dir="rtl" lang="fa" className="fa" value={value} autoFocus={!!entry} autoComplete="off" spellCheck={false} onChange={(e) => setValue(e.target.value)} />
        </label>
      </div>
      {!valid && !!src.trim() && <p className="scope__hint" role="status">{t.dlg.badKey}</p>}
      {taken && <p className="scope__hint">{t.dlg.exists}</p>}
      {contextual ? (
        <div className="scope__row">
          <button type="button" className="btn btn--primary" disabled={!clean} onClick={() => {
            store.setValue(entryId(entry!.key, entry!.prev, entry!.next), clean);
            onClose();
          }}>
            {t.scope.save}
          </button>
          <button type="button" className="btn btn--ghost" onClick={onClose}>{t.kb.close}</button>
        </div>
      ) : (
        <ScopePanel
          key={key}
          t={t}
          store={store}
          correctionKey={key}
          value={valid ? clean : ''}
          single={!/[\s\-_]/.test(src.trim())}
          text=""
          onSave={(scope, part) => {
            store.setScope(key, clean, scope, {}, { ...part, partOnly: entry?.partOnly });
            onClose();
          }}
          onClose={onClose}
        />
      )}
    </div>
  );
}

interface Props {
  t: Dict;
  dir: 'rtl' | 'ltr';
  open: boolean;
  store: CorrectionsStore;
  version: number;
  onClose: () => void;
}

export function CorrectionsDialog({ t, dir, open, store, version, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState('');
  const [message, setMessage] = useState('');
  /** Entry being edited, or 'new'. */
  const [editing, setEditing] = useState<CorrectionEntry | 'new' | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    if (!open) setEditing(null);
  }, [open]);

  const entries = useMemo(() => store.list(), [store, version]);
  const shown = entries.filter((e) => {
    const f = filter.trim().toLowerCase();
    return !f || e.key.includes(f) || e.value.includes(filter.trim()) || (e.prev ?? '').includes(f) || (e.next ?? '').includes(f);
  });

  const doExport = () => {
    const blob = new Blob([store.exportJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `negar-corrections-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const doImport = async (file: File) => {
    try {
      const n = store.importJSON(await file.text(), 'merge');
      setMessage(t.dlg.imported(n));
    } catch (err) {
      setMessage(t.dlg.importFailed((err as Error).message));
    }
  };

  const doReset = () => {
    if (window.confirm(t.dlg.confirmReset(entries.length))) {
      store.clear();
      setMessage(t.dlg.resetDone);
    }
  };

  return (
    <dialog ref={ref} dir={dir} className="dialog" onClose={onClose} onCancel={onClose}>
      <header className="dialog__head">
        <h2>{t.dlg.title(entries.length)}</h2>
        <button type="button" className="btn btn--ghost" onClick={onClose} aria-label={t.dlg.close}>
          ✕
        </button>
      </header>
      <div className="dialog__tools">
        <input
          className="search"
          placeholder={t.dlg.search}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <button type="button" className="btn btn--primary" onClick={() => setEditing('new')}>
          + {t.dlg.add}
        </button>
        <button type="button" className="btn" onClick={doExport} disabled={!entries.length}>
          {t.dlg.exportJson}
        </button>
        <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
          {t.dlg.importJson}
        </button>
        <button type="button" className="btn btn--danger" onClick={doReset} disabled={!entries.length}>
          {t.dlg.resetAll}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void doImport(f);
            e.target.value = '';
          }}
        />
      </div>
      {message && <p className="dialog__msg">{message}</p>}
      {editing && (editing === 'new' || entries.some((e) => entryId(e.key, e.prev, e.next) === entryId(editing.key, editing.prev, editing.next))) && (
        <EntryEditor
          key={editing === 'new' ? 'new' : entryId(editing.key, editing.prev, editing.next)}
          t={t}
          store={store}
          entry={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      <div className="dialog__body">
        {shown.length === 0 ? (
          <p className="muted">
            {entries.length ? t.dlg.noHits : t.dlg.empty}
          </p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{t.dlg.colKey}</th>
                <th>{t.dlg.colContext}</th>
                <th>{t.dlg.colPersian}</th>
                <th>{t.scope.part}</th>
                <th>{t.dlg.colChanged}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {shown.map((e) => (
                <tr key={entryId(e.key, e.prev, e.next)}>
                  <td dir="ltr">
                    <code>{e.key}</code>
                  </td>
                  <td dir="ltr" className="muted">
                    {e.prev && e.next ? (
                      <>
                        <code>{e.prev}</code> … <code>{e.next}</code>
                      </>
                    ) : e.prev ? (
                      <>
                        <code>{e.prev}</code> …
                      </>
                    ) : e.next ? (
                      <>
                        … <code>{e.next}</code>
                      </>
                    ) : (
                      t.dlg.global
                    )}
                  </td>
                  <td dir="rtl" className="fa">
                    {e.value}
                  </td>
                  <td>
                    {[e.stem && t.scope.start, e.middle && t.scope.middle, e.end && t.scope.end].filter(Boolean).join(' · ')}
                  </td>
                  <td className="muted">{new Date(e.updatedAt).toLocaleString(document.documentElement.lang || undefined)}</td>
                  <td className="table__actions">
                    <button type="button" className="btn btn--ghost btn--small" aria-label={`${t.dlg.edit}: ${e.key}`} onClick={() => setEditing(e)}>
                      {t.dlg.edit}
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--small"
                      onClick={() => store.remove(entryId(e.key, e.prev, e.next))}
                      title={t.dlg.del}
                    >
                      {t.dlg.del}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </dialog>
  );
}
