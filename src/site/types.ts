import type { Lang } from '../ui/i18n';

/**
 * Inhalt einer statischen Landingpage (eine Sprache).
 *
 * Textfelder dürfen leichtes Inline-Markup enthalten:
 *   `code`    → <code>
 *   **fett**  → <strong>
 * Alles andere wird HTML-escaped (siehe render.ts → inline()).
 */
export interface SiteContent {
  lang: Lang;
  /** Open-Graph-Locale, z. B. en_US. */
  ogLocale: string;
  /** <title> – ca. 50–60 Zeichen. */
  title: string;
  /** Meta Description – ca. 120–160 Zeichen. */
  description: string;
  /** Sprung-Link für Tastatur-/Screenreader-Nutzer. */
  skipToTool: string;
  nav: { label: string; tool: string; features: string; offline: string; privacy: string; faq: string };
  /** Beschriftung der Sprachauswahl (Links zu den anderen Sprachversionen). */
  languages: string;
  hero: {
    h1: string;
    /** Zweitname in der jeweils anderen Schrift, z. B. "نگار – تبدیل فینگلیش به فارسی". */
    alt: string;
    lead: string;
    benefits: string[];
    cta: string;
    ctaOffline: string;
  };
  tool: {
    /** Unsichtbare Überschrift des Werkzeugbereichs (Heading-Hierarchie). */
    heading: string;
    loading: string;
    noscript: string;
  };
  examples: { h2: string; intro: string; colIn: string; colOut: string };
  features: { h2: string; intro: string; items: { title: string; text: string }[] };
  offline: {
    h2: string;
    intro: string;
    stepsHeading: string;
    steps: string[];
    platformsHeading: string;
    platforms: { name: string; text: string }[];
    note: string;
    download: string;
  };
  privacy: { h2: string; intro: string; items: string[] };
  faq: { h2: string; items: { id: string; q: string; a: string }[] };
  footer: { madeBy: string; source: string; license: string; top: string };
  /** Kurzer Teaser für die sprachneutrale Startseite (/). */
  hub: { name: string; text: string; cta: string };
}
