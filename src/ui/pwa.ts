/**
 * Offline-/PWA-Status der Web-Version: Service-Worker-Registrierung, „Offline bereit“,
 * Online/Offline und kontrollierte Updates. Kleiner externer Store für useSyncExternalStore.
 *
 * Die Desktop-Datei (file://) und der Dev-Server registrieren keinen Service Worker –
 * dort bleibt `supported` false und die Oberfläche zeigt keinen PWA-Status.
 */

export interface PwaState {
  /** Service Worker wird in dieser Umgebung genutzt (Web-Build über http/https). */
  supported: boolean;
  online: boolean;
  /** Alle Dateien sind lokal gespeichert – Negar startet auch ohne Internet. */
  offlineReady: boolean;
  /** Eine neue Version ist geladen und wartet auf „Aktualisieren“. */
  updateReady: boolean;
}

let state: PwaState = {
  supported: false,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  offlineReady: false,
  updateReady: false,
};
const listeners = new Set<() => void>();
let registration: ServiceWorkerRegistration | null = null;
let reloading = false;

function set(patch: Partial<PwaState>) {
  const next = { ...state, ...patch };
  if (Object.keys(patch).every((k) => next[k as keyof PwaState] === state[k as keyof PwaState])) return;
  state = next;
  listeners.forEach((l) => l());
}

export const pwaStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  getSnapshot: () => state,
};

/** Wartende Version aktivieren und die Seite neu laden (nur auf Wunsch des Nutzers). */
export function applyUpdate() {
  const waiting = registration?.waiting;
  if (!waiting) return;
  reloading = true;
  waiting.postMessage({ type: 'SKIP_WAITING' });
}

function track(reg: ServiceWorkerRegistration) {
  registration = reg;
  const sync = () =>
    set({
      offlineReady: !!reg.active,
      // nur „Update“, wenn bereits eine Version die Seite steuert (nicht bei der Erstinstallation)
      updateReady: !!reg.waiting && !!navigator.serviceWorker.controller,
    });
  sync();
  reg.addEventListener('updatefound', () => {
    const sw = reg.installing;
    sw?.addEventListener('statechange', sync);
  });
  navigator.serviceWorker.ready.then(sync).catch(() => {});
}

/** Registriert den Service Worker (nur Web-Build, nur http/https). */
export function registerServiceWorker(url = '/sw.js') {
  if (typeof window === 'undefined') return;
  window.addEventListener('online', () => set({ online: true }));
  window.addEventListener('offline', () => set({ online: false }));
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  set({ supported: true });

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) location.reload();
  });

  const start = () => {
    navigator.serviceWorker
      .register(url, { scope: '/' })
      .then((reg) => {
        track(reg);
        // Installierte App: dauerhaften Speicher anfragen (Chromium/Safari ohne Rückfrage),
        // damit Browser Korrekturen und Offline-Dateien nicht bei Platzmangel löschen.
        if (matchMedia('(display-mode: standalone)').matches) void navigator.storage?.persist?.().catch(() => false);
        // Lange offene Fenster: höchstens stündlich nach Updates sehen
        let last = Date.now();
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible' && navigator.onLine && Date.now() - last > 3_600_000) {
            last = Date.now();
            reg.update().catch(() => {});
          }
        });
      })
      .catch(() => set({ supported: false }));
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
