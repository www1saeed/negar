import { ADJECTIVES } from './adjectives';
import { canonical, endsWithE } from './canonical';
import { dictBest, getVerbStems } from './dictionary';
import type { SegmentSource } from './engine';
import { iEzafeStem } from './ezafe';
import type { LexLookup } from './lexicon';
import { analyzeVerb, analyzeVerbWithStems, AUX_FA, DETACHED_SUFFIXES, nominalRoot, type AstMode } from './morphology';
import { normalizeChars, ZWNJ } from './orthography';
import { isKnownPair } from './pairs';
import type { RawToken } from './tokenizer';
import { convertWord, type WordResult } from './word';
import { afterNounReading, possessiveEnding, PROGRESSIVE_AUX, PRONOUNS, type WordContext } from './wordContext';

const PREFIX_FA: Record<string, string> = { mi: 'می' + ZWNJ, nemi: 'نمی' + ZWNJ };
/** Words ending in -e that cannot be followed by the auxiliaries am, i or ast. */
const NO_AUX_AFTER = new Set(['ke', 'che', 'ye', 'be', 'se', 'ne', 'de', 'na']);

export interface Group {
  words: string[];
  src: string;
}

/** Verb forms of the lexicon that end in a vowel and that analyzeVerb does not recognize. */
const LEXICON_VERB_FORMS = new Set([
  'dari', 'dare', 'bashe', 'bashi', 'boro', 'bego', 'begu', 'hasti', 'nisti', 'mikhay', 'mikhai',
]);

/**
 * Is the word group a verb form (mikhori, mi khori, kardi, khahi, dari)? Then a following ye is
 * the article یه, not a written Ezafe (#36).
 */
