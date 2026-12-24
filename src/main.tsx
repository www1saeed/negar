import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/700.css';
import './ui/styles.css';
import './site/site.css';
import { App } from './ui/App';
import { LANGS, type Lang } from './ui/i18n';
import { registerServiceWorker } from './ui/pwa';

/**
 * Landing pages declare the app language in the html element.
 * Switching languages opens the corresponding landing page.
 * The root page and standalone file use the full-screen app and its language settings.
 */
const pageLang = document.documentElement.dataset.pageLang as Lang | undefined;
const page = pageLang && LANGS.some((l) => l.code === pageLang) ? { lang: pageLang } : undefined;
const demoTarget = document.getElementById('converter-demo');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App page={page} demoTarget={demoTarget} />
  </StrictMode>,
);

// Register offline support for the production web build.
if (import.meta.env.MODE === 'web') registerServiceWorker('/sw.js');
