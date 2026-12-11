import { useEffect, useMemo, useRef, useState } from 'react';
import { entryId, type CorrectionsStore } from '../storage/correctionsStore';
import type { Dict } from './i18n';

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

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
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
                <th title={t.dlg.stemTitle}>{t.dlg.colStem}</th>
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
                    {!e.prev && !e.next && (
                      <input
                        type="checkbox"
                        checked={e.stem === true}
                        onChange={(ev) => store.setStem(e.key, ev.target.checked)}
                        title={t.dlg.stemTitle}
                        aria-label={`${t.dlg.colStem}: ${e.key}`}
                      />
                    )}
                  </td>
                  <td className="muted">{new Date(e.updatedAt).toLocaleString(document.documentElement.lang || undefined)}</td>
                  <td>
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