function isVerbGroup(groupCanon: string[]): boolean {
  const w = groupCanon.join('');
  return (
    !!analyzeVerb(w, 'zwnj') ||
    LEXICON_VERB_FORMS.has(w) ||
    /^(?:na)?khah(?:am|i|ad|im|id|and)$/.test(w) || // future auxiliary
    /^(?:ne)?mi[a-z']{4,}$/.test(w) // colloquial mi-verbs (mitoni, nemidoni); not mive, mili
  );
}

/** Decide whether to merge the next word into the current group. */
function shouldMerge(groupCanon: string[], next: string, sepIsHyphen: boolean, wordFollows: boolean): boolean {
  const last = groupCanon[groupCanon.length - 1];
  if (groupCanon.length === 1 && (last === 'mi' || last === 'nemi')) return true;
  if (next in DETACHED_SUFFIXES) return true;
  if (next in AUX_FA && endsWithE(last) && last.length >= 3 && !NO_AUX_AFTER.has(last)) return true;
  if (next === 'e' && /[^aeiou']$/.test(last) && last.length >= 2) return true; // Ezafe after a consonant
  // A silent final e in an English loan leaves a consonant before Ezafe.
  if (next === 'e' && /^(?:site|online|offline|file|mobile|game|drive|profile|code|update|page)$/.test(last)) return true;
  // Ezafe after a vowel; after a verb, ye is the article یه (vaght kardi ye zang → کردی یه) (#36)
  if (next === 'ye' && /[aeiou]$/.test(last) && last.length >= 2) return !isVerbGroup(groupCanon);
  // The same link typed as a bare e (logo e sherkat). Without a following word, or after chi and ki,
  // e is the colloquial copula (in abi e), and in e-mail it starts a word.
  if (next === 'e' && /[aeiou]$/.test(last) && last.length >= 2 && !sepIsHyphen) {
    return wordFollows && !/^(?:chi|ki)$/.test(last) && !NO_YE_LINK.has(last) && !NO_AUX_AFTER.has(last) && !isVerbGroup(groupCanon);
  }
  return sepIsHyphen;
}

/** Adverbs and function words that cannot head an Ezafe phrase. */
const NO_YE_LINK = new Set([
  'hala', 'hamishe', 'dobare', 'age', 'ama', 'amma', 'vali', 'hata', 'chera', 'ya', 'ta', 'ba', 'be', 'ke', 'va',
].map(canonical));
const PRONOUN_HEADS = new Set(['ma', 'shoma'].map(canonical));
const PLACE_HEADS = new Set(['inja', 'unja', 'anja'].map(canonical));
/** Descriptions of a person that follow a pronoun with Ezafe: shoma ye aziz, ma ye irani. */
const ADDRESS = new Set([
  'aziz', 'bozorgvar', 'mehraban', 'mehrabun', 'khub', 'irani', 'mardom', 'javan', 'javun', 'ahmagh', 'divune',
  'divane', 'namard', 'bichare', 'badbakht', 'nazanin', 'gerami', 'mohtaram',
].map(canonical));
const TIME_HEADS = new Set(['dafe', 'martabe', 'daghighe', 'lahze', 'saniye'].map(canonical));
/** Complements that keep the Ezafe even in "ye dafe ye …". */
const TIME_COMPLEMENTS = new Set([
  'dige', 'digar', 'digari', 'aval', 'avval', 'dovom', 'sevom', 'bad', 'badi', 'ghabl', 'ghabli', 'akhar', 'pish', 'kutah', 'tulani',
  'sokut', 'hassas', 'tarikhi', 'ajib', 'khatarnak', 'aram', 'arum', 'tamam', 'kamel',
].map(canonical));
/** Counted units after the article: ye nafar, ye bar. */
const COUNTED = new Set(['nafar', 'bar', 'dafe', 'martabe', 'adad', 'chiz', 'chizi'].map(canonical));
/** Given names ending in a vowel. Before "ye <noun> <transitive verb>" they are the subject or recipient. */
const VOWEL_NAMES = new Set([
  'ali', 'mehdi', 'reza', 'morteza', 'mostafa', 'sara', 'zahra', 'fateme', 'mina', 'mona', 'leila', 'nima', 'sina', 'parsa',
].map(canonical));
/** People and animals that act as the subject: bache ye ketab kharid. */
const ANIMATE_HEADS = new Set([
  'bache', 'baba', 'khale', 'ame', 'gorbe', 'hamsaye', 'khanume', 'nane', 'dayi', 'daei',
].map(canonical));
/** Places that, after a locative preposition, set the scene: tu kuche ye gorbe didam. */
const SCENE_HEADS = new Set([
  'kuche', 'khune', 'khane', 'madrese', 'maghaze', 'edare', 'daneshkade', 'karkhune', 'karkhane', 'ketabkhune', 'ketabkhane',
].map(canonical));
/** Verbs that take the indefinite noun as their object. Motion and speech verbs keep the Ezafe. */
const TAKES_OBJECT = /^(?:na|ne|nemi|mi)?(?:kharid|did|khord|gereft|dad|pokht|nevesht|sakht|avard|avord|bord|dasht|khund|khast|porsid)(am|i|e|im|in|id|an|and)?$|^(?:na)?dar(am|i|e|ad|im|in|id|an|and)$/;

const ASKABLE = new Set(['soal', 'chiz', 'chizi'].map(canonical));
/** A person can only be the subject of a third-person verb, unless a preposition precedes. */
const FIRST_OR_SECOND = /^(?:am|i|im|in|id)$/;
const TO_PERSON = /^(?:be|ba|az|bara|baraye|vase|vaseye)$/;
const COUNT = /^(?:yek?|ta|dune|done|do|se|chahar|char|panj|chand)$/;
/** Descriptions of a counted child or animal: ye bache ye pesar, do ta bache ye gorbe. */
const GENDER = new Set(['pesar', 'dokhtar', 'nar', 'made', 'gorbe', 'sag'].map(canonical));

/**
 * Does a separately typed ye after this word read as the article یه rather than Ezafe
 * (ye dafe ye nafar, hala ye chiz)? The other reading always stays a candidate.
 */
function readsAsArticle(head: string, headFa: string, ctx: WordContext): boolean {
  const next = ctx.nextKey;
  if (!next) return false;
  if (NO_YE_LINK.has(head)) return true;
  // A word of its own such as ghalam only looks possessed.
  const possessed = ctx.nextFa === undefined && /^.{2,}(?:am|at|ash|et|esh|mun|tun|shun)$/.test(next);
  const pronoun = ctx.nextFa !== undefined && PRONOUNS.has(ctx.nextFa);
  // یه does not precede a definite plural (ma ye iraniha).
  if (pronoun || /.{2}haye?$|.{2}ha$/.test(next) || ctx.beforeAdjective || ADJECTIVES.has(ctx.nextFa ?? '') || possessed) return false;
  if (PRONOUN_HEADS.has(head) || (head === 'to' && /^(?:be|ba|baraye)$/.test(ctx.prevWord ?? ''))) return !ADDRESS.has(next);
  if (PLACE_HEADS.has(head)) return ctx.prevWord !== 'ta';
  if (head === 'hafte') return COUNTED.has(next);
  if (TIME_HEADS.has(head)) return COUNTED.has(next) || (ctx.prevWord === 'ye' && !TIME_COMPLEMENTS.has(next));
  // A direct object with Ezafe on the head would normally carry ra or ro. Also require that
  // the noun is attested after یک and does not form a known pair with the head.
  // An earlier object marked with ro or -o leaves no room for another one.
  const verb = TAKES_OBJECT.exec(ctx.afterNextKey ?? '');
  if (!verb || ctx.objectBefore) return false;
  if (/porsid/.test(ctx.afterNextKey!) && !ASKABLE.has(next)) return false;
  if (COUNT.test(ctx.prevWord ?? '') && GENDER.has(next)) return false;
  const noun = ctx.nextFa;
  if (noun !== undefined && isKnownPair('یک', noun) && !isKnownPair(headFa, noun) &&
      ((ANIMATE_HEADS.has(head) && (TO_PERSON.test(ctx.prevWord ?? '') || !FIRST_OR_SECOND.test(verb[1] ?? verb[2] ?? ''))) || (SCENE_HEADS.has(head) && /^(?:tu|to|dar|ru|tuye|ruye)$/.test(ctx.prevWord ?? '')))) return true;
  return VOWEL_NAMES.has(head) && !VOWEL_NAMES.has(next) && (COUNTED.has(next) || !next.endsWith('i'));
}

/** Group word tokens, preserving other tokens individually. */
export function group(tokens: RawToken[]): (RawToken | Group)[] {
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
      const wordFollows = tokens[i + 2]?.type === 'space' && /^(?:word|raw|number)$/.test(tokens[i + 3]?.type ?? '');
      if (!shouldMerge(canon, nc, sep.type === 'hyphen', wordFollows)) break;
      g.words.push(next.text);
      g.src += sep.text + next.text;
      canon.push(nc);
      i += 2;
    }
    out.push(g);
  }
  return out;
}

// In running text, prepositions and quantifiers commonly leave their
// link unwritten. Keep a separately typed ye explicit.
const UNMARKED_LINKS = new Set(['درباره', 'همه', 'کلیه', 'بقیه', 'عمده']);
// Formal temporal expressions and partitives normally omit the written
// link. Keep it before possessors and when ye was typed separately.
const TEMPORAL_HEADS = new Set(['ثانیه', 'دقیقه', 'مرحله', 'نیمه', 'دوره', 'برنامه', 'گزینه']);
const PARTITIVE_HEADS = new Set(['جمله', 'زمره', 'گزیده', 'دسته', 'بخش', 'گروه', 'مجموعه']);
const ADMINISTRATIVE_HEADS = new Set(['کابینه', 'وزارتخانه', 'کمیته', 'اداره', 'مؤسسه', 'سازمان', 'هیئت', 'اتحادیه']);
const MEASUREMENT_HEADS = new Set(['فاصله', 'تعرفه', 'هزینه', 'اندازه', 'دامنه', 'محدوده', 'مدت']);
function implicitLink(head: string, ctx: WordContext): boolean {
  const next = ctx.nextKey ?? '';
  // Administrative labels and measurements in a chain of modifiers
  // generally leave their first link unwritten as well.
  if (ADMINISTRATIVE_HEADS.has(head) &&
      /^(?:marbute|mazkur|jadid|ghadim|sabegh|melli|markazi|omumi|dolati)e?$/.test(next)) return true;
  if (MEASUREMENT_HEADS.has(head) &&
      (/(?:haye|iye|ane)$/.test(next) || /^(?:kutah|tulani|ziy?ad|kam|moayan|moshakhas)i?$/.test(next))) return true;
  if (/^(?:جلسه|نشست|کنفرانس|مصاحبه|محاکمه)$/.test(head) &&
      /^(?:dadgah|majles|shora|dolat|komite|heyat|komision)(?:ye|e)?$/.test(next)) return true;
  if (/^(?:کره|ایرلند|آلمان|سودان|آفریقا)$/.test(head) && /^(?:shomali|jonubi|sharghi|gharbi)$/.test(next)) return true;
  if (TEMPORAL_HEADS.has(head) &&
      /^(?:bad|badi|ghabl|ayande|gozashte|jari|aval|dovom|sevom|chaharom|panjom|sheshom|haftom|hashtom|nohom|dahom|akhar|moghadamati|nahayi)(?:ye|e)?$/.test(next)) return true;
  // Calendar labels, institutional titles and indefinite descriptions.
  if (head.endsWith('شنبه') && /^(?:hafte|mah|sal)(?:ye|e)?$/.test(next)) return true;
  if (head === 'دهه' && /^(?:bist|si|chehel|panjah|shast|haftad|hashtad|navad)e$/.test(next)) return true;
  if (head === 'دریاچه' && /^(?:namak|orumiye|urmiye|khazar|van|bakhtegan)$/.test(next)) return true;
  if (head === 'دروازه' && /^(?:harif|khodi|moghabel|vorudi|khoruji)$/.test(next)) return true;
  if (head === 'قطعه' && /^(?:titrazh|musighi|avaz|seda)(?:e|ye)?$/.test(next)) return true;
  if (head === 'علاقه' && ctx.coordinatedWith === 'estedad') return true;
  if (head === 'کارخانه' && /^(?:navard|fulad|siman|risandegi|bafandegi|montazh)(?:e|ye)?$/.test(next)) return true;
  if (head === 'توسعه' && /^(?:eshteghal|sarmayegozari|zirsakht|karafarini)(?:e|ye)?$/.test(next)) return true;
  if (head === 'هفته' && /^(?:jari|ayande|ravan)$/.test(next)) return true;
  if (/^(?:برنامه|توسعه|رده|شاخه|کارخانه|قطعه|رابطه|اضافه)$/.test(head) &&
      /(?:haye|ate)$/.test(next)) return true;
  if (/^(?:نتیجه|تجربه|نمونه|نسخه|اراده|برنامه|گزینه|مسئله)$/.test(head) &&
      /^(?:digari|barez|barezi|motefavet|nazdik|melli|mazkur|hastei|monaseb|moshakhas|jadid|ghadim|kashf)$/.test(next)) return true;
  if (/^(?:az|dar)$/.test(ctx.prevWord ?? '') && PARTITIVE_HEADS.has(head)) return true;
  if (/^(?:in|an|hamin|haman)$/.test(next)) {
    return /^(?:نتیجه|خلاصه|گزیده|ادامه|اندازه|دامنه|محدوده|سابقه|پیشینه|سرمایه|مشاهده|صحنه|تجربه)$/.test(head);
  }
  // Arabic verbal noun patterns ef'āl, fo'ul and taf'il.
  return /^(?:اجازه|شیوه|نحوه|هزینه|توسعه|اضافه)$/.test(head) &&
    /^(?:e[^aeiou]+a[^aeiou]+|[^aeiou]+o[^aeiou]+u[^aeiou]*|[^aeiou]+u[^aeiou]+|ta[^aeiou]+i[^aeiou]+)e?$/.test(next);
}
const PREPOSITIONAL_HEADS = new Set([
  'گفته', 'نوشته', 'عقیده', 'واسطه', 'وسیله', 'منزله', 'عهده', 'مثابه',
]);
// Place names in an administrative hierarchy are often juxtaposed.
const LOCALITIES = new Set(['اوبه', 'مراغه', 'ساوه', 'بانه']);
const REGIONS = new Set(['هرات', 'کابل', 'غزنی', 'بلخ', 'قندهار', 'بادغیس', 'فراه',
  'خراسان', 'کردستان', 'آذربایجان', 'مرکزی', 'ایران', 'افغانستان']);
const GEOGRAPHIC_LIMITS = new Set(['محدوده', 'حوزه', 'ناحیه', 'حومه', 'حاشیه', 'منطقه']);
const ADMINISTRATIVE_UNITS = new Set(['ostane', 'shahre', 'shahrestane', 'bakhshe', 'rustaye', 'keshvare']);
const LOCAL_EVENTS = new Set(['زلزله', 'زمین‌لرزه', 'حادثه', 'سانحه', 'فاجعه']);
const CLASSIFIERS = new Set(['رده', 'دسته', 'طبقه', 'رشته', 'شاخه', 'درجه', 'توسعه', 'برنامه‌ریزی']);
const ACTION_HEADS = new Set(['وسیله', 'شیوه', 'انگیزه', 'بهانه', 'شایسته', 'آماده', 'تشنه']);
const MILITARY_HEADS = new Set(['حمله', 'مداخله', 'مبارزه', 'مقابله', 'محاصره']);
const EVENT_HEADS = new Set(['صحنه', 'لحظه', 'محدوده', 'منطقه', 'فرضیه', 'احتمال']);
const INCIDENTS = new Set(['جرم', 'قتل', 'حادثه', 'تصادف', 'سرقت', 'انفجار', 'درگیری', 'سقوط', 'خطا', 'تخلف', 'سکته', 'مسمومیت', 'خودکشی']);
// Lexical compounds with an unwritten link, in contrast to free
// possessive phrases such as the page of a particular book.
const COMPOUND_HEADS = new Map([
  ['صفحه', /^(?:namayesh|kelid|asli|avval|aval|web|veb)e?$/],
  ['نقشه', /^(?:rah|metro|jahan|shahr|sakhteman)e?$/],
  ['برگه', /^(?:ray|emtehan|vorud|khoruj)e?$/],
  ['دفترچه', /^(?:bime|rahnama|yaddasht|telefon)e?$/],
]);

/** Leave the link implicit in category labels and predicate complements.
 * The written form remains an alternative, including for learned corrections. */
function implicitComplement(head: string, ctx: WordContext, lex: LexLookup): boolean {
  const key = ctx.nextKey ?? '';
  if (COMPOUND_HEADS.get(head)?.test(key)) return true;
  if (CLASSIFIERS.has(head)) {
    return /^(?:senni|seni|vazni|shoghli|tahsili|varzeshi|elmi|ejtemai|eghtesadi|nezami|edari)$/.test(key);
  }
  if (MILITARY_HEADS.has(head)) {
    return /^(?:nezami|zamini|havay?i|daryayi|mushaki|shimiy?ayi|hastei|sayberi|terr?oristi|badi|ghabli)$/.test(key);
  }
  if (EVENT_HEADS.has(head)) return INCIDENTS.has(ctx.nextFa ?? nominalRoot(key, lex) ?? '') ||
    (key.endsWith('e') && INCIDENTS.has(nominalRoot(key.slice(0, -1), lex) ?? ''));
  if (!ACTION_HEADS.has(head) || !lex.dict) return false;
  // An infinitive may carry its own unwritten link to an object.
  if (/[dt]ane?$/.test(key)) {
    const infinitive = nominalRoot(key.replace(/e$/, ''), lex);
    if (infinitive?.endsWith('ن') && getVerbStems().past.has(infinitive.slice(0, -1))) return true;
  }
  // Arabic verbal nouns in taFa''ol and taf'il introduce complements
  // with a preposition, e.g. a means of communicating with someone.
  if (/^(?:az|ba|be|dar)$/.test(ctx.afterNextKey ?? '') && /^ta.+(?:o|i)[^aeiou]+$/.test(key)) {
    const noun = nominalRoot(key, lex);
    return !!noun && /^ت.{3,}$/.test(noun);
  }
  return false;
}

// A preceding final e alone is ambiguous: it may be a lexical heh
// (panjshanbe) or a standalone article (ye), not an Ezafe link.
function medialLink(ctx: WordContext, lex: LexLookup): boolean {
  const prev = ctx.prevWord;
  if (!ctx.afterNoun || !prev || prev.length < 3 || !prev.endsWith('e')) return false;
  // A preposition starts a new noun phrase, so retain the first written link.
  if (/^(?:ruye|roye|tuye|baraye|vaseye)$/.test(prev)) return false;
  if (/[aeiou]ye$/.test(prev)) return true;
  if (resolve(prev, lex)?.endsWith('ه')) return false;
  return !!nominalRoot(prev.slice(0, -1), lex);
}

// A separated agent suffix may function as part of a single lexical
// compound. Allow productive taf‘il action nouns with the light verb
// kardan even when the dictionary only lists the first component.
function compoundAgent(head: string, previous: string | undefined, lex: LexLookup): boolean {
  if (!previous || !lex.dict || !head.endsWith('نده')) return false;
  const first = nominalRoot(previous, lex);
  return !!first && (lex.dict.has(first + ZWNJ + head) || lex.dict.has(first + head) ||
    (head === 'کننده' && /^ت..ی.$/.test(first) && lex.dict.has(first)));
}

/** With a source complement, passing a point competes with placing
 * an object. Preserve both the person ending and any detached auxiliary. */
function sourceReading(key: string, result: WordResult, lex: LexLookup, ctx: WordContext): WordResult {
  if (!ctx.afterAz || lex.stems?.has(key)) return result;
  const { fa } = result;
  let reading: string | undefined;
  if (/^nago?zasht/.test(key) && fa.startsWith('نگذاشت') &&
      !lex.stems?.has('gozasht') && !lex.stems?.has('gzasht') && !ctx.subjunctiveComplement) {
    reading = fa.replace('نگذاشت', 'نگذشت');
  }
  // Asking someone to do something takes a following subordinate clause.
  if (key === 'khaste' && fa === 'خسته' && !lex.stems?.has('khast') &&
      ctx.subjunctiveComplement && !/^(?:na|ne|mi|nemi|be)?(?:shod|shav|sh)(?:am|i|ad|im|id|and|an|in|e|o)?$/.test(ctx.nextKey ?? '')) {
    reading = 'خواسته';
  }
  return reading ? { fa: reading, alts: [fa, ...result.alts], source: 'morph' } : result;
}

export function convertGroup(words: string[], lex: LexLookup, astMode: AstMode, ctx: WordContext = {}): WordResult {
  const cs = words.map(canonical);
  if (cs.length === 1 && /^cia$/i.test(words[0]) && !lex.stems?.has(cs[0])) {
    return { fa: 'سی‌آی‌ای', alts: ['کیا'], source: 'lexicon' };
  }
  if (cs.length === 1) {
    if (cs[0] === 'mi' || cs[0] === 'nemi') return { fa: cs[0] === 'mi' ? 'می' : 'نمی', alts: [], source: 'morph' };
    const raw = convertWord(cs[0], lex, astMode, false, ctx);
    const result = ctx.afterAz ? sourceReading(cs[0], raw, lex, ctx) : raw;
    if (ctx.ezafeNext && (cs[0].endsWith('eye') || ctx.doubleEStem) && result.fa.endsWith('ه' + ZWNJ + 'ی') &&
        !lex.stems?.has(cs[0]) && !lex.stems?.has(cs[0].slice(0, -2))) {
      const head = result.fa.slice(0, -2);
      // In an Ezafe chain the preceding link already signals the
      // construction. Leave medial links implicit in running text.
      const prepositional = ctx.prevWord === 'be' && PREPOSITIONAL_HEADS.has(head);
      const location = (LOCALITIES.has(head) && REGIONS.has(ctx.nextFa ?? '')) ||
        (GEOGRAPHIC_LIMITS.has(head) && ADMINISTRATIVE_UNITS.has(ctx.nextKey ?? '')) ||
        (LOCAL_EVENTS.has(head) && (LOCALITIES.has(ctx.nextFa ?? '') || REGIONS.has(ctx.nextFa ?? '')));
      if (medialLink(ctx, lex) || prepositional || location || UNMARKED_LINKS.has(head) || implicitLink(head, ctx) ||
          implicitComplement(head, ctx, lex) || compoundAgent(head, ctx.prevWord, lex)) {
        return { fa: head, alts: [result.fa, ...result.alts], source: 'morph' };
      }
    }
    return result;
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
      const hasAux = cs[1] !== undefined && cs[1] in AUX_FA;
      const preferVerb = hasAux && !ctx.subjunctiveComplement;
      // Treat the group's auxiliary as the next word: abie ast → آبی‌است
      const raw = convertWord(c, lex, astMode, preferVerb, hasAux ? { nextKey: cs[1] } : {});
      const r = ctx.afterAz ? sourceReading(c, raw, lex, ctx) : raw;
      fa = r.fa;
      source = r.source;
      alts = r.alts;
      return;
    }
    if (pending) {
      const joined = pending + c;
      // A lexicon form of the joined verb wins, as for the attached spelling (mi aei → می‌آیی).
      const entry = lex.get(joined);
      fa =
        (entry?.fa.startsWith(pending === 'mi' ? 'می' : 'نمی') ? entry.fa : null) ??
        analyzeVerb(joined, astMode) ??
        (lex.dict ? analyzeVerbWithStems(joined, getVerbStems(), astMode, true) : null) ??
        PREFIX_FA[pending] + convertWord(c, lex, astMode).fa;
      pending = null;
      return;
    }
    if (c in DETACHED_SUFFIXES) fa += ZWNJ + DETACHED_SUFFIXES[c];
    else if (c in AUX_FA && endsWithE(prev)) {
      fa += (c === 'ast' && (astMode === 'space' || fa === 'همه') ? ' ' : ZWNJ) + AUX_FA[c];
    }
    else if (c === 'e') {
      // A detached Ezafe can follow the plural -āt, whereas the
      // possessive -at normally closes its noun phrase.
      if (i === 1 && prev.endsWith('at') && fa.endsWith('ت') && !fa.endsWith('ات') && !lex.stems?.has(prev)) {
        const key = prev.slice(0, -2);
        const noun = nominalRoot(key, lex);
        if (noun && fa === noun + 'ت' && !lex.stems?.has(key) &&
            (lex.dict?.has(noun + 'ات') || /[ؤئ]ا.$/.test(noun))) {
          alts = [fa, ...(lex.get(key)?.alts ?? []).map(a => a + 'ات'), ...alts];
          fa = noun + 'ات';
          source = 'morph';
        }
      }
      // After a vowel the link is written, as for ye. A silent final e (site) leaves a consonant.
      if (/[aeiou]$/.test(prev)) fa += fa.endsWith('ه') ? ZWNJ + 'ی' : /[او]$/.test(fa) ? 'ی' : '';
    } else if (c === 'ye') fa += fa.endsWith('ه') ? ZWNJ + 'ی' : 'ی';
    else fa += ZWNJ + convertWord(c, lex, astMode).fa;
  });
  if (pending) fa = pending === 'mi' ? 'می' : 'نمی';
  // Compare readings over the original span so corrections keep their key.
  // After final ی the link is unwritten. An article can open a new NP
  // after a prepositional phrase or a direct object marker.
  if (cs.length === 2 && cs[1] === 'ye' && !(cs[0] in PREFIX_FA)) {
    const head = fa.slice(0, -1).replace(/\u200c$/, '');
    if (head.endsWith('ی')) fa = head;
    alts = alts.flatMap((a) => (a.endsWith('ه') ? [a + ZWNJ + 'ی'] : /[او]$/.test(a) ? [a + 'ی'] : []));
    if (ctx.spacedYe && ctx.nextKey && (ctx.nextKey === 'bar' || !NO_EZAFE_BEFORE.has(ctx.nextKey))) {
      const article = head + ' یه';
      const measure = /^(?:livan|fenjun|botri|ghashogh|adad|nafar|kam|meghdar|zare|dafe|bare?|saat|daghighe|lahze)$/.test(ctx.nextKey);
      const object = cs[0] === 'ro' && ctx.prevWord && !NO_EZAFE_BEFORE.has(ctx.prevWord) &&
        !isVerbGroup([ctx.prevWord]) && (measure || ctx.ezafeCandidateOnly);
      const opensPhrase = NO_EZAFE_BEFORE.has(cs[0]) || /^(?:ruye|tuye|baraye|kashki|vali|vaghti)$/.test(cs[0]);
      const quantified = ctx.prevWord === 'har' && ctx.nextKey.endsWith('e');
      if (object || (opensPhrase && cs[0] !== 'ro') || readsAsArticle(cs[0], head, ctx) ||
          ((measure || quantified) && head.endsWith('ی') && !ctx.beforeAdjective)) {
        return { fa: article, alts: [fa, ...alts], source };
      }
      alts.unshift(article);
    }
    // A detached ye marks the link explicitly, but the writer may
    // prefer the unmarked spelling, just as with an attached -eye.
    if (head.endsWith('ه')) alts.splice(alts[0] === head + ' یه' ? 1 : 0, 0, head);
  }

  // Offer spaced, joined and single-word readings.
  const variants = fa.includes(ZWNJ) ? [fa.split(ZWNJ).join(' '), fa.split(ZWNJ).join('')] : [];
  // For a detached ye, other readings are more useful than respaced letters (دفعه ی, دفعهی).
  if (cs.length === 2 && cs[1] === 'ye' && variants.length) return { fa, alts: [...alts, variants[0]], source };
  const glued = convertWord(cs.join(''), lex, astMode).fa;
  const astFlip = fa.includes(ZWNJ + 'است')
    ? fa.replace(ZWNJ + 'است', ' است')
    : fa.includes(' است')
      ? fa.replace(' است', ZWNJ + 'است')
      : '';
  // Keep the article (علی یه) ahead of the joined word (علیه).
  if (alts[0]?.endsWith(' یه')) return { fa, alts: [...alts, glued], source };
  return { fa, alts: [astFlip, ...variants, glued, ...alts], source };
}

