import { LANGS, type Lang } from '../ui/i18n';
import type { SiteContent } from './types';
import { de } from './content/de';
import { en } from './content/en';
import { es } from './content/es';
import { fa } from './content/fa';
import { fr } from './content/fr';
import { it } from './content/it';

/** Öffentliche Adresse der Website (ohne abschließenden Schrägstrich). */
export const SITE_URL = 'https://negar.1irani.com';

/** Reihenfolge der Sprachversionen = Reihenfolge in LANGS (Persisch zuerst). */
export const SITE_LANGS: Lang[] = LANGS.map((l) => l.code);

export const CONTENT: Record<Lang, SiteContent> = { fa, en, de, fr, es, it };

/** Pfad einer Sprachversion, z. B. "/de/". */
export const langPath = (lang: Lang) => `/${lang}/`;

/** Social-Media-Vorschaubild (1200 × 630, liegt in public/). */
export const OG_IMAGE = { path: '/og-image.png', width: 1200, height: 630 };

/**
 * Beispielsätze für die Landingpages. Die persische Spalte wird beim Build mit der
 * echten Engine erzeugt – Beispiele und Konverter können also nie auseinanderlaufen.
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
