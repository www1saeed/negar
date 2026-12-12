const globals = globalThis as typeof globalThis & { browser?: typeof chrome };

// Firefox exposes the promise-based methods through browser. Older Chromium uses chrome.
export const extensionApi = globals.browser ?? globals.chrome;