/** A Persian word starting with a letter, excluding punctuation and digits. */
export const PERSIAN_WORD = /^[\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC]/;

/** Short verb forms that analyzeVerb misses, including imperatives and copulas. */
const VERB_WORDS = new Set(['kon', 'sho', 'bash', 'ast', 'hast', 'nist', 'hastam', 'hasti', 'hastim', 'hastid', 'hastand']);
const PERSIAN_VERB = /^(?:ن?می\u200C|(?:است|هست|نیست|شد|شده|شود|کرد|کرده|کن|کند|کنید|بود|باشد)$)/;

type Following = 'none' | 'word' | 'adjective' | 'verb';

/** Index of the adjacent word in either direction, skipping horizontal space. */
function adjacent(items: (RawToken | Group)[], idx: number, dir: 1 | -1): number {
  for (let j = idx + dir; j >= 0 && j < items.length; j += dir) {
    const it = items[j];
    if ('words' in it || (it.type === 'raw' && PERSIAN_WORD.test(it.text))) return j;
    if (it.type !== 'space') break;
  }
  return -1;
}

const stripPersianPunct = (t: string) => t.replace(/[\u060C\u061B\u061F\u06D4]+$/, '');

function followsSource(
  items: (RawToken | Group)[], idx: number, mode: 'source' | 'movement' | 'request' = 'source',
): boolean {
  for (let distance = 1; distance <= 8; distance++) {
    idx = adjacent(items, idx, -1);
    if (idx < 0) break;
    const item = items[idx];
    const key = 'words' in item ? canonical(item.words[0]) : stripPersianPunct(item.text);
    if (key === 'az' || key === 'از' || (mode === 'movement' && /^(?:be|ta|به|تا)$/.test(key))) {
      if (distance <= 1) return false;
      if (mode !== 'request') return true;
      // These activity nouns describe what someone is tired of. Unknown
      // names and institutions can still be recipients of a request.
      const object = items[adjacent(items, idx, 1)];
      const head = object && ('words' in object ? canonical(object.words[0]) : stripPersianPunct(object.text));
      return !head || !/^(?:kar|dars|tamrin|varzesh|davandegi|khab|entezar|کار|درس|تمرین|ورزش|خواب|انتظار)(?:e|am|at|ash|ha|haye)?$/.test(head);
    }
    if (/^(?:ra|ro|ke|vali|ama|ast|bud|را|که|اما|ولی)$/.test(key)) break;
  }
  return false;
}

