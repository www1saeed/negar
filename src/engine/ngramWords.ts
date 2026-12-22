/** Shared surface forms for V5 lookup and register training. */
export function ngramWords(text: string): string[] {
  const normalized = text.normalize('NFC')
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[ۀة]/g, 'ه')
    .replace(/[\u200c\u200dـ\p{M}]/gu, '');
  const words = normalized.match(/[\u0621-\u063a\u0641-\u064a\u066e-\u06d3]+/g) ?? [];
  const result: string[] = [];
  for (let i = 0; i < words.length; i++) {
    let word = words[i];
    if ((word === 'می' || word === 'نمی') && i + 1 < words.length) word += words[++i];
    result.push(word);
  }
  return result;
}
