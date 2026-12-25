import type messages from './_locales/en/messages.json';
import { extensionApi } from './api';

export type MessageKey = keyof typeof messages;

/** Text in the browser's language from _locales, English when there is no translation. */
export function t(key: MessageKey, ...substitutions: string[]): string {
  return extensionApi.i18n.getMessage(key, substitutions);
}

/**
 * Texts read up front. An open panel outlives an update of the extension, but getMessage then
 * throws "Extension context invalidated", so anything a panel shows later must come from here.
 */
export function texts<Key extends MessageKey>(...keys: Key[]): Record<Key, string> {
  return Object.fromEntries(keys.map((key) => [key, t(key)])) as Record<Key, string>;
}

/** Language tag for a word in the field, which is Persian or still Finglish. */
export function wordLang(word: string): string {
  return /[a-z]/i.test(word) ? 'fa-Latn' : 'fa';
}

/**
 * Language and direction of the texts from `t`. The predefined @@ui_locale and @@bidi_dir describe
 * the browser instead: an Arabic browser is RTL but shows Negar's English fallback.
 */
export function textLocale(): { lang: string; dir: 'rtl' | 'ltr' } {
  const lang = t('localeCode');
  return { lang, dir: lang === 'fa' ? 'rtl' : 'ltr' };
}

/** A message whose placeholders are elements, so translations can order them freely. */
export function messageNodes(key: MessageKey, ...nodes: Node[]): (Node | string)[] {
  return t(key, ...nodes.map((_, index) => `\uE000${index}\uE000`))
    .split('\uE000')
    .map((part, index) => index % 2 ? nodes[Number(part)] : part);
}