// "amade ast" may be a perfect or an adjective with a copula.
// Check for a dependent verb without crossing a clause or finite predicate.
function hasSubjunctive(items: (RawToken | Group)[], idx: number, astMode: AstMode, colloquial = false): boolean {
  for (let distance = 1; distance <= CLAUSE_LOOKAHEAD; distance++) {
    idx = adjacent(items, idx, 1);
    if (idx < 0) break;
    const item = items[idx];
    if (!('words' in item)) break;
    const key = canonical(item.words[0]);
    if (/^(?:va|ya|ama|vali|chon|agar|ast|bud|shod|kard)$/.test(key)) break;
    if (/^b[aeio].+(?:ad|and|am|id|im)$/.test(key) &&
        (analyzeVerb(key, astMode) || analyzeVerbWithStems(key, getVerbStems(), astMode, false))) return true;
    if (/^(?:kon|shav|dah|gir|rav)(?:ad|and|am|id|im)$/.test(key)) return true;
    if (colloquial && /^(?:b|n)(?:e|a|o)?r(?:am|i|e|im|in|id|an)$/.test(key)) return true;
    if (colloquial && /^b[aeio].+(?:an|in|am|e)$/.test(key) &&
        (analyzeVerb(key, astMode) || analyzeVerbWithStems(key, getVerbStems(), astMode, false))) return true;
    if (/^(?:ne)?mi/.test(key) && analyzeVerb(key, astMode)) break;
  }
  return false;
}

