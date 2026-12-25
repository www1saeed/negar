import { readFileSync } from 'node:fs';

export interface Message {
  message: string;
  description?: string;
  placeholders?: Record<string, { content: string; example?: string }>;
}

export const LOCALES = ['en', 'de', 'fa'] as const;

export function readMessages(locale: string): Record<string, Message> {
  return JSON.parse(readFileSync(`extension/_locales/${locale}/messages.json`, 'utf8'));
}

/** Test double for the browser's i18n.getMessage with one locale from _locales. */
export function fakeI18n(locale: string) {
  const messages = readMessages(locale);
  return {
    getMessage(key: string, substitutions: string[] = []): string {
      const entry = messages[key];
      if (!entry) return '';
      return entry.message.replace(/\$(\w+)\$/g, (_, name: string) =>
        entry.placeholders![name.toLowerCase()].content.replace(/\$(\d)/g, (_, index) => substitutions[Number(index) - 1] ?? ''));
    },
  };
}
