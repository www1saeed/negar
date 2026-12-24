import { ADJECTIVES } from './adjectives';
import { DICT_CONFIDENT, DICT_FALLBACK, dictBest, getVerbStems, pinglishSkeleton } from './dictionary';
import type { SegmentSource } from './engine';
import { bodyContext, ezafeStem, EZAFE_PENALTY, EZAFE_PENALTY_BEFORE_ADJECTIVE, hamzaPlural, iEzafeStem } from './ezafe';
import type { LexLookup } from './lexicon';
import { analyzeNoun, nounAnalyses, verbAnalyses, analyzeVerbWithStems, AUX_FA, derivedNominal, formalPlural, nominalRoot, patternedNoun, splitUnknownMiVerb, type AstMode } from './morphology';
import { loanAlternatives, loanHiatus, loanSpelling, transliterate } from './translit';
import { partEnding } from './wordParts';
import { pairStrength } from './pairs';
import { copulaNext, endOfClause, afterNounReading, LEXICON_AFTER, LEXICON_PAIRS, predicateBoundary, PRONOUNS, PROGRESSIVE_AUX, temporalBeforeAz, temporalContext, type WordContext } from './wordContext';

export interface WordResult {
  fa: string;
  alts: string[];
  source: SegmentSource;
  /** Near-best readings eligible for a word-pair tie-break. */
  pairAlts?: string[];
}

/** Maximum score gap for a candidate to be considered by the pair pass. */
export const PAIR_MARGIN = 0.35;

const COUNT_UNITS = new Set(['دفعه', 'بار', 'مرتبه', 'لحظه', 'ساعت', 'دقیقه', 'ثانیه', 'روز', 'هفته', 'ماه', 'سال']);
const GLIDE_POSSESSIVES: Record<string, string> = {
  am: 'یم', at: 'یت', ash: 'یش', eman: 'یمان', etan: 'یتان', eshan: 'یشان',
};
// Only stems taking the learned Arabic plural accept -āt ahead of
// the second-person possessive -at. The plural can itself take a clitic.
const AT_NOUNS = new Set(['پیشنهاد', 'تعهد', 'سؤال', 'اظهار', 'انتقاد', 'تغییر', 'تصمیم', 'اقدام', 'اشتباه', 'گزارش',
  'نظر', 'آزمایش', 'سفارش', 'انتخاب', 'اعتراض', 'اختلاف', 'ارتباط', 'امتحان']);
const PERSON_NOUNS = new Set(['کودک', 'پسر', 'دختر', 'جوان', 'مرد', 'زن', 'بازیکن', 'حریف', 'هوادار', 'دانش‌آموز', 'استاد', 'کارمند', 'مدیر', 'معلم',
  'پدر', 'مادر', 'برادر', 'خواهر', 'اسیر', 'معترض', 'هم‌وطن', 'هموطن', 'کارگر', 'شهروند', 'بیمار', 'مسافر', 'پزشک']);
export function personNoun(key: string, lex: LexLookup): string | undefined {
  const word = nominalRoot(key, lex);
  return word && PERSON_NOUNS.has(word) ? word : undefined;
}

const CARDINAL = /^(?:sefr|yek|do|se|chahar|panj|shesh|haft|hasht|noh|dah|sad|hezar)$/;
const PERSIAN_MONTH = /^(?:farvardin|ordibehesht|khordad|tir|mordad|amordad|shahrivar|mehr|aban|azar|dey|bahman|esfand)$/;
const INSTITUTION_HEAD = /^(?:shoraye|dadgahe|divane|majmae|komiteye|madreseye|amuzeshe|maghamate|heyate)$/;
const FINANCIAL_HEAD = /^(?:nerkhe|gheymate|bazare|kharide|forushe|vaziyate|arzeshe|tabdile|enteghale|zakhayere)$/;
const COMPOUND_TAILS: Record<string, string> = {
  giri: 'گیری', sazi: 'سازی', shenasi: 'شناسی', nevisi: 'نویسی', dari: 'داری', rani: 'رانی',
};
const DETACHED_TAILS = new Map([
  ['avar', 'آور'], ['angiz', 'انگیز'], ['bakhsh', 'بخش'], ['gozari', 'گذاری'],
  ['saz', 'ساز'], ['rub', 'روب'], ['mand', 'مند'], ['pazir', 'پذیر'],
]);
const PREPOSITIONS = new Set(['baraye', 'vase', 'az', 'be', 'dar', 'ba', 'bara']);
const SPATIAL_NOUNS = new Set(['مقابل', 'کنار', 'پشت', 'روبرو', 'وسط', 'میان', 'نزدیک', 'زیر']);
const MEASURES = new Set(['میزان', 'وزن', 'حجم', 'طول', 'ارتفاع', 'عرض', 'تعداد', 'مقدار', 'اندازه', 'شمار']);
const LIGHT_VERB_NOUNS = new Set(['چاپ', 'کار', 'باز', 'بار', 'پاک', 'یاد', 'نام', 'خاک', 'قاب']);
const GIVEN_NAMES = new Set([
  'maryam', 'zahra', 'fateme', 'sara', 'amir', 'jafar', 'karim', 'saeed', 'hashem',
  'ali', 'hasan', 'hassan', 'hosein', 'hossein', 'reza', 'morteza', 'mohammad', 'mohamad',
  'mahmud', 'ahmad', 'akbar', 'abbas', 'mehdi', 'ebrahim', 'javad', 'mostafa', 'ghasem',
  'khalil', 'yusef', 'daniyal', 'esmail', 'shahriyar', 'omid', 'majid', 'hamid',
]);
const WESTERN_GIVEN_NAMES = new Set([
  'michael', 'maykel', 'mike', 'mayk', 'jonathan', 'jonatan', 'valter', 'moses', 'mozes',
  'david', 'deyvid', 'john', 'james', 'george', 'villiam', 'thomas', 'robert', 'charles', 'daniel',
]);
const PERSONAL_HEAD = /^(?:(?:havadar|tarafdar|mokhalef|hamkar|dust)ane|(?:hami|peyro)yane|aghaye|khanome)$/;
const AGENT_BASES = new Set([
  'mohafeze', 'varzesh', 'sanat', 'honar', 'khedmat', 'tamir', 'peyman', 'setam', 'khalaf', 'talab', 'bedeh',
]);
const ACTION_NOUNS = new Set(['توسعه', 'تولید', 'فروش', 'تعمیر', 'نصب', 'طراحی', 'ساز', 'نگهداری', 'بازسازی']);
const GEOGRAPHIC_HEADS = new Set([
  'mantagheye', 'nahiyeye', 'ostane', 'shahre', 'shahrestane', 'rustaye', 'gozargahe', 'pasgahe', 'navare',
]);
const MEDIA_HEADS = new Set(['ruznameye', 'majalleye', 'majaleye', 'shabakeye', 'haftenameye', 'nashriyeye']);
const OCCUPATIONS = new Set([
  'nevisande', 'mojri', 'honarpishe', 'bazigar', 'khanande', 'khabarnegar',
  'pazhuheshgar', 'bazikon', 'sarparast', 'modir', 'ostad', 'moalem', 'pezeshk',
  'morabi', 'ghazi', 'vakil', 'monshi', 'davar', 'kargardan', 'sardabir', 'mostanadsaz',
]);
const NAME_READINGS = new Map([
  ['atiye', 'عطیه'], ['sahar', 'سحر'], ['roya', 'رؤیا'], ['omid', 'امید'],
  ['shirin', 'شیرین'], ['saba', 'صبا'], ['sara', 'سارا'], ['bahar', 'بهار'],
]);
// Ezafe heads that normally take an activity as their complement.
const ACTIVITY_HEADS = new Set([
  'nahveye', 'tarze', 'raveshe', 'marahele', 'moghadamate', 'farayande',
  'hazineye', 'zamane', 'moddate', 'dasture', 'tarhe', 'amaliyate',
]);
const LIGHT_VERB = /^(?:na|ne|mi|nemi)?(?:kard|kon|shod|shav|dad|dah)(?:am|i|ad|im|id|and|e)?$/;

function nominalComplement(c: string, lex: LexLookup, ctx: WordContext): string | undefined {
  const prev = ctx.prevWord ?? '';
  if (lex.dict && !ctx.typedEh) {
    // A relational adjective in a chain of place names competes
    // with an independent personal name ending in -iye.
    if (GEOGRAPHIC_HEADS.has(prev) && ctx.ezafeNext && c.endsWith('iye')) {
      const stem = c.slice(0, -2);
      if (!lex.stems?.has(stem)) {
        const base = nominalRoot(stem.slice(0, -1), lex);
        if (base && /^(?:مرز|ساحل|جنگل|کوهستان|شمال|جنوب|شرق|غرب)$/.test(base)) return base + 'ی';
      }
    }
    // Distinguish cold and heat with written Ezafe from full nouns
    // such as sarmāye (capital).
    if (/^(?:sarma|garma)ye$/.test(c) && /^(?:hava|ab|badan|zamin|zemestan|tabestan)$/.test(ctx.nextKey ?? '')) {
      const root = nominalRoot(c.slice(0, -2), lex);
      if (root?.endsWith('ا')) return root + 'ی';
    }
  }
  // Coordination with another activity favours the verbal noun over
  // a homographic adjective, even after a neutral noun like kār.
  const coordinatedAction = (ctx.nextKey === 'va' || ctx.nextKey === 'o') &&
    ACTION_NOUNS.has(ctx.afterNextFa?.replace(/‌ی$/, '') ?? '');
  if (lex.dict && ctx.afterNoun && (ACTIVITY_HEADS.has(prev) || coordinatedAction)) {
    const root = c.replace(/(?:am|at|ash)$/, '');
    const entry = lex.get(root);
    if (entry?.alts.length && ADJECTIVES.has(entry.fa)) {
      const action = entry.alts.find(fa => getVerbStems().past.has(fa));
      if (action) return action + (root === c ? '' : GLIDE_POSSESSIVES[c.slice(root.length)].slice(1));
    }
  }
  if (ctx.afterNoun && /(?:haye|ate|ane)$/.test(prev)) {
    const plural = hamzaPlural(c, lex);
    if (plural) return plural;
  }
  // Spatial and measurement nouns can introduce a definite complement
  // before the verb parser interprets a prefix or the final -e.
  if (lex.dict && ctx.ezafeNext && !ctx.typedEh && /[^aeiouy]e$/.test(c) && !lex.get(c) && !lex.stems?.has(c.slice(0, -1))) {
    const definite = /^(?:in|an|un|hamin|haman|hamun)$/.test(ctx.nextKey ?? '');
    const spatial = definite || temporalContext(ctx) || PRONOUNS.has(ctx.nextFa ?? '') ||
      /^(?:tamame|hameye|sayer|har|chand)$/.test(ctx.nextKey ?? '');
    const measure = definite || ctx.nextKey?.endsWith('e') || ctx.nextFa?.endsWith('ها');
    // In a predicate after the object marker, initial ayn may be
    // unwritten in a fā‘il participle. Require the long-vowel pattern.
    if (definite && (prev === 'ra' || ctx.coordinatedWith || !ctx.afterNoun) && /^a[^aeiou]+e[^aeiou]+e$/.test(c)) {
      const hit = lex.dict.lookup("'a" + c.slice(0, -1), 1)[0];
      if (hit && hit.cost <= DICT_CONFIDENT && /^عا..$/.test(hit.fa)) return hit.fa;
    }
    if (spatial || measure) {
      const root = lex.dict.lookup(c.slice(0, -1), 1)[0];
      if (root && root.cost <= 1 && ((spatial && SPATIAL_NOUNS.has(root.fa)) ||
          (measure && MEASURES.has(root.fa)))) return root.fa;
    }
  }
  // The productive -dār adjective competes with a prefixed verb.
  // Require both an independently attested noun and the whole adjective.
  if (lex.dict && /dari?$/.test(c) && (ctx.afterNoun ||
      (c.endsWith('i') && (PREPOSITIONS.has(prev) || ctx.coordinatedWith)))) {
    const key = c.replace(/i$/, '');
    const stem = key.slice(0, -3);
    if (stem.length >= 2 && !lex.stems?.has(key)) {
      const root = lex.get(stem);
      const nouns = root ? [root.fa, ...root.alts] :
        lex.dict.lookup(stem, 3).filter(h => h.cost <= DICT_CONFIDENT).map(h => h.fa);
      const adjectives = lex.dict.lookup(key).filter(h => h.cost <= DICT_CONFIDENT && h.fa.endsWith('دار'));
      for (const noun of nouns) {
        if (noun.length >= 3 && adjectives.some(h => h.fa === noun + 'دار')) return noun + (c.endsWith('i') ? 'داری' : 'دار');
      }
    }
  }
}

