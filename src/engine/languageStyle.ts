/** The automatic style preserves the spelling selected by the context decoder. */
export type LanguageStyle = 'auto' | 'colloquial' | 'written';

// Explicit equivalents with the same meaning and grammatical person.
// Avoid global suffix substitutions, which can change proper names and stems.
const EQUIVALENTS = [
  ['می‌خواهم', 'می‌خوام'],
  ['می‌خواهی', 'می‌خوای'],
  ['می‌خواهد', 'می‌خواد'],
  ['نمی‌خواهم', 'نمی‌خوام'],
  ['نمی‌خواهی', 'نمی‌خوای'],
  ['نمی‌خواهد', 'نمی‌خواد'],
  ['می‌روم', 'می‌رم'],
  ['می‌روی', 'می‌ری'],
  ['می‌رود', 'می‌ره'],
  ['نمی‌روم', 'نمی‌رم'],
  ['نمی‌روی', 'نمی‌ری'],
  ['نمی‌رود', 'نمی‌ره'],
  ['می‌شود', 'می‌شه'],
  ['نمی‌شود', 'نمی‌شه'],
  ['می‌گوید', 'می‌گه'],
  ['نمی‌گوید', 'نمی‌گه'],
  ['می‌دانم', 'می‌دونم'],
  ['نمی‌دانم', 'نمی‌دونم'],
  ['می‌توانم', 'می‌تونم'],
  ['نمی‌توانم', 'نمی‌تونم'],
  ['می‌توانی', 'می‌تونی'],
  ['می‌تواند', 'می‌تونه'],
  ['می‌آیم', 'میام'],
  ['می‌کنید', 'می‌کنین'],
  ['می‌کنند', 'می‌کنن'],
  ['می‌گویند', 'می‌گن'],
] as const;

const writtenToColloquial: ReadonlyMap<string, string> = new Map(EQUIVALENTS);
const colloquialToWritten: ReadonlyMap<string, string> = new Map(
  EQUIVALENTS.map(([written, colloquial]) => [colloquial, written]),
);

export function spellingInStyle(text: string, style: Exclude<LanguageStyle, 'auto'>): string | undefined {
  return (style === 'written' ? colloquialToWritten : writtenToColloquial).get(text);
}
