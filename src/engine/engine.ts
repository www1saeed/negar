/**
 * Pinglish → Persisch Pipeline
 *
 *   1. Tokenisierung           (tokenizer.ts)
 *   2. Gruppierung             mi + Verb, Wort + ha/ast/tar, Ezafe, Bindestrich-Komposita
 *   3. Gelernte Korrekturen    (Lookup-Funktion aus der Persistenzschicht, kontextsensitiv)
 *   4. Lexikon → Morphologie → regelbasierte Transliteration
 *   5. Orthografie             ZWNJ-Bereinigung, persische Ziffern & Satzzeichen
 *
 * Ergebnis ist eine Liste von Segmenten; concat(segment.auto) = Ausgabetext.
 * Jedes Segment kennt seine Pinglish-Quelle (src) und seinen Lern-Schlüssel (key).
 */
import { canonical, endsWithE } from './canonical';
import { DEFAULT_LEXICON, withStems, type LexLookup } from './lexicon';
import {
  analyzeNoun,
  analyzeVerb,
  AUX_FA,
  DETACHED_SUFFIXES,
  splitUnknownMiVerb,
  type AstMode,
} from './morphology';
import { cleanZwnj, mapPunctuation, normalizeChars, toPersianDigits, ZWNJ } from './orthography';
import { tokenize, type RawToken } from './tokenizer';
import { transliterate } from './translit';

export type SegmentKind = 'word' | 'space' | 'punct' | 'number' | 'raw' | 'end';
export type SegmentSource = 'learned' | 'stem' | 'lexicon' | 'morph' | 'rule' | 'raw';

export interface Segment {
  kind: SegmentKind;
  /** Pinglish-Quelltext (inkl. zusammengefasster Trennzeichen, z. B. "mi rawam"). */
  src: string;
  /** Angezeigter Auto-Wert (gelernt oder berechnet). */
  auto: string;
  /** Berechneter Wert ohne gelernte Korrekturen. */
  base: string;
  /** Kanonischer Lern-Schlüssel (nur Wörter). */
  key?: string;
  /** Schlüssel des vorherigen Worts (Kontext). */
  prevKey?: string;
  candidates: string[];
  source?: SegmentSource;
  /** Originalschreibung in lateinischen Buchstaben ("englisch lassen", nur Wörter). */
  latin?: string;
}

export type LearnedLookup = (key: string, prevKey?: string) => string | undefined;

export interface ConvertOptions {
  lookup?: LearnedLookup;
  astMode?: AstMode;
  persianDigits?: boolean;
  lexicon?: LexLookup;
  /** Als Wortstamm gelernte Korrekturen (kanonischer Schlüssel → persisch). */
  stems?: ReadonlyMap<string, string>;
}

interface WordResult {
  fa: string;
  alts: string[];
  source: SegmentSource;
}

const PREFIX_FA: Record<string, string> = { mi: 'می' + ZWNJ, nemi: 'نمی' + ZWNJ };
/** Wörter auf -e, nach denen "am/i/ast…" kein Hilfsverb ist. */
const NO_AUX_AFTER = new Set(['ke', 'che', 'ye', 'be', 'se', 'ne', 'de', 'na']);
const MAX_CANDIDATES = 9;

function uniq(values: string[], exclude?: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    if (!v || v === exclude || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
  }
  return out;
}

/** Mindestlänge eines Stamms für die freie Präfix-Regel (nicht für Endungen der Morphologie). */
const MIN_PREFIX_STEM = 3;

/**
 * Freie Präfix-Regel für gelernte Stämme: längster Stamm, mit dem das Wort beginnt,
 * plus der Rest als eigene Silbe (tarahan → طراح + ان, tarahe → طراح + ه).
 */
function applyStemPrefix(c: string, stems: ReadonlyMap<string, string> | undefined): string | null {
  if (!stems?.size) return null;
  let best: string | null = null;
  for (const key of stems.keys()) {
    if (key.length < MIN_PREFIX_STEM || key.length >= c.length || !c.startsWith(key)) continue;
    if (!best || key.length > best.length) best = key;
  }
  if (!best) return null;
  const rest = c.slice(best.length);
  return stems.get(best)! + (STEM_VOWEL_TAIL[rest] ?? transliterate(rest).text);
}

/** Einzelvokal hinter einem Stamm (allein transliteriert ergäbe er die Wortanfangsform اِ/ای/او). */
const STEM_VOWEL_TAIL: Record<string, string> = { e: 'ه', i: 'ی', u: 'و', o: 'و' };

