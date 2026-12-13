import { LANGS, type Lang } from '../ui/i18n';
import type { SiteContent } from './types';
import { de } from './content/de';
import { en } from './content/en';
import { es } from './content/es';
import { fa } from './content/fa';
import { fr } from './content/fr';
import { it } from './content/it';

/** Public website URL without a trailing slash. */
export const SITE_URL = 'https://negar.1irani.com';

/** Locale order follows LANGS, with Persian first. */
export const SITE_LANGS: Lang[] = LANGS.map((l) => l.code);

export const CONTENT: Record<Lang, SiteContent> = { fa, en, de, fr, es, it };

/** Path to a localized page, such as /de/. */
export const langPath = (lang: Lang) => `/${lang}/`;

/** Social preview image in public/ (1200 × 630). */
export const OG_IMAGE = { path: '/og-image.png', width: 1200, height: 630 };

/**
 * Example sentences for the landing pages. The build uses the same engine as
 * the interactive converter to generate the Persian column.
 */
export const EXAMPLES = [
  'salam, chetori?',
  'mirawam khune',
  'ketabha ro khundam',
  'man farsi minevisam',
  'farda mibinamet',
  'saat 10 miam',
  'kheili mamnun',
];