/** Read the neighboring words and identify an Ezafe-marked noun before this word. */
function neighbourContext(
  items: (RawToken | Group)[],
  idx: number,
  lex: LexLookup,
  astMode: AstMode,
): WordContext {
  const nextIndex = adjacent(items, idx, 1);
  const next = items[nextIndex];
  const afterNextIndex = next ? adjacent(items, nextIndex, 1) : -1;
  const afterNext = next ? items[afterNextIndex] : undefined;
  const faOf = (it: Group | RawToken | undefined) =>
    !it ? undefined : 'words' in it ? resolve(canonical(it.words[0]), lex) : stripPersianPunct(it.text);
  // Keep the hiatus of an explicit -eeye for coordinated action nouns.
  // Canonicalization alone turns ee into i and can change the noun.
  const spelling = afterNext && 'words' in afterNext ? afterNext.words[0] : '';
  const linked = /eeye$/i.test(spelling) && !lex.stems?.has(canonical(spelling))
    ? lex.dict?.lookup(canonical(spelling.slice(0, -4)) + 'ee', 1)[0] : undefined;
  const afterNextFa = linked && linked.cost <= 1 && linked.fa.endsWith('عه') ? linked.fa : faOf(afterNext);
  const afterNextKey = afterNext && 'words' in afterNext ? afterNext.words.map(canonical).join('') : undefined;
  // The next word may sit in the same group (shekast khord) or follow it.
  const third = afterNext ? items[adjacent(items, afterNextIndex, 1)] : undefined;
  const thirdKey = !afterNext
    ? undefined
    : 'words' in afterNext && afterNext.words.length > 1
      ? canonical(afterNext.words[1])
      : third && 'words' in third
        ? canonical(third.words[0])
        : undefined;
  const prevIndex = adjacent(items, idx, -1);
  const prev = items[prevIndex];
  let nextKey: string | undefined;
  let nextFa: string | undefined;
  if (next && 'words' in next) {
    nextKey = canonical(next.words[0]);
    nextFa = resolve(nextKey, lex);
  } else if (next) {
    nextFa = stripPersianPunct(next.text);
    if (nextFa === 'از') nextKey = 'az'; // Treat bade از ناهار like bade az nahar.
  }
  let afterNoun = false;
  if (prev && 'words' in prev) {
    const key = prev.words.map(canonical).join('');
    // An attributive adjective follows a noun with Ezafe: nahar bade saba → باد.
    afterNoun = carriesEzafe(key, prev.words[prev.words.length - 1], astMode);
  } else if (prev) {
    const fa = stripPersianPunct(prev.text);
    // In ناهار، bade saba, the punctuation separates the groups.
    afterNoun = fa === prev.text && !NO_EZAFE_BEFORE_FA.has(fa) && !PERSIAN_VERB.test(fa);
  }
  const own = items[idx];
  const typedEh = 'words' in own && /eh$/i.test(own.words[own.words.length - 1]);
  const prevWord = !prev ? undefined : 'words' in prev ? prev.words.map(canonical).join('') : stripPersianPunct(prev.text);
  const first = prev && (prevWord === 'o' || prevWord === 'va' || prevWord === 'ra' || prevWord === 'ro' || prevWord?.endsWith('e') ||
      (nextKey && 'words' in own && /e$/i.test(own.src)))
    ? items[adjacent(items, prevIndex, -1)] : undefined;
  const beforePrev = first && 'words' in first && first.words.length === 1 ? canonical(first.words[0]) : undefined;
  const coordinatedWith = prevWord === 'o' || prevWord === 'va' ? beforePrev : undefined;
  const subject = prevWord?.endsWith('e') ? first : undefined;
  const possessiveSubject = subject && 'words' in subject && possessiveEnding(canonical(subject.words.at(-1)!));
  return { nextKey, nextFa, afterNextFa, afterNextKey, thirdKey, afterNoun, typedEh, prevWord, beforePrev, possessiveSubject, coordinatedWith };
}

