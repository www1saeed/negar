import type { Lang } from '../ui/i18n';

/**
 * Content of a localized static landing page.
 *
 * Text fields accept a small amount of inline markup:
 *   `code`    → <code>
 *   **bold**  → <strong>
 * The inline renderer HTML-escapes everything else.
 */
export interface SiteContent {
  lang: Lang;
  /** Open Graph locale, such as en_US. */
  ogLocale: string;
  /** HTML title, typically 50–60 characters. */
  title: string;
  /** Meta description, typically 120–160 characters. */
  description: string;
  /** Skip link for keyboard and screen-reader users. */
  skipToTool: string;
  nav: { label: string; tool: string; features: string; offline: string; privacy: string; more: string; faq: string };
  /** Label for the links to the other language versions. */
  languages: string;
  hero: {
    h1: string;
    /** Secondary name in the other script, such as نگار – تبدیل فینگلیش به فارسی. */
    alt: string;
    lead: string;
    benefits: string[];
    cta: string;
    ctaOffline: string;
  };
  tool: {
    /** Visually hidden heading for the tool area. */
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
  /** Links to the information pages (algorithm, extension, benchmark). */
  more: { h2: string; intro: string };
  faq: { h2: string; items: { id: string; q: string; a: string }[] };
  footer: { madeBy: string; source: string; license: string; top: string; avaNegar: string };
  /** Short description for the language-neutral home page. */
  hub: { name: string; text: string; cta: string };
}