/** Transliteration, die gelernte Wortstämme berücksichtigt (für Nomen-Stämme vor Suffixen). */
const stemAwareTranslit = (lex: LexLookup) => (s: string) =>
  lex.stems?.get(s) ?? applyStemPrefix(s, lex.stems) ?? transliterate(s).text;

export function convertWord(c: string, lex: LexLookup, astMode: AstMode, preferVerb = false): WordResult {
  if (!c) return { fa: '', alts: [], source: 'rule' };
  const t = transliterate(c);
  const extra = [t.text, ...t.candidates.slice(0, 4)];
  const entry = lex.get(c);
  const verb = analyzeVerb(c, astMode);

  if (preferVerb && verb) return { fa: verb, alts: entry ? [entry.fa, ...entry.alts] : [], source: 'morph' };
  if (entry) return { fa: entry.fa, alts: [...entry.alts, ...extra], source: 'lexicon' };
  if (verb) return { fa: verb, alts: extra, source: 'morph' };

  const noun = analyzeNoun(c, lex, stemAwareTranslit(lex));
  if (noun) return { fa: noun, alts: extra, source: 'morph' };

  const stem = applyStemPrefix(c, lex.stems);
  if (stem) return { fa: stem, alts: extra, source: 'morph' };

  const mi = splitUnknownMiVerb(c);
  if (mi) return { fa: mi.prefixFa + transliterate(mi.rest).text, alts: extra, source: 'morph' };

  return { fa: t.text, alts: t.candidates, source: 'rule' };
}

interface Group {
  words: string[];
  src: string;
}

