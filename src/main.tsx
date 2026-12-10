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
 * Landingpages (/fa/, /en/ …) tragen ihre Sprache im <html>-Element. Dort ist die App
 * eingebettet: Sprache = Seitensprache, Sprachwechsel = Wechsel auf die andere Seite.
 * Startseite (/) und Desktop-Datei: App im Vollbild, Sprache aus Einstellungen/System.
 */
const pageLang = document.documentElement.dataset.pageLang as Lang | undefined;
const page = pageLang && LANGS.some((l) => l.code === pageLang) ? { lang: pageLang } : undefined;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App page={page} />
  </StrictMode>,
);

// Offline-Fähigkeit & Installation – nur in der Web-Version (nicht in der Desktop-Datei)
if (import.meta.env.MODE === 'web') registerServiceWorker('/sw.js');