const resolve = (key: string, lex: LexLookup) => lex.get(key)?.fa ?? dictBest(lex.dict, key);

/**
  * Recognize an adjective with or without attached Ezafe (sorkhe → سرخ, tazeye → تازه).
  * A typed -eh signals a final ه, as in zardeh.
 */
function isAdjectiveKey(key: string, lex: LexLookup, typedEh = false): boolean {
  const fa = resolve(key, lex);
  if (fa && ADJECTIVES.has(fa)) return true;
  if (key.length < 3) return false;
  // Indefinite -i after long ā is written with a glide, even when
  // the resulting adjective is also a standalone abstract noun.
  if (!typedEh && key.endsWith('ayi')) {
    const root = lex.get(key.slice(0, -2))?.fa;
    if (root?.endsWith('ا') && ADJECTIVES.has(root)) return true;
  }
  // The indefinite ending can attach to the adjective of a noun phrase.
  if (!fa && key.endsWith('i') && ADJECTIVES.has(resolve(key.slice(0, -1), lex) ?? '')) return true;
  // Ezafe after -i can yield a derived adjective: tarikhie → تاریخی.
  // Require the same reading to win in conversion: marziye stays the name مرضیه.
  if (/[^aiou']i(?:ye|e)$/.test(key)) {
    const r = iEzafeStem(key, lex, lex.dict?.lookup(key, 1)[0]);
    return !!r && r.wins && (ADJECTIVES.has(r.fa) || !!r.derived);
  }
  // Written Ezafe after a vowel: tazeye, zibaye → تازه, زیبا.
  if (/[aeiou]ye$/.test(key)) {
    const baseFa = resolve(key.slice(0, -2), lex);
    return baseFa !== undefined && ADJECTIVES.has(baseFa);
  }
  if (typedEh || !/[^aeiou']e$/.test(key)) return false;
  const stemFa = resolve(key.slice(0, -1), lex);
  return stemFa !== undefined && ADJECTIVES.has(stemFa);
}

/**
  * Ezafe is excluded before را, conjunctions and prepositions
  * (zarde ra joda kardam → زرده را جدا کردم).
 */
const NO_EZAFE_BEFORE = new Set([
  'ra', 'ro', 'va', 'o', 'ke', 'ya', 'ta', 'az', 'ba', 'be', 'bar', 'dar', 'baraye', 'bara',
  'agar', 'age', 'amma', 'vali', 'chon', 'pas', 'ham', 'hata', 'balke', 'magar',
]);
const NO_EZAFE_BEFORE_FA = new Set(['را', 'و', 'که', 'یا', 'تا', 'از', 'با', 'به', 'بر', 'در', 'برای', 'اگر', 'اما', 'ولی', 'چون', 'پس', 'هم', 'حتی', 'بلکه', 'مگر']);

export function carriesEzafe(key: string, spelling: string, astMode: AstMode, nextKey?: string): boolean {
  if (nextKey && NO_EZAFE_BEFORE.has(nextKey)) return false;
  return /[^aeiou']e$|ye$/.test(key) && !/eh$/i.test(spelling) &&
    !NO_EZAFE_BEFORE.has(key) && !VERB_WORDS.has(key) && !analyzeVerb(key, astMode);
}

/** Classify the following token across horizontal space. */
function following(items: (RawToken | Group)[], idx: number, lex: LexLookup, astMode: AstMode): Following {
  for (let j = idx + 1; j < items.length; j++) {
    const next = items[j];
    if ('words' in next) {
      const key = next.words.map(canonical).join('');
      // dar closing the phrase is the noun "door": poshte dar → پشت در (#50).
      if (key === 'dar' && phraseEndsAt(items, j)) return 'word';
      if (NO_EZAFE_BEFORE.has(key)) return 'none';
      // Prefer the lexical adjective over a verb form: kare sakht → کار سخت.
      const lexFa = next.words.length === 1 ? lex.get(key)?.fa : undefined;
      if (lexFa && ADJECTIVES.has(lexFa)) return 'adjective';
      // Prefer the attributive reading after a noun: sale gozashte → سال گذشته.
      const own = items[idx];
      const ownKey = 'words' in own ? own.words.map(canonical).join('') : '';
      if (next.words.length === 1 && afterNounReading(key, ownKey) !== undefined) return 'adjective';
      if (VERB_WORDS.has(key) || analyzeVerb(key, astMode)) return 'verb';
      // For an adjective with its own Ezafe (sorkh e man), inspect the first part.
      const parts = next.words.map(canonical);
      const head = parts.length === 1 || (parts.length === 2 && (parts[1] === 'e' || parts[1] === 'ye')) ? parts[0] : null;
      return head && isAdjectiveKey(head, lex, /eh$/i.test(next.words[0])) ? 'adjective' : 'word';
    }
    if (next.type === 'raw' && PERSIAN_WORD.test(next.text)) {
      // Persian punctuation can be part of the same token: سرخ، → سرخ.
      const word = next.text.replace(/[\u060C\u061B\u061F\u06D4]+$/, '');
      if (NO_EZAFE_BEFORE_FA.has(word)) return 'none';
      return PERSIAN_VERB.test(word) ? 'verb' : ADJECTIVES.has(word) ? 'adjective' : 'word';
    }
    // A noun that commonly takes a number takes Ezafe before it: sale 1402 → سال ۱۴۰۲, while
    // dore 2 stays دوره ۲ (#50).
    if (next.type === 'number') {
      const own = items[idx];
      const ownKey = 'words' in own ? own.words.map(canonical).join('') : '';
      return NUMBERED_NOUNS.has(ownKey) ? 'word' : 'none';
    }
    if (next.type !== 'space') return 'none';
  }
  return 'none';
}

/** Nouns with Ezafe that commonly take a number: sale 1402, mahe 3, safheye 10 (#50). */
const NUMBERED_NOUNS = new Set([
  'sale', 'mahe', 'ruze', 'saate', 'hafteye', 'safheye', 'shomareye', 'kelase', 'otaghe', 'morede',
  'darse', 'fasle', 'bakhshe', 'ghesmate', 'marhaleye', 'jalaseye', 'nobate', 'dafeye', 'sathe', 'pelake',
]);

/** No word or number follows items[idx] before the end of the line or punctuation. */
function phraseEndsAt(items: (RawToken | Group)[], idx: number): boolean {
  for (let j = idx + 1; j < items.length; j++) {
    const t = items[j];
    if ('words' in t) return false;
    // A number can start the complement of the preposition: pare dar 3 saniye shod.
    if (t.type === 'number') return false;
    if (t.type !== 'space') return t.type !== 'raw' || !PERSIAN_WORD.test(t.text);
  }
  return true;
}


function keepProgressive(items: (RawToken | Group)[], idx: number, lex: LexLookup, astMode: AstMode): boolean {
  const info = clauseInfo(items, idx, lex, astMode);
  return info.miVerb || (info.subjectBefore && !info.anyVerb);
}

const CLAUSE_LOOKAHEAD = 12;

/** Clause-ending punctuation, including marks attached to a raw Persian word. */
const CLAUSE_END = /[.!?؟،,;؛]/;
/** Persian present tense with a ZWNJ after می or colloquial forms such as میاد. */
const PERSIAN_PRESENT = /^(?:ن?می\u200C|ن?میا(?:د|م|ی|ین|یم|ن)$)/;

/**
  * Search around dare for a following mi-/nemi- present or another verb;
  * also check for a preceding subject (in ketab dare aks).
 */
function clauseInfo(
  items: (RawToken | Group)[],
  idx: number,
  lex: LexLookup,
  astMode: AstMode,
): { miVerb: boolean; anyVerb: boolean; subjectBefore: boolean } {
  const stems = lex.dict ? getVerbStems() : null;
  let miVerb = false;
  let anyVerb = false;
  // The progressive verb is nearby, so cap lookahead to keep this scan linear
  // even in long passages without punctuation.
  let seen = 0;
  for (let j = idx + 1; j < items.length && !miVerb && seen < CLAUSE_LOOKAHEAD; j++) {
    const it = items[j];
    if ('words' in it || it.type === 'raw') seen++;
    if ('words' in it) {
      const key = it.words.map(canonical).join('');
      const fa =
        lex.get(key)?.fa ??
        analyzeVerb(key, astMode) ??
        (stems ? analyzeVerbWithStems(key, stems, astMode, true) : null) ??
        '';
      if (/^ن?می/.test(fa) && /^n?e?mi/.test(key)) miVerb = true;
      else if (
        VERB_WORDS.has(key) ||
        analyzeVerb(key, astMode) ||
        (stems && analyzeVerbWithStems(key, stems, astMode, false, true))
      )
        anyVerb = true;
      continue;
    }
    if (it.type === 'raw') {
      const word = stripPersianPunct(it.text);
      if (PERSIAN_PRESENT.test(word)) miVerb = true;
      else if (PERSIAN_VERB.test(word)) anyVerb = true;
      if (CLAUSE_END.test(it.text)) break;
      continue;
    }
    if (it.type === 'newline' || (it.type === 'punct' && CLAUSE_END.test(it.text))) break;
  }
  let subjectBefore = false;
  for (let j = idx - 1; j >= 0; j--) {
    const it = items[j];
    if ('words' in it) {
      const key = it.words.map(canonical).join('');
      subjectBefore = !NO_EZAFE_BEFORE.has(key) && !VERB_WORDS.has(key);
      break;
    }
    if (it.type === 'raw') {
      if (CLAUSE_END.test(it.text)) break;
      subjectBefore = !NO_EZAFE_BEFORE_FA.has(stripPersianPunct(it.text));
      break;
    }
    if (it.type !== 'space') break;
  }
  return { miVerb, anyVerb, subjectBefore };
}

/** Learning key for a neighbor written in Persian (paye من → من). */
export const rawKey = (text: string) => stripPersianPunct(normalizeChars(text));

/** Find the next learning key across punctuation up to the end of the line. */
export function nextWordKey(items: (RawToken | Group)[], idx: number): string | undefined {
  for (let j = idx + 1; j < items.length; j++) {
    const it = items[j];
    if ('words' in it) return it.words.map(canonical).join('');
    if (it.type === 'raw' && PERSIAN_WORD.test(it.text)) return rawKey(it.text);
    if (it.type === 'newline') return undefined;
  }
  return undefined;
}

/** True if only spaces and then clause-ending punctuation, a line break or the end of the text follow. */
function atClauseEnd(items: (RawToken | Group)[], idx: number): boolean {
  for (let j = idx + 1; j < items.length; j++) {
    const it = items[j];
    if ('words' in it) return false;
    if (it.type === 'space') continue;
    // opening brackets and quotes start the complement: esme (ali) keeps its Ezafe
    return it.type === 'newline' || (it.type === 'punct' && CLAUSE_END_PUNCT.test(it.text));
  }
  return true;
}

/** Punctuation that can end a clause: . ! ? , ; : … and closing brackets / quotes. */
const CLAUSE_END_PUNCT = /^[.!?,;:…،؛؟)\]}»]/;

/** Does an object marked with ro, ra or an attached -o (mano, kelido) precede in this clause? */
function hasObjectBefore(items: (RawToken | Group)[], idx: number): boolean {
  for (let j = idx - 1; j >= 0; j--) {
    const it = items[j];
    if ('words' in it) {
      const last = canonical(it.words[it.words.length - 1]);
      if (last === 'ro' || last === 'ra' || /^.{2,}[^aeiou]o$/.test(last)) return true;
    } else if (it.type === 'newline' || it.type === 'punct') return false;
  }
  return false;
}

export function readWordContext(
  items: (RawToken | Group)[], idx: number, item: Group, key: string, lex: LexLookup, astMode: AstMode,
): WordContext {
  const next = /eh$/i.test(item.words[item.words.length - 1]) ? 'none' : following(items, idx, lex, astMode);
  const request = canonical(item.words[0]) === 'khaste';
  const afterAz = request ? followsSource(items, idx, 'request') : /^nago?zasht/.test(key) && followsSource(items, idx);
  return {
    subjunctiveComplement: (((request || /^nago?zasht/.test(key)) && afterAz) ||
      (item.words.length === 2 && /^a?amade(?:ast|am|im|id|and)$/.test(key) &&
        !lex.stems?.has('amad') && !followsSource(items, idx, 'movement'))) &&
      !lex.stems?.has(canonical(item.words[0])) &&
      hasSubjunctive(items, idx, astMode, /^nago?zasht/.test(key)),
    afterAz,
    spacedYe: item.words.length === 2 && /\s/.test(item.src),
    typedPluralAfterP: /phaa?(ye)?$/i.test(item.src),
    doubleEStem: /eeye$/i.test(item.src) ? canonical(item.src.slice(0, -4)) + 'ee' : undefined,
    finalDoubleE: /ee$/i.test(item.src),
    ezafeNext: next === 'word' || next === 'adjective',
    ezafeCandidateOnly: next === 'verb',
    beforeAdjective: next === 'adjective',
    ...neighbourContext(items, idx, lex, astMode),
    keepProgressive: PROGRESSIVE_AUX.has(key) ? keepProgressive(items, idx, lex, astMode) : undefined,
    clauseEnd: atClauseEnd(items, idx),
    objectBefore: item.words.length === 2 && canonical(item.words[1]) === 'ye' && hasObjectBefore(items, idx),
  };
}
