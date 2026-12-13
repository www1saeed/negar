/**
 * External store for service-worker registration, offline readiness, and
 * update notifications, consumed by useSyncExternalStore.
 *
 * The standalone file and dev server have no service worker.
 * Their status stays unsupported and the UI omits the PWA indicator.
 */

export interface PwaState {
  /** Whether this production web build can use a service worker over HTTP(S). */
  supported: boolean;
  online: boolean;
  /** The application is fully cached and can start offline. */
  offlineReady: boolean;
  /** A new version is waiting to be activated. */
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

/** Activate the waiting version and reload when the user requests it. */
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
      // Show Update only when a worker already controls this page.
      updateReady: !!reg.waiting && !!navigator.serviceWorker.controller,
    });
  sync();
  reg.addEventListener('updatefound', () => {
    const sw = reg.installing;
    sw?.addEventListener('statechange', sync);
  });
  navigator.serviceWorker.ready.then(sync).catch(() => {});
}

/** Register the service worker for a production web build over HTTP(S). */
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
        // Ask for persistent storage in the installed app so cached files
        // and corrections are less likely to be evicted under storage pressure.
        if (matchMedia('(display-mode: standalone)').matches) void navigator.storage?.persist?.().catch(() => false);
        // Check for updates at most once an hour while the page stays open.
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