const SOLUTION_ENDINGS: Record<string, string> = { '': '', e: '', i: 'ی', ha: '‌ها', haye: '‌های', hayi: '‌هایی' };
const DOCUMENT_HEAD = /^(?:ghanun|dastur|raye|nazar|gofteye|amar|gozaresh|barname|gharar|mosavabe|band|made)$/;

/** Resolve homophones in compound nouns and prepositional phrases. */
function compoundReading(c: string, lex: LexLookup, ctx: WordContext): string | undefined {
  const prev = ctx.prevWord ?? '';
  const next = ctx.nextKey ?? '';
  if (c === 'gole' && next === 'be' && /^(?:khodi|khodiye)$/.test(ctx.afterNextKey ?? '') &&
      !ctx.typedEh && !lex.stems?.has('gol')) return 'گل';
  if (c === 'asar' && /^(?:in|an|hameye|chand|tamame)$/.test(prev) &&
      /^(?:sabk|edabi|honari|bastani|tarikhi|farhangi|nevisande|shaaer)/.test(next)) return 'آثار';
  if (/^(?:afarin|aafarin)and$/.test(c) && /^(?:hadese|fajee|bohran|eghteshash|janjal|shoghl|kar|omid)$/.test(prev) &&
      !lex.stems?.has(c.slice(0, -3))) return 'آفرینند';
  if (c === 'gozashte' && /^(?:bazkhani|morur|yadavari|barresiye|tahlile|khaterehaye)(?:ye|e)?$/.test(prev)) return 'گذشته';
  if (c === 'bazi' && (/^(?:anha|inha|mardom|afrad|kasan|vaghtha)$/.test(next) ||
      (next === 'az' && /^(?:ma|shoma|anha|inha|mardom|afrad|kasan|.+ha)$/.test(ctx.afterNextKey ?? ''))) &&
      !ctx.afterNoun && !PREPOSITIONS.has(prev) && prev !== 'baraye' &&
      !/^(?:in|an|yek|har|do|se)$/.test(prev)) return 'بعضی';
  if (c === 'hak' && /^(?:kard|mikon|shod|mishav)/.test(next) &&
      !/^(?:ruye|bar|sang|chub|felez|esme?|name?)$/.test(prev) &&
      !/^(?:esm|nam|harf|matn|tarh|ruye|sang)e?$/.test(ctx.afterNextKey ?? '')) return 'هک';
  if (c === 'ali' && (/^(?:kheyli|besyar|vaghean|kamelan)$/.test(prev) ||
      /^(?:khub|ziba|monaseb|daghigh|ghavi)$/.test(ctx.coordinatedWith ?? '') ||
      (next === 'be' && ctx.afterNextKey === 'nazar' && /^mires/.test(ctx.thirdKey ?? '')))) return 'عالی';
  if (c === 'adi' && ((ctx.afterNoun && !PERSONAL_HEAD.test(prev)) ||
      /^(?:mi|ne|nemi)?(?:shav|shod|gard|kon|kard|bud)(?:an|and|ad|am|id|im|i|e)?$/.test(next))) return 'عادی';
  if (c === 'sale' && PERSONAL_HEAD.test(prev) && ctx.typedEh) return 'صالح';
  if (c === 'mesri' && /(?:an|ha|haye|ane)$/.test(prev) && !/^(?:bimari|maraz|virus|afunat)/.test(prev)) return 'مصری';
  if (c === 'shiye' && /^(?:mazhab|emami|esna|alavi|esmaili|sonni)/.test(next)) return 'شیعه';
  if (c === 'shebhe' && /^(?:nezami|dolati|jazire|ghare|elmi|ghanuni|ensani)/.test(next)) return 'شبه';
  if (c === 'sarayi' && /^(?:naghme|sher|madihe|marsiye|ghazal|dastan|hemase|avaz)$/.test(prev)) return 'سرایی';
  if (c === 'noi' && prev === 'be' && !lex.stems?.has('no')) return 'نوعی';
  if (c === 'jayi' && /^(?:be|dar|az|ta)$/.test(prev) && /^(?:na|ne|nemi)(?:r[ae]s|raft|rav|bud|dar|did|yaf|mand)/.test(next)) return 'جایی';
  if (c === 'bad' && next === 'az' && /^(?:belafasele|kami|modati|dorost|andaki)$/.test(prev)) return 'بعد';
  if (c === 'paye' && /^(?:kar|sandogh|saf|dars|sohbat|sahne)(?:ha|haye|e)?$/.test(next) &&
      !ctx.typedEh && !lex.stems?.has('pa')) return 'پای';
  if (c === 'damha' && /^(?:zebhe|khurake|galleye|negahdariye|parvareshe|goshte)$/.test(prev)) return 'دام‌ها';
  if (/^(?:ketabe|majmueye|daftare|ghalebe|matne)$/.test(prev) && !lex.stems?.has('sher')) {
    const poem = /^sher(am|at|ash|eman|etan|eshan)$/.exec(c);
    if (poem) return 'شعر' + GLIDE_POSSESSIVES[poem[1]].slice(1);
  }
  if (c === 'flashe' && /^(?:durbin|aksi|mobile|gushi)/.test(next) && !lex.stems?.has('flash')) return 'فلاش';
  if (c === 'jozve' && /^(?:yek[i]?|in|an|behtarin|mohemtarin|avalin|akharin)$/.test(next)) return 'جزو';
  if (c === 'hast' && /^(?:modat|sal|mah|ruz|hafte|gharn)$/.test(prev) &&
      /^(?:ke|.+(?:ad|and|im|id|am))$/.test(next)) return 'هاست';
  if (c === 'davam' && /^(?:biavar|miavar|avard|dar|dasht)/.test(next)) return 'دوام';
  if (c === 'talashi' && /^(?:baraye|dar|be|nakard|nemikonad)$/.test(next)) return 'تلاشی';
  if (c === 'vazne' && /^bardar(?:i|an|ane|ha)?$/.test(next)) return 'وزنه';
  if (prev === 'vazne' && c === 'bardar') return 'بردار';
  if (c === 'gozari' && /^(?:bomb|min|sarmaye|nam|ghimat|gheymat|asar|siyasat|ghanun)$/.test(prev)) return 'گذاری';
  // A separated past stem may complete a noun with its own Ezafe.
  // Require a preposition before the compound to exclude perfect verbs.
  if (ctx.ezafeNext && !ctx.typedEh && ctx.beforePrev && PREPOSITIONS.has(ctx.beforePrev) &&
      c.endsWith('e') && prev.length >= 3 && lex.dict && !lex.stems?.has(prev) && !lex.stems?.has(c.slice(0, -1))) {
    const root = c.slice(0, -1);
    const past = dictBest(getVerbStems().past, root);
    const head = past && nominalRoot(prev, lex);
    if (past && head && lex.dict.has(head + past)) return past;
  }
  // Verify a separated compound against the joined dictionary entry.
  // Preserve the two editable spans and any independently learned head.
  const tail = DETACHED_TAILS.get(c);
  if (tail && lex.dict && prev.length >= 2 && !lex.stems?.has(prev)) {
    // Productive sweepers and clearing tools can lack a joined entry.
    if (c === 'rub' && /^(?:min|barf|khak|ghobar|kuche|khiaban|dud|ab)$/.test(prev)) return tail;
    const joined = lex.dict.lookup(prev + c, 4).find(h => h.cost <= 1.5 && h.fa.endsWith(tail));
    if (joined) {
      const head = joined.fa.slice(0, -tail.length).replace(/‌$/, '');
      if (lex.get(prev)?.fa === head || lex.dict.lookup(prev, 4).some(h => h.fa === head && h.cost <= 1)) return tail;
    }
  }
  // Distinguish the aviation adjective from Hawaii and the participle حاوی.
  if (/^havay?i$/.test(c) && !lex.stems?.has('hava') &&
      /^(?:hamleye|mohasereye|niruye|masire|rahe|pole|khatte|parvaze|padafande|defae|hamlonaghle)$/.test(prev)) return 'هوایی';
  // A separated compound can end its first component in silent heh.
  // Only restore it when the whole compound and second stem agree.
  if (c.endsWith('e') && ctx.nextKey && !lex.stems?.has(c.slice(0, -1))) {
    const tail = ctx.nextKey.replace(/ane$/, '');
    const compound = lex.get(c + tail)?.fa;
    if (compound?.includes('‌') && !lex.stems?.has(tail)) {
      const [head, second] = compound.split('‌');
      if (head.endsWith('ه') && second === lex.get(tail)?.fa) return head;
    }
  }
  if (c === 'sorati' && ctx.coordinatedWith && /^(?:ravan|sari|tond|tahajomi|ghodrati)$/.test(ctx.coordinatedWith)) return 'سرعتی';
  if (c === 'name' && !ctx.typedEh && !lex.stems?.has('nam') && ctx.afterNextKey === 'ra' &&
      /^(?:elam|sabt|zikr|entekhab|fash|taghir)$/.test(ctx.thirdKey ?? '')) return 'نام';
  if (c === 'sayyare' && ctx.afterNoun && !ctx.typedEh && !lex.stems?.has('sayyar') &&
      /^(?:bishtar|kamtar|digar|jadid)i?$/.test(ctx.nextKey ?? '')) return 'سیار';
  if (c === 'behal' && prev === 'ta') return 'به‌حال';
  if (c === 'dor' && /^(?:o|va)$/.test(ctx.nextKey ?? '') && /^bar[eai]?$/.test(ctx.afterNextKey ?? '')) return 'دور';
  if (prev === 'rah' && c.startsWith('hal') && !lex.stems?.has('hal')) {
    const tail = SOLUTION_ENDINGS[c.slice(3)];
    if (typeof tail === 'string') return 'حل' + tail;
  }
  if (c === 'ja' && prev === 'be' && /^(?:ne)?mi(?:gozar|zar)/.test(ctx.nextKey ?? '')) return 'جای';
  if (c === 'badi' && !lex.stems?.has('bad') && /^(?:magham|rotbe|marhale|ghesmat|safhe|jalase|nobat|ruz|sal|mah|hafte|hamle|mosabeghe|bazi)haye$/.test(prev)) return 'بعدی';
  if (c === 'badi' && !lex.stems?.has('bad') && !copulaNext(ctx) && /^(?:marhale|safhe|jalase|hafte|hamle|mosabeghe)ye$/.test(prev)) return 'بعدی';
  if (c === 'velayat' && /^(?:hameye|tamame|sayer|chand)$/.test(prev)) return 'ولایات';
  if (c === 'zade' && /(?:ari|ani|adi|avi|ei)$/.test(prev) && !copulaNext(ctx) &&
      /^(?:be|az|dar|ba|ra|va|goft)$/.test(ctx.nextKey ?? '')) return 'زاده';
  if (c === 'tebghe' && !ctx.typedEh && !lex.stems?.has('tebgh')) {
    const head = /^(?:in|an|hamin|haman)$/.test(ctx.nextKey ?? '') ? ctx.afterNextKey : ctx.nextKey;
    if (head && DOCUMENT_HEAD.test(head)) return 'طبق';
  }
  if (c === 'janebeye' && /^(?:hame|yek|do|se|chand)$/.test(prev)) return 'جانبه';
  if (c === 'abade' && /^(?:mokhtalef|motefavet|gunagun|bozorg|kuchak|jadid)e?$/.test(ctx.nextKey ?? '')) return 'ابعاد';
  // An adverb in -ane can precede a light verb. A field of activity
  // instead favours the plural agent noun with unwritten Ezafe.
  if (c === 'faalane' && ctx.ezafeNext && !ctx.typedEh && !ctx.afterNoun && !lex.stems?.has('faal') &&
      /^(?:mohit|siasi|ejtemai|madani|farhangi|hoghugh|sanat|bazar|eghtesadi|resane|bakhsh|varzesh)/.test(ctx.nextKey ?? '')) {
    return lex.get(c.slice(0, -1))?.fa;
  }
  if (c === 'amade' && /^(?:payin|bala|birun|jelo|aghab|pish|baz|komak|didar|khastegari|pishvaz)$/.test(prev) && copulaNext(ctx) &&
      !lex.stems?.has('amad')) return 'آمده';
  if (c === 'khandan' && GIVEN_NAMES.has(prev)) return 'خندان';
}

