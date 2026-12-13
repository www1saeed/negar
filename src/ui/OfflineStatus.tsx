import { useSyncExternalStore } from 'react';
import type { Dict } from './i18n';
import { applyUpdate, pwaStore } from './pwa';

/**
 * Compact status in the web toolbar.
 * - Offline when the network is unavailable.
 * - Ready offline when the application is cached.
 * - Update when a new version is waiting. Clicking it reloads the app.
 * The standalone HTML and dev server omit this indicator.
 */
export function OfflineStatus({ t }: { t: Dict }) {
  const s = useSyncExternalStore(pwaStore.subscribe, pwaStore.getSnapshot, pwaStore.getSnapshot);
  if (!s.supported) return null;

  if (s.updateReady && s.online)
    return (
      <button type="button" className="btn btn--small status status--update" onClick={applyUpdate} title={t.pwa.updateTitle}>
        ↻ {t.pwa.update}
      </button>
    );
  if (!s.online)
    return (
      <span className="status status--offline" role="status" title={s.offlineReady ? t.pwa.offlineTitle : t.pwa.offlineNotReady}>
        <span className="status__dot" aria-hidden="true" />
        {t.pwa.offline}
      </span>
    );
  if (s.offlineReady)
    return (
      <span className="status status--ready" role="status" title={t.pwa.readyTitle}>
        <span className="status__dot" aria-hidden="true" />
        {t.pwa.ready}
      </span>
    );
  return null;
}