/** Entscheidet, ob ein Folgewort mit der aktuellen Gruppe verschmolzen wird. */
function shouldMerge(groupCanon: string[], next: string, sepIsHyphen: boolean): boolean {
  const last = groupCanon[groupCanon.length - 1];
  if (groupCanon.length === 1 && (last === 'mi' || last === 'nemi')) return true;
  if (next in DETACHED_SUFFIXES) return true;
  if (next in AUX_FA && endsWithE(last) && last.length >= 3 && !NO_AUX_AFTER.has(last)) return true;
  if (next === 'e' && /[^aeiou']$/.test(last) && last.length >= 2) return true; // Ezafe nach Konsonant
  if (next === 'ye' && /[aeiou]$/.test(last) && last.length >= 2) return true; // Ezafe nach Vokal
  return sepIsHyphen;
}

/** Fasst Wort-Tokens zu Gruppen zusammen; andere Tokens bleiben einzeln. */
function group(tokens: RawToken[]): (RawToken | Group)[] {
  const out: (RawToken | Group)[] = [];
  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (tok.type !== 'word') {
      out.push(tok);
      i++;
      continue;
    }
    const g: Group = { words: [tok.text], src: tok.text };
    const canon = [canonical(tok.text)];
    i++;
    for (;;) {
      const sep = tokens[i];
      const next = tokens[i + 1];
      if (!sep || !next || next.type !== 'word') break;
      if (sep.type !== 'space' && !(sep.type === 'hyphen' && sep.text === '-')) break;
      const nc = canonical(next.text);
      if (!shouldMerge(canon, nc, sep.type === 'hyphen')) break;
      g.words.push(next.text);
      g.src += sep.text + next.text;
      canon.push(nc);
      i += 2;
    }
    out.push(g);
  }
  return out;
}

function convertGroup(words: string[], lex: LexLookup, astMode: AstMode): WordResult {
  const cs = words.map(canonical);
  if (cs.length === 1) {
    if (cs[0] === 'mi' || cs[0] === 'nemi') return { fa: cs[0] === 'mi' ? 'می' : 'نمی', alts: [], source: 'morph' };
    return convertWord(cs[0], lex, astMode);
  }

  let fa = '';
  let source: SegmentSource = 'morph';
  let alts: string[] = [];
  let pending: string | null = null;

  cs.forEach((c, i) => {
    const prev = cs[i - 1];
    if (i === 0) {
      if (c === 'mi' || c === 'nemi') {
        pending = c;
        return;
      }
      const preferVerb = cs[1] !== undefined && cs[1] in AUX_FA;
      const r = convertWord(c, lex, astMode, preferVerb);
      fa = r.fa;
      source = r.source;
      alts = r.alts;
      return;
    }
    if (pending) {
      fa = analyzeVerb(pending + c, astMode) ?? PREFIX_FA[pending] + convertWord(c, lex, astMode).fa;
      pending = null;
      return;
    }
    if (c in DETACHED_SUFFIXES) fa += ZWNJ + DETACHED_SUFFIXES[c];
    else if (c in AUX_FA && endsWithE(prev)) fa += (c === 'ast' && astMode === 'space' ? ' ' : ZWNJ) + AUX_FA[c];
    else if (c === 'e') {
      /* Ezafe nach Konsonant wird nicht geschrieben */
    } else if (c === 'ye') fa += fa.endsWith('ه') ? ZWNJ + 'ی' : 'ی';
    else fa += ZWNJ + convertWord(c, lex, astMode).fa;
  });
  if (pending) fa = pending === 'mi' ? 'می' : 'نمی';

  // Alternativen: getrennt / zusammengeschrieben / als ein Wort analysiert
  const variants = fa.includes(ZWNJ) ? [fa.split(ZWNJ).join(' '), fa.split(ZWNJ).join('')] : [];
  const glued = convertWord(cs.join(''), lex, astMode).fa;
  const astFlip = fa.includes(ZWNJ + 'است')
    ? fa.replace(ZWNJ + 'است', ' است')
    : fa.includes(' است')
      ? fa.replace(' است', ZWNJ + 'است')
      : '';
  return { fa, alts: [astFlip, ...variants, glued, ...alts], source };
}

const toKind = (t: RawToken['type']): SegmentKind =>
  t === 'space' || t === 'newline' ? 'space' : t === 'number' ? 'number' : t === 'raw' || t === 'literal' ? 'raw' : 'punct';

export function convertText(input: string, opts: ConvertOptions = {}): Segment[] {
  const lex = opts.lexicon ?? DEFAULT_LEXICON;
  const stemLex = opts.stems?.size ? withStems(lex, opts.stems) : null;
  const astMode = opts.astMode ?? 'zwnj';
  const digits = opts.persianDigits ?? true;
  const segments: Segment[] = [];
  let prevKey: string | undefined;

  for (const item of group(tokenize(input))) {
    if ('words' in item) {
      const key = item.words.map(canonical).join('');
      const plain = convertGroup(item.words, lex, astMode);
      // Gelernte Wortstämme: nur wenn sie das Ergebnis tatsächlich ändern;
      // die Form ohne Stamm bleibt als Alternative wählbar.
      const viaStem = stemLex ? convertGroup(item.words, stemLex, astMode) : null;
      const stemUsed = viaStem !== null && cleanZwnj(viaStem.fa) !== cleanZwnj(plain.fa);
      const r = stemUsed ? { ...viaStem, alts: [plain.fa, ...viaStem.alts] } : plain;
      const base = cleanZwnj(r.fa);
      const learned = opts.lookup?.(key, prevKey);
      const auto = learned ?? base;
      segments.push({
        kind: 'word',
        src: item.src,
        auto,
        base,
        key,
        prevKey,
        candidates: uniq([base, ...r.alts.map(cleanZwnj)], undefined).slice(0, MAX_CANDIDATES),
        source: learned !== undefined ? 'learned' : stemUsed ? 'stem' : r.source,
        latin: item.src,
      });
      prevKey = key;
      continue;
    }
    let out: string;
    switch (item.type) {
      case 'number':
        out = digits ? toPersianDigits(item.text) : item.text;
        break;
      case 'raw':
        out = normalizeChars(item.text);
        break;
      case 'literal':
        out = item.text.replace(/`/g, '');
        break;
      case 'punct':
        out = mapPunctuation(item.text);
        break;
      default:
        out = item.text;
    }
    if (item.type === 'newline') prevKey = undefined;
    segments.push({ kind: toKind(item.type), src: item.text, auto: out, base: out, candidates: [] });
  }

  // Sentinel: nimmt Text auf, der im Ausgabefeld hinter allen Segmenten eingefügt wird.
  segments.push({ kind: 'end', src: '', auto: '', base: '', candidates: [] });
  return segments;
}

export function segmentsToText(segments: Segment[], overrides: (string | undefined)[] = []): string {
  let s = '';
  for (let i = 0; i < segments.length; i++) s += overrides[i] ?? segments[i].auto;
  return s;
}

/** Bequemer Einzelaufruf: Pinglish-Text → Persisch. */
export function pinglishToPersian(input: string, opts: ConvertOptions = {}): string {
  return segmentsToText(convertText(input, opts));
}