/** Recover omitted spaces and distinguish predicate -e from a nominal link. */
function phraseReading(c: string, lex: LexLookup, ctx: WordContext, astMode: AstMode, verb?: string): string | undefined {
  const prev = ctx.prevWord ?? '';
  // Between two personal names the Arabic patronymic loses its alif.
  if (/^(?:ebn|ibn)e?$/.test(c) && GIVEN_NAMES.has(prev) && GIVEN_NAMES.has(ctx.nextKey ?? '') &&
      !ctx.typedEh && !lex.stems?.has(c.replace(/e$/, ''))) return 'بن';
  if (c === 'gozashteye' && ctx.afterNoun && !lex.stems?.has('gozashte') &&
      !lex.stems?.has('gozasht') && PRONOUNS.has(ctx.nextFa ?? '')) return 'گذشته';
  if (c === 'yang' && /(?:ong|ung|ing|ang)$/.test(prev)) return 'یانگ';
  if (c === 'areze' && /^(?:in|an|yek|har|hich|chenin)$/.test(prev) &&
      !LIGHT_VERB.test(ctx.nextKey ?? '')) return 'عارضه';
  if (c === 'yekome' && !ctx.typedEh && PERSIAN_MONTH.test(ctx.nextKey ?? '') && !lex.stems?.has('yekom')) return 'یکم';
  if (ctx.ezafeNext && !ctx.typedEh && !lex.stems?.has(c.slice(0, -1))) {
    // A linked infinitive can share its skeleton with an adjective
    // ending in -ani. Require an unambiguous past and attested derivative.
    if (lex.dict && /[dt]ane$/.test(c) && c.length >= 6 && !lex.stems?.has(c.slice(0, -3))) {
      const [past, other] = getVerbStems().past.lookup(c.slice(0, -3), 2);
      if (past && past.cost <= DICT_CONFIDENT && past.cost !== other?.cost && lex.dict.has(past.fa + 'نی')) {
        return past.fa + 'ن';
      }
    }
    if (c === 'neshaste' && PRONOUNS.has(ctx.nextFa ?? '')) return 'نشست';
    const next = ctx.nextKey ?? '';
    if (c === 'name' && PRONOUNS.has(ctx.nextFa ?? '')) return 'نام';
    if (c === 'naghshe' && /^(?:khod|man|to|u|ma|shoma|anha)$/.test(next)) return 'نقش';
    if (c === 'peykare' && PRONOUNS.has(ctx.nextFa ?? '')) return 'پیکر';
    if (c === 'arze' && prev === 'dar' && CARDINAL.test(next)) return 'عرض';
    if (c === 'moghabele' && prev === 'dar') return 'مقابل';
    if (c === 'gheyde' && prev === 'be') return 'قید';
    if (c === 'forme' && /^(?:dar|az|be)$/.test(prev)) return 'فرم';
    if (c === 'shomare' && /(?:an|ha|haye)$/.test(next) && !/^(?:telefon|hesab|pelak)/.test(next)) return 'شمار';
    if (c === 'omre' && !/^(?:mofrade|tamato|haj)$/.test(next)) return 'عمر';
    if (c === 'tebbe' && !lex.stems?.has('teb')) return 'طب';
    if (c === 'navarde' && /^(?:karkhaneye|kargahe|khatte|sanaate|dastgahe|vahede)$/.test(prev)) return 'نورد';
    if (c === 'emarate' && /^(?:mottahede|motahede|arabi)(?:ye|e)?$/.test(next)) return 'امارات';
    if (c === 'rade' && /^(?:padafand|nezami|havayi|toopkhane|tupkhane|topkhane)/.test(next)) return 'رعد';
    if (c === 'takhtiye' && /^(?:salone|varzeshgahe|meydane|khiabane|majmueye)$/.test(prev)) return 'تختی';
    const readBack = c.endsWith('iye') && lex.get(c.slice(0, -2))?.fa;
    if (readBack && /خوانی$/.test(readBack)) return readBack;
    if (c === 'name' && WESTERN_GIVEN_NAMES.has(next)) return 'نام';
    if (c === 'manteghe' && /^(?:in|an|hamin|haman|man|to|u|ma|shoma|anha)$/.test(next)) return 'منطق';
    if (c === 'mane' && /^(?:shamele|ghanune|tarhe|dasture|hokme)$/.test(prev) && !PRONOUNS.has(ctx.nextFa ?? '')) return 'منع';
    if (c === 'eslahe' && /^(?:ghanun|vaziyat|sakhtar|ayinname|raftar|ravish)/.test(next)) return 'اصلاح';
    if (c === 'shekare' && prev === 'az' && /^(?:in|an|heyvan|ahu|parande|mahi|hadef|hadaf)/.test(next)) return 'شکار';
    if (c === 'makane' && !GIVEN_NAMES.has(next)) return 'مکان';
    if (c === 'mashruhe' && !ctx.afterNoun) return 'مشروح';
    // Final ayn may be pronounced only as a vowel before Ezafe.
    if (/[iu]e$/.test(c)) {
      const base = lex.get(c.slice(0, -1))?.fa;
      if (base?.endsWith('ع')) return base;
    }
    if (c === 'badiye' && !lex.stems?.has('bad') && !lex.stems?.has('badi') && /^(?:gozine|marhale|jalase|hafte|dore|safhe|mosabeghe)ye$/.test(prev)) return 'بعدی';
    if (c === 'kharide' && /(?:omin|avvalin|avalin|akharin)$/.test(prev)) return 'خرید';
    if (c === 'ghazayiye' && /^(?:dastgahe|nezame|maghamate|marajee|parvandeye|hokme)$/.test(prev)) return 'قضایی';
    if (c === 'foriye' && ctx.afterNoun && !CARDINAL.test(next) && !/^(?:mah|tarikh|ruz|sale?)e?$/.test(prev)) return 'فوری';
    if (c === 'madarhaye' && !lex.stems?.has('madar') && /^(?:chapi|elektriki|elektroniki|barghi|manteghi|mojtame)/.test(next)) return 'مدارهای';
    if (c === 'polhaye' && !lex.stems?.has('pol') && /^(?:khiaban|shahr|rud|jade|otuban|bozorgrah)/.test(next)) return 'پل‌های';
    if (c === 'suthaye' && /^(?:davar|morabbi|payan|shoru)/.test(next)) return 'سوت‌های';
    if (c === 'nabude' && /^(?:dalile|ellate|sababe|khatere)$/.test(prev)) return 'نبود';
    if (c === 'halle' && /^(?:tamame|hameye|moshkel|masale|ekhtelaf|bohran|moama)/.test(ctx.nextKey ?? '')) return 'حل';
    if (c === 'jame' && /^(?:jahani|hazfi|mellat|ghahreman|bashgah|orupa|asia)/.test(ctx.nextKey ?? '')) return 'جام';
    if (c === 'name' && /^(?:pedar|madar|khanevadegi|shenasname|karbari)/.test(ctx.nextKey ?? '')) return 'نام';
  }
  if (c === 'arz' && FINANCIAL_HEAD.test(prev)) return 'ارز';
  if (c === 'fasle' && PREPOSITIONS.has(prev) && !ctx.typedEh && !lex.stems?.has('fasl') &&
      /^(?:bahar|tabestan|payiz|paiz|zemestan)e?$/.test(ctx.nextKey ?? '')) return 'فصل';
  // The formal verb noun vaq' takes nahādan or gozāshtan.
  if (c === 'vaghi' && /^(?:na|ne|mi|nemi)?(?:nah|neh|gozar|gozasht)(?:am|i|ad|im|id|and|e)?$/.test(ctx.nextKey ?? '')) return 'وقعی';
  if (c === 'bad' && /^(?:ra|ro)$/.test(prev) && /^(?:khod|khodam|khodat|khodash|khodeman|khodetan|khodeshan|lastik|tup|badkonak)$/.test(ctx.beforePrev ?? '') &&
      /^(?:ne)?mi(?:zan|zad)(?:am|i|ad|im|id|and|e|an)?$/.test(ctx.nextKey ?? '')) return 'باد';
  if (/^a?ali(?:ye)?$/.test(c) && INSTITUTION_HEAD.test(prev) && !ctx.typedEh && !lex.stems?.has('ali')) return 'عالی';
  // In coordinated binomials the second term may share its consonants
  // with the first while retaining a distinct long vowel.
  if (c === 'aman' && ctx.coordinatedWith === 'amn') return 'امان';
  if (c === 'naf' && /^(?:ne)?mibar(?:am|i|ad|im|id|and)$/.test(ctx.nextKey ?? '')) return 'نفع';
  if (c === 'and' && ctx.clauseEnd && prev && !ctx.afterNoun && nominalRoot(prev, lex)) return 'اند';
  // The plural of a passive participle keeps both parts of the
  // construction, even when one part resembles a verbal noun.
  if (c === 'shodegan' && prev && !lex.stems?.has('shode') && !GEOGRAPHIC_HEADS.has(prev) &&
      !PREPOSITIONS.has(prev) && (!ctx.afterNoun || prev.endsWith('e'))) return 'شدگان';
  if (ctx.nextKey === 'shodegan' && c.endsWith('e') && lex.dict && !lex.stems?.has(c.slice(0, -1))) {
    const past = dictBest(getVerbStems().past, c.slice(0, -1));
    if (past && lex.dict.has(past + 'ه')) return past + 'ه';
  }
  const compound = compoundReading(c, lex, ctx);
  if (compound) return compound;
  if (c === 'bad' && !copulaNext(ctx) &&
      /^(?:saniye|daghighe|saat|ruz|hafte|mah|sal|lahze|marhale|daghayeghi)$/.test(prev)) return 'بعد';
  // An attested final -shā in a light verb construction can otherwise
  // split into a stem ending in s and plural -hā.
  if (c.endsWith('sha') && LIGHT_VERB.test(ctx.nextKey ?? '') && !lex.stems?.has(c.slice(0, -2))) {
    const noun = lex.dict?.lookup(c).find(h => h.cost <= 1 && h.fa.endsWith('شا'));
    if (noun) return noun.fa;
  }
  if (ctx.afterNoun && c.endsWith('iye') && PREPOSITIONS.has(ctx.nextKey ?? '') && !ctx.typedEh) {
    const root = lex.get(c.slice(0, -2))?.fa;
    if (root?.endsWith('ی') && ADJECTIVES.has(root)) return root;
  }
  if (/^ghaza(?:yi|i)$/.test(c) &&
      /^(?:hoghughi|edari|entezami|dolati|ghanuni|amniyati)$/.test(ctx.coordinatedWith ?? '')) return 'قضایی';
  if (verb && c.endsWith('i') && !lex.stems?.has(c.slice(0, -1)) &&
      (PREPOSITIONS.has(prev) || ctx.afterNoun)) {
    // Attributive -i on an adjective competes with the second person past.
    const root = lex.get(c.slice(0, -1))?.fa;
    if (root && ADJECTIVES.has(root) && !/[اوهی]$/.test(root) &&
        (PREPOSITIONS.has(prev) || /^(?:dar|bar|az|ra|ro|ba|bud|ast|nist|gharar|vojud)$/.test(ctx.nextKey ?? ''))) {
      return root + 'ی';
    }
  }
  if (c === 'dore' && CARDINAL.test(prev) && !lex.stems?.has('dor')) return 'دوره';
  if (c === 'bazi' && /^(?:vaght|ruz|sal|shab|saat|mah)ha(?:ye)?$/.test(ctx.nextKey ?? '')) return 'بعضی';
  if (c === 'ust' && ctx.nextKey === 'ke') return 'اوست';
  if (c === 'shaki' && /^(?:nist|nabud|nadaram|nadarim)$/.test(ctx.nextKey ?? '')) return 'شکی';
  // Prepositional complements take the noun with unwritten Ezafe.
  // Preserve explicit final heh and independently learned stems.
  if (ctx.ezafeNext && !ctx.typedEh && !lex.stems?.has(c.slice(0, -1))) {
    if (prev === 'dar' && c === 'peye') return 'پی';
    if ((prev === 'dar' || prev === 'az') && c === 'miyane') return 'میان';
    if (c === 'eyalate' && /^motahede(?:ye)?$/.test(ctx.nextKey ?? '')) return 'ایالات';
    // An attributive comparative retains its suffix before Ezafe.
    if (ctx.afterNoun && c.endsWith('tare')) {
      const base = nominalRoot(c.slice(0, -4), lex);
      if (base && ADJECTIVES.has(base)) return base + '‌تر';
    }
    if (c === 'masule' && !GEOGRAPHIC_HEADS.has(prev) && !PREPOSITIONS.has(prev) &&
        /(?:haye|ane|ate)$/.test(ctx.nextKey ?? '')) return 'مسئول';
    if (c === 'moghabele' && !PREPOSITIONS.has(ctx.nextKey ?? '') &&
        !PREPOSITIONS.has(prev) && !ctx.beforeAdjective && !ctx.afterNoun &&
        !LIGHT_VERB.test(ctx.nextKey ?? '')) return 'مقابل';
    if (c === 'sorate' && /^(?:bala|kam|ziad|payin|motevaset|monaseb)(?:yi|i|ye|e)?$/.test(ctx.nextKey ?? '')) return 'سرعت';
    // Agent nouns and job titles after a count or in a coordination.
    if ((CARDINAL.test(prev) || prev === 'va' || prev === 'o') && /[^aeiou]e$/.test(c)) {
      const base = lex.get(c.slice(0, -1))?.fa;
      if (base && /^(?:عامل|مسئول|داور|معلم|مدیر|وزیر|نماینده|کارمند)$/.test(base)) return base;
    }
    if (c === 'daste' && /^(?:be|dar|az|tavasote|ba)$/.test(prev) && !ctx.beforeAdjective &&
        !/^(?:gol|aval|dovom|sevom|\d+)$/.test(ctx.nextKey ?? '')) return 'دست';
    if (c === 'tavile' && (ctx.afterNoun || prev === 'o' || prev === 'va')) return 'طویل';
    if (c === 'bare' && /^(?:in|an|hamin|haman)$/.test(prev)) return 'باره';
  }
  // A publication title can start with an English s-cluster typed
  // with an initial support vowel (star, sport, sky).
  if (MEDIA_HEADS.has(prev) && /^e?s[ptk]/.test(c)) {
    const title = lex.get(c.replace(/^e/, ''))?.fa;
    if (title?.startsWith('اس')) return title;
  }
  if (lex.dict && ctx.nextKey) {
    // A personal name can precede an appositive job title. In a list
    // of occupations the second title can itself carry unwritten Ezafe.
    if (OCCUPATIONS.has(ctx.nextKey) && NAME_READINGS.has(c) && !ctx.afterNoun) return NAME_READINGS.get(c);
    if (ctx.coordinatedWith && OCCUPATIONS.has(ctx.coordinatedWith) && ctx.ezafeNext &&
        c.endsWith('iye') && OCCUPATIONS.has(c.slice(0, -2))) {
      const title = nominalRoot(c.slice(0, -2), lex);
      if (title?.endsWith('ی')) return title;
    }
    // Keep an attested adverb distinct from a time noun with Ezafe.
    if (ctx.ezafeNext && (PRONOUNS.has(ctx.nextFa ?? '') || ctx.beforeAdjective) &&
        c.endsWith('e') && lex.get(c)?.fa === 'امروزه') {
      return lex.get(c.slice(0, -1))?.fa;
    }
    // An attributive link before a personal name can introduce a
    // genitive rather than a whole word ending in silent heh.
    if (ctx.ezafeNext && !ctx.typedEh && GIVEN_NAMES.has(ctx.nextKey) && c.endsWith('e')) {
      const noun = lex.get(c.slice(0, -1))?.fa;
      if (noun && /^(?:عدل|نام|کتاب|کار|دست|سخن|پیام|حکم)$/.test(noun)) return noun;
    }
    // Titles before personal names, as distinct from the pilgrimage.
    if (/^haa?j$/.test(c) && GIVEN_NAMES.has(ctx.nextKey)) return 'حاج';
    // An adverbial before a new phrase, unlike be surat + adjective.
    if (prev === 'be' && c === 'sorat' && (PREPOSITIONS.has(ctx.nextKey) ||
        /^(?:barkhi|bazi|hame|hichkas|har|chand|tamami)$/.test(ctx.nextKey))) return 'سرعت';
  }
  // An occupational suffix can be separated from its base by a space.
  if (AGENT_BASES.has(prev) && /^kaa?raa?ne?$/.test(c) && !ctx.typedEh &&
      !lex.stems?.has('kar') && (!c.endsWith('e') || ctx.ezafeNext)) return 'کاران';
  const complement = nominalComplement(c, lex, ctx);
  if (complement) return complement;
  // Coordinated action nouns can pair two past stems or a past and
  // present stem. Require a nominal link or an object marker afterwards.
  if (lex.dict && ctx.coordinatedWith && !ctx.typedEh &&
      ((ctx.ezafeNext && c.endsWith('e')) || ctx.nextKey === 'ra')) {
    const { past, present } = getVerbStems();
    const first = verbAnalyses(ctx.coordinatedWith, astMode)[0];
    if (first && first.fa === first.stem && past.has(first.fa)) {
      if (c.endsWith('e') && !lex.stems?.has(c.slice(0, -1))) {
        const second = verbAnalyses(c.slice(0, -1), astMode)[0];
        if (second && second.fa === second.stem && past.has(second.fa)) return second.fa;
      } else if (c.endsWith('u') && !lex.get(c)) {
        const second = present.lookup(c, 1)[0];
        if (second && second.cost === 0) return second.fa;
      }
    }
  }
  // A pronoun completing an Ezafe chain can take the attached copula.
  if (ctx.afterNoun && ctx.clauseEnd && c.endsWith('st')) {
    const owner = lex.get(c.slice(0, -2))?.fa;
    if (owner && PRONOUNS.has(owner) && /[او]$/.test(owner)) return owner + 'ست';
  }
  if ((ctx.afterNoun || PREPOSITIONS.has(prev)) && c.endsWith('an')) {
    const demonstrative = lex.get(c.slice(0, -2))?.fa;
    if (demonstrative === 'آن' || demonstrative === 'این') return demonstrative + 'ان';
  }
  // Verbal nouns use the past stem between two links of a noun phrase.
  if (lex.dict && ctx.afterNoun && ctx.ezafeNext && !ctx.typedEh && !ctx.beforeAdjective &&
      !/^bash(?:am|i|ad|im|id|and)$/.test(ctx.nextKey ?? '') &&
      /[^aeiou]e$/.test(c) && !lex.get(c) && !PRONOUNS.has(ctx.nextFa ?? '')) {
    const root = c.slice(0, -1);
    const past = getVerbStems().past.lookup(root, 1)[0];
    if (past && past.cost <= DICT_CONFIDENT && /[شخفس]ت$/.test(past.fa) && !lex.stems?.has(root)) return past.fa;
  }
  // A written geminate, or a strong preceding collocation, can distinguish
  // short a from long ā in a monosyllable. Never drop an explicit aa.
  if (lex.dict && /^[^aeiou]h?a([^aeiou])\1?e?$/.test(c) && prev && !ctx.typedEh) {
    const key = c.replace(/e$/, '');
    const long = lex.get(key)?.fa ?? dictBest(lex.dict, key);
    if (long?.length === 3 && long[1] === 'ا' && !lex.stems?.has(key)) {
      const short = long[0] + long[2];
      const left = prev.replace(/e$/, '');
      const noun = lex.get(prev)?.fa ?? lex.get(left)?.fa ?? dictBest(lex.dict, left);
      if (noun && lex.dict.has(short) && pairStrength(noun, short) >= 0.6 && !pairStrength(noun, long)) return short;
    }
  }
  // Counts favor units, but a number on each side can indicate a score.
  if ((CARDINAL.test(prev) || prev === 'chand' || prev === 'har') && !CARDINAL.test(ctx.nextKey ?? '')) {
    const unit = lex.get(c)?.alts.find(fa => COUNT_UNITS.has(fa));
    if (unit) return unit;
  }
  if (c.startsWith('ye') && c.length >= 5 && !lex.get(c)) {
    const unit = lex.get(c.slice(2));
    const reading = unit && [unit.fa, ...unit.alts].find(fa => COUNT_UNITS.has(fa));
    if (reading) return 'یه ' + reading;
  }
  // A demonstrative plus copula introduces a complement after a subject.
  // Keep the conjunction اینکه initially and after a preposition.
  const demonstrative = /^(in|un|an)e(ke)?$/.exec(c);
  if (demonstrative && prev && !PREPOSITIONS.has(prev) && !ctx.afterNoun &&
      (demonstrative[2] || ctx.nextKey === 'ke')) {
    const pronoun = lex.get(demonstrative[1]);
    if (pronoun) return pronoun.fa + 'ه' + (demonstrative[2] ? ' که' : '');
  }
  if (ctx.possessiveSubject && lex.get(c)?.alts.some(fa => fa.endsWith('اً')) &&
      [ctx.nextKey, ctx.afterNextKey].some(k => k && /^(?:ne)?mi.{3,}$/.test(k))) {
    return lex.get(c)?.alts.find(fa => fa.endsWith('اً'));
  }
  if (!/[^aeiou']e$/.test(c) || ctx.typedEh || !ctx.nextKey) return;
  if (lex.get(c)) return;
  // A phrase-initial action noun needs stronger evidence than one governed
  // by a preposition. Keep independently attested participles intact.
  if (verb && !/^(?:baraye|vase|bara|az)$/.test(prev) &&
      (prev || !lex.get(ctx.nextKey) || lex.dict?.has(verb))) return;
  const root = c.slice(0, -1);
  const entry = lex.get(root);
  if ((prev === 'ye' || prev === 'roye') && ctx.nextFa === 'دیگه' && entry) {
    return [entry.fa, ...entry.alts].find(fa => COUNT_UNITS.has(fa));
  }
  const stem = entry?.fa ?? dictBest(lex.dict, root);
  if (!stem || stem.endsWith('ه')) return;
  if (!verb && predicateBoundary(stem, ctx)) return stem + 'ه';
  if (ctx.ezafeNext && !ctx.beforeAdjective && !copulaNext(ctx)) {
    if (verb === stem + 'ه' && lex.dict?.has(stem)) return stem;
    if (['نصف', 'ثلث', 'ربع'].includes(stem) && ctx.nextFa !== 'نیمه') return stem;
  }
}

/** Minimum learned stem length for the general prefix rule. */
const MIN_PREFIX_STEM = 3;

/**
  * Use the longest learned prefix and transliterate the remaining syllable
  * (tarahan → طراح + ان, tarahe → طراح + ه).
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
  const fa = stems.get(best)!;
  return fa + (partEnding(fa, rest) ?? STEM_VOWEL_TAIL[rest] ?? transliterate(rest).text);
}

/** Single vowels after a stem use medial or final forms (rather than اِ/ای/او). */
const STEM_VOWEL_TAIL: Record<string, string> = { e: 'ه', i: 'ی', u: 'و', o: 'و' };

/** The linking vowel in -estan/-istan is unwritten. Require the entire
 * place or institution name to be attested with the Persian suffix. */
function stanStem(lex: LexLookup, key: string): string | undefined {
  if (!key.endsWith('stan') || !/^.{2,}[^aeiou][ei]stan$/.test(key)) return;
  const hit = dictBest(lex.dict, key.replace(/[ei]stan$/, 'stan'));
  return hit?.endsWith('ستان') ? hit : undefined;
}

const knownStem = (lex: LexLookup, key: string) =>
  lex.stems?.get(key) ?? applyStemPrefix(key, lex.stems) ?? dictBest(lex.dict, key);

/** Before an open plural suffix, try one additional nominal -i analysis.
 * A known whole stem or a saved spelling always takes precedence. */
const nounStem = (lex: LexLookup) => (s: string): string => {
  const known = knownStem(lex, s) ?? stanStem(lex, s);
  if (known) return known;
  if (s.length >= 4 && s.endsWith('i')) {
    const derived = analyzeNoun(s, dictStemLex(lex), key => transliterate(key).text);
    if (derived) return derived;
  }
  // Multiple short vowels each incur alignment cost. Do not lose the
  // dictionary spelling just because the word acquired a plural suffix.
  if (lex.dict && s.length >= 6) return nominalRoot(s, lex) ?? transliterate(s).text;
  return transliterate(s).text;
};

/** Look up unknown noun stems in the dictionary (nazaram → نظر + م). */
const dictStemLex = (lex: LexLookup): LexLookup => ({
  ...lex,
  get: (key) => {
    const entry = lex.get(key);
    if (entry) return entry;
    const fa = pinglishSkeleton(key).length >= 2 ? nominalRoot(key, lex) ?? stanStem(lex, key) : undefined;
    return fa ? { fa, alts: [], fromDict: true } : undefined;
  },
});

/** Check whether a lexical alternative can be the stem of this verb form. */
function lexiconListsStem(c: string, verb: string, lex: LexLookup): boolean {
  for (let k = c.length - 1; k >= 3; k--) {
    const e = lex.get(c.slice(0, k));
    if (e) return e.alts.some((a) => verb.startsWith(a));
  }
  return false;
}

export function convertWord(c: string, lex: LexLookup, astMode: AstMode, preferVerb = false, ctx: WordContext = {}): WordResult {
  if (!c) return { fa: '', alts: [], source: 'rule' };
  const t = transliterate(c);
  const dict = lex.dict;
  const hits = dict ? dict.lookup(c, 6, true) : [];
  const hitFa = hits.map((h) => h.fa);
  // Offer the reading without the typed initial vowel as an alternative (abad → ابد or بعد).
  if (dict && /^[aeo][^aeiou']/.test(c)) {
    const dropped = dict.lookup(c.slice(1), 2).map((h) => h.fa).filter((f) => !hitFa.includes(f));
    hitFa.splice(Math.min(3, hitFa.length), 0, ...dropped);
  }
  const extra = [...hitFa, t.text, ...t.candidates.slice(0, 4)];
  const entry = lex.get(c);
  const beforeAuxiliary = preferVerb || (c.endsWith('e') && copulaNext(ctx));
  const verbs = verbAnalyses(c, astMode, beforeAuxiliary && !lex.stems?.has(c.slice(0, -1)));
  const verb = verbs[0]?.fa;
  if (verbs.length > 1) extra.unshift(verbs[1].fa);

  // Before an inflected light verb, a full noun is more likely than a
  // second colloquial finite verb recovered from just one consonant.
  if (!entry && !preferVerb && LIGHT_VERB.test(ctx.nextKey ?? '')) {
    if (verb && verbs[0].stem.length === 1 && hits[0]?.cost <= DICT_CONFIDENT && hits[0].fa.length > verb.length) {
      return { fa: hits[0].fa, alts: [verb, ...extra], source: 'dictionary' };
    }
    // In Arabic intensive adjectives, aa may represent a silent ayn.
    if (/^[^aeiou]+aa[^aeiou]+$/.test(c)) {
      const intensive = hits.find(h => h.cost <= DICT_CONFIDENT && /^.عا.$/.test(h.fa));
      if (intensive) return { fa: intensive.fa, alts: extra, source: 'dictionary' };
    }
  }
  if (preferVerb && verb) return { fa: verb, alts: entry ? [entry.fa, ...entry.alts] : [], source: 'morph' };
  // A perfect auxiliary requires the participle, even if the dictionary
  // only lists its past stem and the trailing e looks like Ezafe.
  if (dict && !entry && (preferVerb || ctx.ezafeCandidateOnly) && c.endsWith('e') &&
      !lex.stems?.has(c.slice(0, -1)) && (!hits[0] || hits[0].cost > DICT_CONFIDENT)) {
    const past = dictBest(getVerbStems().past, c.slice(0, -1));
    if (past && hits[0]?.fa === past) return { fa: past + 'ه', alts: extra, source: 'morph' };
  }
  if (!preferVerb && !lex.stems?.has(c)) {
    const phrase = phraseReading(c, lex, ctx, astMode, verb);
    if (phrase) return { fa: phrase, alts: [...(entry ? [entry.fa, ...entry.alts] : []), ...extra], source: 'morph' };
  }
  const temporalLink = ctx.ezafeNext && !ctx.beforeAdjective && /^(?:be|ta)$/.test(ctx.prevWord ?? '') && c.endsWith('e');
  if ((ctx.nextKey === 'az' || temporalLink) && !ctx.afterNoun && !lex.stems?.has(c)) {
    const temporal = temporalBeforeAz(c, lex, ctx.typedEh);
    if (temporal) return { fa: temporal, alts: [...(entry ? [entry.fa, ...entry.alts] : []), ...extra], source: 'morph' };
  }
  // Use the progressive داره when a nearby mi- verb supplies the predicate.
  // In other contexts, dare may have Ezafe (dare khane → در خانه).
  if (entry && PROGRESSIVE_AUX.has(c) && ctx.ezafeNext && !ctx.keepProgressive) {
    const stem = lex.get(c.slice(0, -1));
    // Literary dār (abode) before epithets of the earthly/eternal world.
    if (stem?.alts.includes('دار') && /^(?:fani|baghi|baaghi|donya|akherat|javidan)$/.test(ctx.nextKey ?? '')) {
      return { fa: 'دار', alts: [stem.fa, entry.fa, ...extra], source: 'morph' };
    }
    if (stem) return { fa: stem.fa, alts: [entry.fa, ...stem.alts, ...entry.alts, ...extra], source: 'morph' };
  }
  if (entry) {
    // A fixed pair can select a different reading (doste gol → دسته گل).
    const pair =
      (ctx.nextKey !== undefined ? LEXICON_PAIRS.get(c + ' ' + ctx.nextKey) : undefined) ??
      (ctx.nextFa !== undefined ? LEXICON_PAIRS.get(c + ' ' + ctx.nextFa) : undefined) ??
      (ctx.prevWord !== undefined ? LEXICON_AFTER.get(ctx.prevWord + ' ' + c) : undefined) ??
      (ctx.afterNoun && ctx.prevWord !== undefined ? afterNounReading(c, ctx.prevWord, ctx.nextKey) : undefined);
    if (pair) return { fa: pair, alts: [entry.fa, ...entry.alts.filter((a) => a !== pair), ...extra], source: 'lexicon' };
    // Prefer a participle reading before an auxiliary (goshte budam → گشته بودم).
    if ((preferVerb || ctx.ezafeCandidateOnly) && dict) {
      const past = getVerbStems().past;
      const isParticiple = (f: string) => f.endsWith('ه') && past.has(f.slice(0, -1));
      const participle = isParticiple(entry.fa) ? undefined : entry.alts.find(isParticiple);
      if (participle) {
        return { fa: participle, alts: [entry.fa, ...entry.alts.filter((a) => a !== participle), ...extra], source: 'morph' };
      }
    }
    // Select a lexical -e copula reading at the end of a clause (u doste → او دوسته).
    const isForm = entry.fa + 'ه';
    if (/e$/.test(c) && endOfClause(ctx, preferVerb) && entry.alts.includes(isForm)) {
      return { fa: isForm, alts: [entry.fa, ...entry.alts.filter((a) => a !== isForm), ...extra], source: 'lexicon' };
    }
    return { fa: entry.fa, alts: [...entry.alts, ...extra], source: 'lexicon' };
  }
  if (verb) return { fa: verb, alts: extra, source: 'morph' };

  const stems = dict ? getVerbStems() : null;
  const miVerb = stems && analyzeVerbWithStems(c, stems, astMode, true);
  if (miVerb) return { fa: miVerb, alts: extra, source: 'morph' };

  const learnedPrefix = applyStemPrefix(c, lex.stems);
  // Canonical ph → f can hide p before plural -ha. Only the original
  // spelling distinguishes short plural forms from words ending in fa.
  if (!learnedPrefix && /fa(?:ye)?$/.test(c) &&
      (ctx.typedPluralAfterP || (c.length >= 5 && !hits.length))) {
    const key = c.replace(/fa(?:ye)?$/, 'p');
    const root = nominalRoot(key, lex);
    if (root?.endsWith('پ')) return { fa: root + (c.endsWith('ye') ? '‌های' : '‌ها'), alts: extra, source: 'morph' };
  }
  // Derived adverbs in -āne retain the full adjective. In a linked
  // phrase a human plural in -ān still competes with the adverb.
  if (!learnedPrefix && c.endsWith('ane') && c.length >= 6 && (!hits[0] || hits[0].cost > DICT_CONFIDENT)) {
    const key = c.slice(0, -3);
    const root = lex.get(key)?.fa;
    if (root && !/[هاوی]$/.test(root)) {
      const compound = ctx.prevWord && lex.get(ctx.prevWord + key)?.fa.endsWith('‌' + root);
      if (compound || (!ctx.ezafeNext && ADJECTIVES.has(root))) {
        return { fa: root + 'انه', alts: extra, source: 'morph' };
      }
    }
  }
  if (!learnedPrefix && c.length >= 5) {
    // Joined Persian given names and family names retain an initial
    // alef on the second component. Require both readings to be known.
    if (!hits.length && c.length >= 8) {
      const name = /^(amir|mir|seyed|mohamm?ad|ali|shah)([aeiou].{3,})$/.exec(c);
      if (name) {
        const head = nominalRoot(name[1], lex);
        const second = nominalRoot(name[2], lex);
        if (head && second && /^[اآ]/.test(second)) return { fa: head + second, alts: extra, source: 'morph' };
      }
    }
    // Productive stems ending in silent heh: -egi replaces the heh,
    // whereas the agent suffix -gar leaves the spelling intact.
    const derived = /^(.{3,}e)(gi|gar)(ha|haye|an)?$/.exec(c);
    if (derived && !hits.length && (!derived[3] || !lex.get(derived[1] + derived[2]))) {
      const base = nominalRoot(derived[1], lex);
      if (base?.endsWith('ه') && base.length >= 4) {
        const noun = derived[2] === 'gi' ? base.slice(0, -1) + 'گی' : base + '‌گر';
        const tail = derived[3] === 'ha' ? '‌ها' : derived[3] === 'haye' ? '‌های' : derived[3] === 'an' ? 'ان' : '';
        return { fa: noun + tail, alts: extra, source: 'morph' };
      }
    }
    // -iyat is often written with a glide, especially before a plural
    // or indefinite ending. Verify the complete nominal stem first.
    const abstract = /^(.{3,}iyat)(i|ha|haye)$/.exec(c);
    if (abstract && dict) {
      const base = dict.lookup(abstract[1], 4).find(h => h.cost <= 1.2 && h.fa.endsWith('یت'));
      if (base) return { fa: base.fa + (abstract[2] === 'i' ? 'ی' : abstract[2] === 'ha' ? '‌ها' : '‌های'), alts: extra, source: 'morph' };
    }
    // Possessives following long i attach without an intervening vowel.
    const hehEnding = /^(.{3,}e)(im|id|and)$/.exec(c);
    if (hehEnding && (!hits[0] || hits[0].cost > DICT_CONFIDENT) && !lex.stems?.has(hehEnding[1])) {
      const base = lex.get(hehEnding[1])?.fa;
      if (base?.endsWith('ه') && ADJECTIVES.has(base)) {
        return { fa: base + '‌' + AUX_FA[hehEnding[2]], alts: extra, source: 'morph' };
      }
    }
    // Informal possessives on given names preserve the spelling of the name.
    const nameOwner = /^(.{3,}?)e?(m|t|sh)un$/.exec(c);
    if (nameOwner && ctx.afterNoun && GIVEN_NAMES.has(nameOwner[1]) && !lex.stems?.has(nameOwner[1]) &&
        (!hits[0] || hits[0].cost > DICT_CONFIDENT)) {
      const name = lex.get(nameOwner[1])?.fa ?? dict?.lookup(nameOwner[1], 1)[0]?.fa;
      const owner = nameOwner[2] === 'm' ? 'مون' : nameOwner[2] === 't' ? 'تون' : 'شون';
      if (name) return { fa: name + owner, alts: extra, source: 'morph' };
    }
    const clitic = /^(.{3,}i)(man|tan|shan|ash|am)$/.exec(c);
    if (clitic && (!hits[0] || hits[0].cost > DICT_CONFIDENT)) {
      const base = nominalRoot(clitic[1], lex) ?? derivedNominal(clitic[1], lex);
      if (base?.endsWith('ی')) {
        const tail = clitic[2].startsWith('a') ? 'ا' + GLIDE_POSSESSIVES[clitic[2]].slice(1)
          : GLIDE_POSSESSIVES['e' + clitic[2]].slice(1);
        return { fa: base + '‌' + tail, alts: extra, source: 'morph' };
      }
    }
    // Arabic nouns ending in silent heh form plurals in -āt. An
    // attested plural avoids misreading -at as a possessive.
    if (dict && /^[^aeiou]+a[^aeiou]+a[^aeiou]+at$/.test(c) && !lex.stems?.has(c.slice(0, -2))) {
      const plural = hits.find(h => h.cost <= 1 && h.fa.endsWith('ات') &&
        dict.has(h.fa.slice(0, -2) + 'ه'));
      if (plural) return { fa: plural.fa, alts: extra, source: 'dictionary' };
    }
    // A demonstrative favours a human plural over a homographic infinitive.
    // Elsewhere keep attested verbs, including the colloquial plural.
    if (c.endsWith('an') && (OCCUPATIONS.has(c.slice(0, -2)) ||
        /^(?:in|an|hamin|haman)$/.test(ctx.prevWord ?? '') ||
        (!verb && !lex.get(c) && !(hits[0]?.fa.endsWith('ن') && getVerbStems().past.has(hits[0].fa.slice(0, -1)))))) {
      const base = nominalRoot(c.slice(0, -2), lex);
      if (base && PERSON_NOUNS.has(base)) return { fa: base + 'ان', alts: extra, source: 'morph' };
    }
    // The indefinite suffix can follow a broken plural in mafāʿel.
    if (dict && /^ma[^aeiou]+a[^aeiou]+e[^aeiou]+i$/.test(c) && (!hits[0] || hits[0].cost > DICT_CONFIDENT)) {
      const base = patternedNoun(c.slice(0, -1), dict);
      if (base && /^م.ا..$/.test(base)) return { fa: base + 'ی', alts: extra, source: 'morph' };
    }
    if ((!hits[0] || hits[0].cost > DICT_CONFIDENT) && /(?:eone|real|uer[dtkgs]?)$/.test(c)) {
      const loan = loanHiatus(c);
      if (loan) return { fa: loan, alts: extra, source: 'rule' };
    }
    // Productive agent nouns in -bāz and -garā take -ān and -yān.
    if ((!hits.length || hits[0].cost > DICT_FALLBACK) && /(?:bazan|garayan)e?$/.test(c) && (!c.endsWith('e') || ctx.ezafeNext)) {
      const agent = /^(.{3,})(bazan|garayan)e?$/.exec(c);
      if (agent && !lex.stems?.has(agent[1])) {
        const head = nominalRoot(agent[1], lex);
        if (head && head.length >= 3 && !head.includes(' ')) {
          return { fa: head + (agent[2] === 'bazan' ? '‌بازان' : '‌گرایان'), alts: extra, source: 'morph' };
        }
      }
    }
    // Family names formed with -pur retain the given name's spelling.
    if (!hits.length && c.endsWith('pur') && GIVEN_NAMES.has(c.slice(0, -3)) && !lex.stems?.has(c.slice(0, -3))) {
      const key = c.slice(0, -3);
      const given = lex.get(key)?.fa ?? dict?.lookup(key, 1)[0]?.fa;
      if (given && !given.includes(' ')) return { fa: given + 'پور', alts: extra, source: 'morph' };
    }
    // A surname or place name can be written as a single Latin word.
    const compound = /^(.{3,})(nejad|yar|abad)$/.exec(c);
    if (compound && !hits.length) {
      const base = nominalRoot(compound[1], lex);
      if (base && base.length >= 3 && !base.includes(' ')) {
        const tail = compound[2] === 'nejad' ? '‌نژاد' : compound[2] === 'yar' ? 'یار' : '‌آباد';
        return { fa: base + tail, alts: extra, source: 'morph' };
      }
    }
    const title = /^seyy?ed(.+)$/.exec(c);
    if (title && GIVEN_NAMES.has(title[1])) {
      const name = nominalRoot(title[1], lex);
      if (name) return { fa: 'سید' + name, alts: extra, source: 'morph' };
    }
    if (c.endsWith('i') && (!hits[0] || hits[0].cost > DICT_CONFIDENT)) {
      // Canonical final -eh loses h only after the suffix is removed.
      const root = lex.get(c.slice(0, c.endsWith('ehi') ? -2 : -1))?.fa;
      if (root && ADJECTIVES.has(root) && (!/[اوهی]$/.test(root) || (c.endsWith('hi') && root.endsWith('ه')))) {
        return { fa: root + 'ی', alts: extra, source: 'morph' };
      }
    }
  }
  if (!learnedPrefix && ctx.ezafeNext && !ctx.typedEh && c.endsWith('e')) {
    // Keep an explicit long stem before speculative short-vowel patterns.
    const root = lex.get(c.endsWith('iye') ? c.slice(0, -2) : c.slice(0, -1))?.fa;
    if (root && !root.includes(' ') && (
      (c.endsWith('iye') && root.endsWith('ی') && (root.endsWith('یی') || !hits[0] || hits[0].cost > DICT_CONFIDENT)) ||
      (c.length >= 5 && /[^aeiou]e$/.test(c) && (root.length >= 5 || /([a-z])\1e$/.test(c)) &&
       !root.endsWith('ه') && (!hits[0] || hits[0].cost > DICT_CONFIDENT)) ||
      (ctx.nextKey && afterNounReading(ctx.nextKey, c))
    )) return { fa: root, alts: extra, source: 'morph' };
  }
  if (!learnedPrefix && c.length >= 5) {
    // Attached copula after a lexical adjective.
    if (c.endsWith('and') && (!hits[0] || hits[0].cost > DICT_CONFIDENT)) {
      const base = lex.get(c.slice(0, -3))?.fa;
      if (ctx.clauseEnd && ctx.prevWord && !ctx.afterNoun && PREPOSITIONS.has(ctx.prevWord)) {
        const noun = base ?? nominalRoot(c.slice(0, -3), lex);
        if (noun && noun.length >= 3 && !/[اوی]$/.test(noun)) {
          return { fa: noun + '‌اند', alts: [noun + 'ند', ...extra], source: 'morph' };
        }
      }
      if (base && ADJECTIVES.has(base) && !/[هاوی]$/.test(base)) {
        if (ctx.clauseEnd && /^(?:niz|ham|hame)$/.test(ctx.prevWord ?? '')) {
          return { fa: base + '‌اند', alts: [base + 'ند', ...extra], source: 'morph' };
        }
        return { fa: base + 'ند', alts: extra, source: 'morph' };
      }
    }
    const owner = /^(.{3,}i)y(eman|etan|eshan)$/.exec(c);
    if (owner) {
      const base = nominalRoot(owner[1], lex);
      if (base?.endsWith('ی')) return { fa: base + GLIDE_POSSESSIVES[owner[2]].slice(1), alts: extra, source: 'morph' };
    }
    const plural = /^(.{3,})at(e|i|am|at|ash|eman|etan|eshan)?$/.exec(c);
    if (plural && (plural[2] !== 'e' || (ctx.ezafeNext && !ctx.typedEh))) {
      const base = nominalRoot(plural[1], lex);
      if (base && AT_NOUNS.has(base)) {
        const tail = plural[2] === 'i' ? 'ی' : GLIDE_POSSESSIVES[plural[2]]?.slice(1) ?? '';
        return { fa: base + 'ات' + tail, alts: extra, source: 'morph' };
      }
    }
    // Preserve attributive -āne after a linked noun.
    if (ctx.ezafeNext && !ctx.typedEh && !ctx.afterNoun && c.endsWith('ane')) {
      const root = nominalRoot(c.slice(0, -3), lex);
      if (root && PERSON_NOUNS.has(root)) return { fa: root + 'ان', alts: extra, source: 'morph' };
    }
    const owned = /^(.{3,}an)(am|at|ash|eman|etan|eshan)$/.exec(c);
    if (owned && (!hits[0] || hits[0].cost > DICT_CONFIDENT)) {
      const base = nominalRoot(owned[1].slice(0, -2), lex);
      if (base && PERSON_NOUNS.has(base)) {
        return { fa: base + 'ان' + GLIDE_POSSESSIVES[owned[2]].slice(1), alts: extra, source: 'morph' };
      }
    }
    // A contracted copula after -ha retains the plural alef.
    if (c.endsWith('hast') && c.length >= 7 && (!hits[0] || hits[0].cost > DICT_FALLBACK)) {
      const root = lex.get(c.slice(0, -4))?.fa;
      if (root && root.length >= 3 && !root.includes(' ') && !ADJECTIVES.has(root)) {
        return { fa: root + '‌هاست', alts: extra, source: 'morph' };
      }
    }
  }
  // A name ending in -rām may resemble a first-person possessive.
  // Require a whole-word match that also preserves the written stem.
  if (dict && !learnedPrefix && /ram$/.test(c) && !ctx.prevWord && PREPOSITIONS.has(ctx.nextKey ?? '')) {
    const root = nominalRoot(c.slice(0, -2), lex);
    if (root && root.length >= 3 && hits.some(h => h.cost <= DICT_CONFIDENT && h.fa === root + 'ام')) {
      return { fa: root + 'ام', alts: extra, source: 'dictionary' };
    }
  }
  // In a light-verb construction prefer a predicate stem with long ā
  // to a homograph with a short vowel (chāp vs chap).
  if (!learnedPrefix && LIGHT_VERB.test(ctx.nextKey ?? '') && /^[^aeiou]+a[^aeiou]+$/.test(c)) {
    const action = hits.find(h => h.cost <= DICT_CONFIDENT && LIGHT_VERB_NOUNS.has(h.fa) &&
      h.fa.replace('ا', '') === hits[0].fa);
    if (action) return { fa: action.fa, alts: extra, source: 'dictionary' };
  }
  // Arabic muFa''al adjectives can sound like suffixed words.
  // Keep the whole reading when all three radicals are accounted for.
  if (!learnedPrefix && /^mo[^aeiou]+a[^aeiou]+a[^aeiou]+$/.test(c) &&
      hits[0]?.cost <= 1 && /^م[^اوی]{3}$/.test(hits[0].fa)) {
    return { fa: hits[0].fa, alts: extra, source: 'dictionary' };
  }
  // A coordinated possessive favors the common noun over the same
  // consonants read as a name with an extra alif (maCān vs māCān).
  if (dict && ctx.coordinatedWith && !learnedPrefix) {
    const owner = /^(ma[^aeiou]+an)(am|at|ash)$/.exec(c);
    if (owner) {
      const head = dict.lookup(owner[1]).find(h => h.cost <= DICT_CONFIDENT && /^م.ان$/.test(h.fa));
      if (head) return { fa: head.fa + GLIDE_POSSESSIVES[owner[2]].slice(1), alts: extra, source: 'morph' };
    }
  }
  // Final ayn may be silent in a predicate adjective before a copula.
  if (!learnedPrefix && c.endsWith('i') &&
      /^(?:na)?(?:bud|hast|nist)(?:am|i|im|id|and)$/.test(ctx.nextKey ?? '')) {
    const adjective = hits.find(h => h.cost <= DICT_CONFIDENT && h.fa.endsWith('یع') && ADJECTIVES.has(h.fa));
    if (adjective) return { fa: adjective.fa, alts: extra, source: 'dictionary' };
  }
  // A noun of quality after bā and before a copula can take the
  // Arabic fi‘āl pattern, with a written long vowel in the second syllable.
  if (!learnedPrefix && ctx.prevWord === 'ba' && copulaNext(ctx) && /^[^aeiou]+e[^aeiou]+a[^aeiou]+$/.test(c)) {
    const quality = hits.find(h => h.cost <= DICT_CONFIDENT && /^..ا.$/.test(h.fa));
    if (quality) return { fa: quality.fa, alts: extra, source: 'dictionary' };
  }
  // Distinguish the written vowel of an attributive stem from an
  // accidental doubled letter in a whole-word skeleton match.
  if (dict && !learnedPrefix && ctx.afterNoun && /^[^aeiou]h?o[^aeiou]i$/.test(c) &&
      hits[0] && /(.)\1/.test(hits[0].fa)) {
    const root = c.slice(0, -1);
    const long = dictBest(dict, root.replace('o', 'u'));
    if (long && long[1] === 'و' && !lex.get(root) &&
        dict.lookup(root).some(h => h.fa === long && h.cost <= DICT_CONFIDENT)) {
      return { fa: long + 'ی', alts: extra, source: 'morph' };
    }
  }
  if (dict && !learnedPrefix && /^mo[^aeiou]+a[^aeiou]+at$/.test(c)) {
    const root = nominalRoot(c.slice(0, -2), lex);
    if (root && /^م.ا.$/.test(root) && !hits.some(h => h.cost <= DICT_CONFIDENT)) {
      return { fa: root + 'ات', alts: extra, source: 'morph' };
    }
  }
  // A dictionary-backed negative adjective outranks a speculative
  // negated verb when the long prefix نا and the entire stem agree.
  if (dict && c.startsWith('na') && hits[0]?.fa.startsWith('نا') && hits[0].cost <= 1 && !learnedPrefix) {
    const root = nominalRoot(c.slice(2), lex);
    if (root && hits[0].fa === 'نا' + root) return { fa: hits[0].fa, alts: extra, source: 'dictionary' };
  }
  if (dict && !learnedPrefix && copulaNext(ctx) && /[^aeiou]ai[^aeiou]/.test(c)) {
    const adjective = hits.find(h => h.cost <= DICT_CONFIDENT && h.fa.includes('عی'));
    if (adjective) return { fa: adjective.fa, alts: extra, source: 'dictionary' };
  }
  // Indefinite -i after silent heh is written ای, unlike the link -eye.
  if (!learnedPrefix && c.endsWith('eyi') && c.length >= 5) {
    const root = nominalRoot(c.slice(0, -2), lex);
    if (root?.endsWith('ه')) return { fa: root + '‌ای', alts: extra, source: 'morph' };
  }
  if (!learnedPrefix && ctx.ezafeNext && !ctx.typedEh && /[iu]yane$/.test(c)) {
    const plural = formalPlural(c.slice(0, -1), lex);
    if (plural) return { fa: plural, alts: extra, source: 'morph' };
  }
  if (!learnedPrefix && /ha(?:ye)?$/.test(c)) {
    const key = c.replace(/ha(?:ye)?$/, '');
    const root = lex.get(key);
    // A single h can serve both the digraph gh/kh/sh and the plural
    // suffix. Prefer a known complete root over an unknown fragment.
    if (!root && /[gks]$/.test(key) && c.endsWith('haye') && !lex.stems?.has(key)) {
      const full = lex.get(key + 'h')?.fa;
      if (full && full.length >= 3 && /[قغخش]$/.test(full)) {
        return { fa: full + '‌های', alts: extra, source: 'morph' };
      }
    }
    // Under a plural suffix a participial noun can outrank its
    // adjective homophone. Verify both the silent vav and past stem.
    if (dict && /^kha.+e$/.test(key) && root && ADJECTIVES.has(root.fa)) {
      const noun = dict.lookup(key).find(h => h.cost <= DICT_CONFIDENT && h.fa.startsWith('خوا') &&
        h.fa.endsWith('ه') && getVerbStems().past.has(h.fa.slice(0, -1)));
      if (noun) {
        const tail = c.endsWith('ye') ? '‌های' : '‌ها';
        return { fa: noun.fa + tail, alts: [root.fa + tail, ...extra], source: 'morph' };
      }
    }
    const unit = root?.alts.find(fa => COUNT_UNITS.has(fa));
    if (unit && root && !COUNT_UNITS.has(root.fa)) {
      return { fa: unit + (c.endsWith('ye') ? 'های' : 'ها'), alts: extra, source: 'morph' };
    }
    // Keep an explicit plural link intact before attempting a singular
    // vowel-final Ezafe, including stems ending in h.
    if (root && key.length >= 3 && c.endsWith('haye') && !root.fa.includes(' ')) {
      return { fa: root.fa + '‌های', alts: extra, source: 'morph' };
    }
  }
  // An explicit glide after a long vowel separates the possessive ending.
  const possessive = /^(.{2,}[auo])y(am|at|ash|eman|etan|eshan)$/.exec(c);
  if (possessive && !learnedPrefix) {
    const base = nominalRoot(possessive[1], lex);
    if (base && /[او]$/.test(base)) {
      return { fa: base + GLIDE_POSSESSIVES[possessive[2]], alts: extra, source: 'morph' };
    }
  }
  if (dict && !learnedPrefix && (!hits[0] || hits[0].cost > DICT_CONFIDENT)) {
    // Slavic place names ending in -ansk take an unwritten link.
    // Retain long vowels in open syllables of unfamiliar names.
    if (/^(?:shahre|ostane|bandare|mantagheye)$/.test(ctx.prevWord ?? '') &&
        /^.{2,}anske?$/.test(c) && !ctx.typedEh && (!c.endsWith('e') || ctx.ezafeNext)) {
      const place = c.replace(/e$/, '').replace(/a(?=[^aeiou]a|nsk$)/g, 'aa');
      return { fa: transliterate(place).text, alts: extra, source: 'rule' };
    }
    // Final y can represent relational -i on a consonant-final stem.
    if (/[^aeiou]y$/.test(c)) {
      const base = lex.get(c.slice(0, -1))?.fa;
      if (base && base.length >= 3 && !/[هاوی]$/.test(base)) {
        return { fa: base + 'ی', alts: extra, source: 'morph' };
      }
    }
    // At a syllable boundary z and h need not be the digraph ژ.
    if (c.includes('zh')) {
      const key = ctx.ezafeNext ? c.replace(/e$/, '') : c;
      const hit = dict.lookup(key.replace('zh', "z'h"), 1)[0];
      if (hit && hit.cost <= DICT_CONFIDENT && /[زذضظ][حه]/.test(hit.fa)) {
        return { fa: hit.fa, alts: extra, source: 'dictionary' };
      }
    }
    // Productive agent nouns may pluralize a present stem that is
    // absent from the standalone noun dictionary.
    if (c.endsWith('an') && !hits.length) {
      const root = getVerbStems().present.lookup(c.slice(0, -2), 1)[0];
      if (root && root.cost === 0 && root.fa.length >= 3 && !/[هاوی]$/.test(root.fa)) {
        return { fa: root.fa + 'ان', alts: extra, source: 'morph' };
      }
    }
    // French loans may be typed with j for ژ. Require dictionary support
    // for the corrected stem and preserve a following unwritten Ezafe.
    if (c.includes('j') && !hits.length) {
      const key = ctx.ezafeNext ? c.replace(/i(?:ye|e)$/, 'i') : c;
      const hit = dict.lookup(key.replace('j', 'zh'), 1)[0];
      if (hit && hit.cost <= DICT_CONFIDENT && hit.fa.includes('ژ')) {
        return { fa: hit.fa, alts: extra, source: 'dictionary' };
      }
    }
    const derived = derivedNominal(c, lex);
    if (derived) return { fa: derived, alts: extra, source: 'morph' };
    // Productive noun compounds preserve the complete first component.
    const compound = /^(.{2,}e)(giri|sazi|shenasi|nevisi|dari|rani)$/.exec(c);
    if (compound) {
      const base = nominalRoot(compound[1], lex);
      if (base && base.length >= 3 && base.endsWith('ه')) {
        return { fa: base + '\u200c' + COMPOUND_TAILS[compound[2]], alts: extra, source: 'morph' };
      }
    }
    if (c.endsWith('esh') && hits.length === 1 && nominalRoot(c, lex) === hits[0].fa) {
      return { fa: hits[0].fa, alts: extra, source: 'dictionary' };
    }
  }
  if (dict && !ctx.typedEh && !/[aeiou]ye$/.test(c) && !learnedPrefix) {
    // Keep an explicit second e in forms with a final ayn or silent heh.
    if (ctx.finalDoubleE) {
      const raw = c.slice(0, -1) + 'ee';
      const linked = ctx.ezafeNext && patternedNoun(raw.slice(0, -1), dict);
      if (linked && linked.endsWith('ع')) return { fa: linked, alts: extra, source: 'morph' };
      // A linked agent noun (modāfe') and an action noun (modāfe'e)
      // differ only by a final heh. Compare both before committing.
      const hit = dict.lookup(raw, 1)[0];
      const agent = ctx.ezafeNext && /^mo[^aeiou]+a[^aeiou]+ee$/.test(raw)
        ? dict.lookup(raw.slice(0, -1), 1)[0] : undefined;
      if (agent && agent.cost <= 1 && /^م.ا.ع$/.test(agent.fa) && hit?.fa === agent.fa + 'ه') {
        return { fa: agent.fa, alts: extra, source: 'dictionary' };
      }
      const adjective = hits.find(h => h.cost <= 1 && h.fa.endsWith('یع') && ADJECTIVES.has(h.fa));
      if (adjective) return { fa: adjective.fa, alts: extra, source: 'dictionary' };
      if (hit && hit.cost <= 1 && hit.fa.endsWith('عه')) return { fa: hit.fa, alts: extra, source: 'dictionary' };
      const ayn = hits.find(h => h.cost <= 1 && h.fa.length >= 4 && h.fa.endsWith('ع'));
      if (ayn) return { fa: ayn.fa, alts: extra, source: 'dictionary' };
    }
    if (/^ta[^aeiou]+a[^aeiou]+(?:o[^aeiou]+)?at$/.test(c) && !hits.length) {
      const base = nominalRoot(c.slice(0, -2), lex);
      if (base && /^ت.{2,}$/.test(base)) return { fa: base + 'ات', alts: extra, source: 'morph' };
    }
    // Keep mo- action nouns ending in written heh intact. After plural
    // Ezafe the modifier can also have a short a rather than an alif.
    const root = ctx.ezafeNext && c.endsWith('e') && !c.startsWith('mo') ? c.slice(0, -1) : c;
    const noun = (c.startsWith('mo') && ctx.prevWord?.endsWith('haye')) ? undefined :
      patternedNoun(root, dict) ?? (root !== c ? patternedNoun(c, dict) : undefined);
    if (noun) return { fa: noun, alts: extra, source: 'dictionary' };
    // In a derived noun, adjacent vowels can encode an unwritten ayn.
    if (/^moa[^aeiou]+e[^aeiou]+i$/.test(c)) {
      const stem = dict.lookup(c.slice(0, -1), 4).find(h => h.cost <= 1 && /^مع..$/.test(h.fa));
      if (stem) return { fa: stem.fa + 'ی', alts: extra, source: 'morph' };
    }
  }

  // Clause-final -ie can be a colloquial copula (lebase man abie → آبیه).
  // An explicit auxiliary supplies the copula in abie ast → آبی است.
  if (/[^aeiou'](ie|iye)$/.test(c) && copulaNext(ctx)) {
    const stemI = iEzafeStem(c, lex, hits[0]);
    if (stemI?.wins && (ADJECTIVES.has(stemI.fa) || stemI.derived)) return { fa: stemI.fa, alts: extra, source: 'morph' };
  }
  // This applies to adjectives. yek kashie remains یک کاشی.
  if (/[^aeiou']ie$/.test(c) && endOfClause(ctx, preferVerb)) {
    const stemI = iEzafeStem(c, lex, hits[0]);
    if (stemI?.wins && (ADJECTIVES.has(stemI.fa) || stemI.derived)) return { fa: stemI.fa + 'ه', alts: [stemI.fa, ...extra], source: 'morph' };
  }

  // Colloquial copula: at the end of a clause a typed -e after a consonant means "is"
  // (khube → خوبه, garme → گرمه, chetore → چطوره); an Ezafe cannot end a clause. Words that
  // are themselves written with a final ه keep it (hafte → هفته, kenare → کناره) (#36).
  if (/[^aeiouy']e$/.test(c) && c.length >= 4 && ctx.clauseEnd && endOfClause(ctx, preferVerb)) {
    const written = hits.some((h) => h.cost <= DICT_CONFIDENT && h.fa.endsWith('ه'));
    const base = c.slice(0, -1);
    const baseFa = lex.get(base)?.fa ?? dictBest(dict, base);
    if (!written && baseFa && !baseFa.endsWith('ه') && !baseFa.includes(' ')) {
      return { fa: baseFa + 'ه', alts: [baseFa, ...extra], source: 'morph' };
    }
  }

  // Attached Ezafe can change the preferred reading (morede in → مورد این).
  // Keep the usual penalty when the full word is an adjective (zende bad → زنده بد).
  // A pronoun with a body-part cue also favors the noun stem (daste shoma dard nakone → دست شما) (#50).
  const penalty =
    (ctx.beforeAdjective || bodyContext(ctx)) && !(hits[0] && ADJECTIVES.has(hits[0].fa))
      ? EZAFE_PENALTY_BEFORE_ADJECTIVE
      : EZAFE_PENALTY;
  const ezafe = ctx.ezafeNext || ctx.ezafeCandidateOnly ? ezafeStem(c, lex, hits[0], penalty, ctx) : null;
  if (ezafe?.wins && ctx.ezafeNext) return { fa: ezafe.fa, alts: [...(ezafe.alts ?? []), ...extra], source: 'morph' };
  if (ezafe) for (const list of [hitFa, extra]) list.splice(1, 0, ezafe.fa, ...(ezafe.alts ?? []));
  // A word pair may select the stem with unwritten Ezafe after a consonant (daste rast).
  // Written -ye and a following verb are decided by contextual rules.
  const ezafeForPairs = ezafe && ctx.ezafeNext && /[^aeiou']e$/.test(c) && !/i(?:y)?e$/.test(c) ? ezafe.fa : undefined;
  // Use the contextual rules for written Ezafe after a vowel (#18).
  const pairsAllowed = !/[aeiou]ye$/.test(c);

  // Prefer a past-tense verb when the lexicon lists its stem as an alternative:
  // goshtam → گشتم when gosht has both گوشت and گشت.
  if (stems) {
    const past = analyzeVerbWithStems(c, stems, astMode, false, true);
    if (past && lexiconListsStem(c, past, lex)) return { fa: past, alts: extra, source: 'morph' };
  }

  // Lexical noun stem with a suffix (ketabam → کتابم).
  const translit = nounStem(lex);
  const noun = analyzeNoun(c, lex, translit);
  if (noun) {
    if (c.endsWith('n')) {
      for (const form of nounAnalyses(c, lex)) if (form.fa !== noun) extra.unshift(form.fa);
    }
    return { fa: noun, alts: extra, source: 'morph' };
  }

  if (learnedPrefix) return { fa: learnedPrefix, alts: extra, source: 'morph' };

  // Colloquial forms of a known word: -un for -ān, -st after a final ā (#50).
  const spoken = dict ? colloquialReading(c, lex, hits[0]) : undefined;
  if (spoken) return { fa: spoken, alts: extra, source: 'morph' };

  // Whole-word dictionary reading (nazar → نظر, fatemeh → فاطمه).
  const best = hits[0];
  // Keep an attested plural in -āt ahead of a speculative possessive -at.
  if (best && best.cost <= DICT_FALLBACK && c.endsWith('at') && best.fa.endsWith('ات') &&
      best.cost > DICT_CONFIDENT) {
    const stem = c.slice(0, -2);
    const root = nominalRoot(stem, lex);
    if (root && (!dictBest(lex.dict, stem) || (best.fa === root + 'ات' && hits[1]?.cost !== best.cost))) {
      return { fa: best.fa, alts: extra, source: 'dictionary' };
    }
  }
  if (best && best.cost <= DICT_CONFIDENT) {
    // An initial e followed by a consonant cluster can encode the
    // Arabic if‘āl pattern. Resolve tied spellings using the final ā.
    if (/^e[^aeiou]{2,}a[^aeiou]+$/.test(c)) {
      const long = hits.find(h => h.cost <= best.cost && /^ا..ا.$/.test(h.fa) &&
        h.fa.slice(0, -2) + h.fa.slice(-1) === best.fa);
      if (long) return { fa: long.fa, alts: extra, source: 'dictionary' };
    }
    // A typed vowel hiatus can distinguish a written hamza from a
    // single long vowel even when their alignment costs are equal.
    if (/ue[^aeiou]/.test(c)) {
      const marked = hits.find(h => h.cost <= best.cost && h.fa.includes('وئ') &&
        h.fa.replace('وئ', 'و') === best.fa);
      if (marked) return { fa: marked.fa, alts: extra, source: 'dictionary' };
    }
    // At the start of a consonant cluster, prefer an attested madda
    // spelling over the same unmarked spelling at equal cost.
    if (/^a[^aeiou]{2}/.test(c) && best.fa.startsWith('ا')) {
      const marked = hits.find(h => h.cost <= best.cost && h.fa === 'آ' + best.fa.slice(1));
      if (marked) return { fa: marked.fa, alts: extra, source: 'dictionary' };
    }
    // Keep an explicit final glide when the frequency leader drops it.
    if (c.endsWith('ay') && best.fa.endsWith('ا')) {
      const glide = hits.find(h => h.cost <= DICT_CONFIDENT && h.fa.replace('أ', 'ا') === best.fa + 'ی');
      if (glide) return { fa: glide.fa, alts: extra, source: 'dictionary' };
    }
    // Initial e can represent a glottal stop in an Arabic verbal noun.
    if (/^e[^aeiou']+a[^aeiou']+$/.test(c) && /^(?:na|ne)?(?:kard|kon|shod|mish|khah)/.test(ctx.nextKey ?? '')) {
      const action = hits.find(h => /^اع.+ا.$/.test(h.fa) && h.cost <= DICT_CONFIDENT);
      if (action) return { fa: action.fa, alts: extra, source: 'dictionary' };
    }
    // Collapsed skeletons also match spellings with an extra copy of
    // the last letter. Keep a direct transcription of a single consonant.
    if (c.length >= 3 && !/([a-z])\1$|[aeiouy]$/.test(c) && best.fa === t.text + t.text.slice(-1)) {
      return { fa: t.text, alts: extra, source: 'morph' };
    }
    // A plausible past tense wins over a similarly spelled noun or name:
    // bastam → بستم, with بسطام offered as an alternative.
    const pastVerb = analyzeVerbWithStems(c, stems!, astMode, false, true);
    if (pastVerb && pastVerb !== best.fa) return { fa: pastVerb, alts: extra, source: 'morph' };
    return {
      fa: best.fa,
      alts: [...hitFa.slice(1), t.text, ...t.candidates.slice(0, 4)],
      source: 'dictionary',
      pairAlts: pairsAllowed ? closeHits(hits, best, ezafeForPairs) : undefined,
    };
  }

  if (dict) {
    const place = stanStem(lex, c);
    if (place) return { fa: place, alts: extra, source: 'morph' };
    // Dictionary noun stems with suffixes (nazaram → نظرم), and verbs without می‌.
    const dictNoun = analyzeNoun(c, dictStemLex(lex), translit);
    if (dictNoun) {
      // Relational -i can follow either of two homophonous name stems.
      // Keep silent ayn optional unless the user wrote the glottal stop.
      if (c.endsWith('i') && dictNoun.endsWith('ی') && !lex.stems?.has(c.slice(0, -1))) {
        // A surname can have a short vowel where a derived adjective
        // would inherit و. Require independent support for the bare form.
        const prev = ctx.prevWord ?? '';
        if (/^[^aeiou]+o[^aeiou]{2,}i$/.test(c) && (GIVEN_NAMES.has(prev) || PERSONAL_HEAD.test(prev)) &&
            dictNoun.replace('و', '') === t.text && lex.get(c.replace('o', 'e'))?.fa === t.text) {
          return { fa: t.text, alts: [dictNoun, ...extra], source: 'morph' };
        }
        const marked = dict.lookup(c.slice(0, -1)).find(h => h.cost <= DICT_CONFIDENT &&
          h.fa.includes('ع') && h.fa.replace('ع', '') + 'ی' === dictNoun);
        if (marked) {
          const variant = marked.fa + 'ی';
          if (c.includes("'")) return { fa: variant, alts: [dictNoun, ...extra], source: 'morph' };
          extra.unshift(variant);
        }
      }
      return { fa: dictNoun, alts: extra, source: 'morph' };
    }
    const otherVerb = analyzeVerbWithStems(c, stems!, astMode, false);
    if (otherVerb) return { fa: otherVerb, alts: extra, source: 'morph' };
    if (!best || best.cost > 1) {
      // Tanwin is pronounced -an. Require an attested hamza reading
      // of the hiatus rather than treating ordinary plurals as adverbs.
      if (!best && /^mo.+ae[^aeiou]+an$/.test(c) && !ctx.afterNoun) {
        const key = c.slice(0, -2);
        const hit = dict.lookup(key.replace('ae', "a'e"), 1)[0];
        if (hit && hit.cost <= 1 && hit.fa.includes('ئ')) return { fa: hit.fa + 'اً', alts: extra, source: 'morph' };
      }
      const stem = ctx.ezafeNext && c.endsWith('ane') ? c.slice(0, -1) : c;
      if (stem.length >= 6 && /ani?$/.test(stem)) {
        const plural = formalPlural(stem, lex);
        if (plural) return { fa: plural, alts: extra, source: 'morph' };
      }
      if (c.length >= 7 && c.endsWith('im')) {
        const base = nominalRoot(c.slice(0, -2), lex);
        if (base && !/[هاوی]$/.test(base)) return { fa: base + 'یم', alts: extra, source: 'morph' };
      }
    }
  }

  const mi = splitUnknownMiVerb(c);
  if (mi) return { fa: mi.prefixFa + (knownStem(lex, mi.rest) ?? transliterate(mi.rest).text), alts: extra, source: 'morph' };

  // Prefer a rule-based spelling that is itself a dictionary word.
  const known = dict ? [t.text, ...t.candidates].find((v) => dict.has(v)) : undefined;
  if (known) return { fa: known, alts: [...hitFa, t.text, ...t.candidates], source: 'dictionary' };
  if (best && best.cost <= DICT_FALLBACK) {
    return {
      fa: best.fa,
      alts: [...hitFa.slice(1), t.text, ...t.candidates],
      source: 'dictionary',
      pairAlts: pairsAllowed ? closeHits(hits, best, ezafeForPairs) : undefined,
    };
  }
  // Compounds can contain an extra initial alif at an internal word
  // boundary. Recover it only when the entire spelling is attested.
  if (best && c.length >= 7 && c.includes('a') && best.fa.length > t.text.length &&
      best.fa.replace(/ا/g, '') === t.text.replace(/ا/g, '')) {
    return { fa: best.fa, alts: extra, source: 'dictionary' };
  }
  const loan = loanSpelling(c);
  if (loan !== c) return { fa: transliterate(loan).text, alts: extra, source: 'rule' };
  const loans = loanAlternatives(c, t.text);
  // In English surnames final -s after a sonorant is usually voiced.
  // Only rank this pronunciation for otherwise unresolved words.
  const voiced = loans[loans.length - 1];
  if (voiced?.endsWith('ز') && t.text.endsWith('س') && WESTERN_GIVEN_NAMES.has(ctx.prevWord ?? '')) {
    return { fa: voiced, alts: [t.text, ...loans.slice(0, -1), ...hitFa, ...t.candidates], source: 'morph' };
  }
  return { fa: t.text, alts: [...hitFa, ...loans, ...t.candidates], source: 'rule' };
}

/** Extra score for the colloquial -un reading of a word in -ān (baroon → بارون, not برون). */
export const COLLOQUIAL_UN_PENALTY = 0.1;

/**
 * Colloquial spellings of a known word that the dictionary does not list:
 * - -un/-oon for -ān: tabestun → تابستون, baroon → بارون, when the -ān word scores better than
 *   any whole-word match;
 * - -st after a stem in ā: kojast → کجاست, injast → اینجاست, when the whole word has no
 *   confident match.
 */
function colloquialReading(c: string, lex: LexLookup, whole: { score: number; cost: number } | undefined): string | undefined {
  const dict = lex.dict!;
  const un = /^(.{2,})(?:un|oon)$/.exec(c);
  if (un) {
    // -un stands for a long ā, so also look the stem up with aa (tabestun → tabestaan).
    const base = [un[1] + 'aan', un[1] + 'an']
      .map((k) => dict.lookup(k, 1, true)[0])
      .filter((h) => h !== undefined)
      .sort((a, b) => a.score - b.score)[0];
    if (base && base.cost <= DICT_CONFIDENT && base.fa.endsWith('ان') && base.score + COLLOQUIAL_UN_PENALTY < (whole?.score ?? Infinity)) {
      return base.fa.slice(0, -2) + 'ون';
    }
  }
  const st = /^(.{2,}a)st$/.exec(c);
  if (st && !(whole && whole.cost <= DICT_CONFIDENT)) {
    const stem = nominalRoot(st[1], lex);
    if (stem?.endsWith('ا')) return stem + 'ست';
  }
  return undefined;
}

/** Near-best dictionary matches plus any eligible Ezafe stem. */
function closeHits(hits: { fa: string; score: number }[], best: { fa: string; score: number }, ezafe?: string): string[] {
  const close = hits.filter((h) => h.fa !== best.fa && h.score - best.score <= PAIR_MARGIN).map((h) => h.fa);
  return ezafe && ezafe !== best.fa && !close.includes(ezafe) ? [ezafe, ...close] : close;
}
