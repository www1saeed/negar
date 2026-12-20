/**
 * Colloquial (spoken) Persian → written Persian. Speech recognizers write what was said, which is
 * often colloquial: دیگه, نیومدی, حقیقتیه. These are not errors, so they are only offered as an
 * alternative (or replaced when asked). A curated table covers the frequent irregular forms; a few
 * rules cover regular patterns, and only when the written form is a known word.
 */
import { ZWNJ, type Lexicon } from './lexicon.js';
import { isKnown } from './morph.js';

const Z = ZWNJ;

/**
 * Frequent colloquial words and their written form. Left out on purpose: forms that are also common
 * written words (رفتن and کردن are infinitives, میان means among, بیان expression, بره lamb).
 */
const TABLE: Record<string, string> = {
  'دیگه': 'دیگر',
  'اون': 'آن',
  'اونا': 'آن‌ها',
  'اونها': 'آن‌ها',
  'اینا': 'این‌ها',
  'اونجا': 'آنجا',
  'اونجوری': 'آن‌طور',
  'اینجوری': 'این‌طور',
  'چجوری': 'چطور',
  'همینجوری': 'همین‌طور',
  'همچین': 'چنین',
  'یه': 'یک',
  'چی': 'چه',
  'چیه': 'چیست',
  'کیه': 'کیست',
  'آره': 'بله',
  'باشه': 'باشد',
  'بهش': 'به او',
  'ازش': 'از او',
  'باهاش': 'با او',
  'براش': 'برایش',
  'بهم': 'به من',
  'بهت': 'به تو',
  'ازم': 'از من',
  'ازت': 'از تو',
  'باهام': 'با من',
  'باهات': 'با تو',
  'بهشون': 'به آن‌ها',
  'ازشون': 'از آن‌ها',
  'باهاشون': 'با آن‌ها',
  'براشون': 'برایشان',
  'خونه': 'خانه',
  'نون': 'نان',
  'جون': 'جان',
  'آسمون': 'آسمان',
  'تهرون': 'تهران',
  'ایرون': 'ایران',
  'زبون': 'زبان',
  'دندون': 'دندان',
  'خیابون': 'خیابان',
  'بارون': 'باران',
  'مهمون': 'مهمان',
  'کتابا': 'کتاب‌ها',
  'آدما': 'آدم‌ها',
  'بچها': 'بچه‌ها',
  'هیچی': 'هیچ',
  'همه‌چی': 'همه‌چیز',
  'همه‌شون': 'همه‌ی آن‌ها',
  'اومد': 'آمد',
  'اومدم': 'آمدم',
  'اومدی': 'آمدی',
  'اومدیم': 'آمدیم',
  'اومدید': 'آمدید',
  'اومدن': 'آمدند',
  'اومده': 'آمده',
  'نیومد': 'نیامد',
  'نیومدم': 'نیامدم',
  'نیومدی': 'نیامدی',
  'نیومدیم': 'نیامدیم',
  'نیومدن': 'نیامدند',
  'نیومده': 'نیامده',
  'بیام': 'بیایم',
  'بیای': 'بیایی',
  'بیاد': 'بیاید',
  'بیایم': 'بیاییم',
  'میاد': `می${Z}آید`,
  [`می${Z}آد`]: `می${Z}آید`,
  'میام': `می${Z}آیم`,
  'میای': `می${Z}آیی`,
  'نمیاد': `نمی${Z}آید`,
  'نمیام': `نمی${Z}آیم`,
  'میرم': `می${Z}روم`,
  'میری': `می${Z}روی`,
  'میره': `می${Z}رود`,
  'میریم': `می${Z}رویم`,
  'میرید': `می${Z}روید`,
  'میرن': `می${Z}روند`,
  'نمیرم': `نمی${Z}روم`,
  'نمیره': `نمی${Z}رود`,
  'برم': 'بروم',
  'بری': 'بروی',
  'بریم': 'برویم',
  'برن': 'بروند',
  'میگم': `می${Z}گویم`,
  'میگی': `می${Z}گویی`,
  'میگه': `می${Z}گوید`,
  'میگیم': `می${Z}گوییم`,
  'میگن': `می${Z}گویند`,
  'نمیگم': `نمی${Z}گویم`,
  'نمیگه': `نمی${Z}گوید`,
  'بگم': 'بگویم',
  'بگی': 'بگویی',
  'بگه': 'بگوید',
  'بگیم': 'بگوییم',
  'بگن': 'بگویند',
  'میخوام': `می${Z}خواهم`,
  'میخوای': `می${Z}خواهی`,
  'میخواد': `می${Z}خواهد`,
  'میخوایم': `می${Z}خواهیم`,
  'میخواین': `می${Z}خواهید`,
  'میخوان': `می${Z}خواهند`,
  'نمیخوام': `نمی${Z}خواهم`,
  'نمیخواد': `نمی${Z}خواهد`,
  'میشه': `می${Z}شود`,
  'نمیشه': `نمی${Z}شود`,
  'میشم': `می${Z}شوم`,
  'میشی': `می${Z}شوی`,
  'میشن': `می${Z}شوند`,
  'بشه': 'بشود',
  'نشه': 'نشود',
  'میکنم': `می${Z}کنم`,
  'میکنه': `می${Z}کند`,
  'میکنن': `می${Z}کنند`,
  'بکنه': 'بکند',
  'کنه': 'کند',
  'میدونم': `می${Z}دانم`,
  'میدونی': `می${Z}دانی`,
  'میدونه': `می${Z}داند`,
  'نمیدونم': `نمی${Z}دانم`,
  'میتونم': `می${Z}توانم`,
  'میتونی': `می${Z}توانی`,
  'میتونه': `می${Z}تواند`,
  'نمیتونم': `نمی${Z}توانم`,
  'نمیتونه': `نمی${Z}تواند`,
  'بتونم': 'بتوانم',
  'تونستم': 'توانستم',
  'نتونستم': 'نتوانستم',
  'میده': `می${Z}دهد`,
  'میدن': `می${Z}دهند`,
  'داره': 'دارد',
  'دارن': 'دارند',
  'نداره': 'ندارد',
  'ندارن': 'ندارند',
  'میبینم': `می${Z}بینم`,
  'میبینه': `می${Z}بیند`,
  'ببینه': 'ببیند',
  'میزنه': `می${Z}زند`,
  'بزنه': 'بزند',
  'میذارم': `می${Z}گذارم`,
  'میذاره': `می${Z}گذارد`,
  'بذار': 'بگذار',
  'بذارم': 'بگذارم',
  'هستن': 'هستند',
  'نیستن': 'نیستند',
  'هستین': 'هستید',
  'نیستین': 'نیستید',
  'نیس': 'نیست',
  'میاره': `می${Z}آورد`,
  'میارم': `می${Z}آورم`,
  'میاری': `می${Z}آوری`,
  'میارن': `می${Z}آورند`,
  'نمیاره': `نمی${Z}آورد`,
  'بیاره': 'بیاورد',
  'بیارم': 'بیاورم',
  'نمیشد': `نمی${Z}شد`,
};

for (const [spoken, written] of Object.entries(TABLE)) {
  // Only a missing half-space (میکنم → می‌کنم) is spelling, not colloquial: fixHalfSpaces covers it.
  if (written.replace(/\u200c/g, '') === spoken) {
    delete TABLE[spoken];
    continue;
  }
  // Also accept the half-spaced spelling of می/نمی forms: می‌خوام → می‌خواهم.
  const m = /^(ن?می)(?!‌)(.+)$/.exec(spoken);
  if (m && !(m[1] + Z + m[2] in TABLE)) TABLE[m[1] + Z + m[2]] = written;
}

/** The written form of a colloquial word, or undefined when the word is not colloquial. */
export function writtenForm(lex: Lexicon, word: string): string | undefined {
  const listed = TABLE[word];
  if (listed) return listed;
  if (isKnown(lex, word)) return undefined;
  // Present tense -ه for -د: میخوره → می‌خورد. Before the copula rule, which would read می‌خور + ه.
  // Not for a noun that starts with می (میزه is میز است).
  const present = /^(ن?می)\u200c?(.{2,})ه$/.exec(word);
  if (present && !lex.has(word.slice(0, -1))) {
    const candidate = `${present[1]}${Z}${present[2]}د`;
    if (isKnown(lex, candidate)) return candidate;
  }
  // Object marker -و for را after a possessive ending: خودشو → خودش را, کتابمو → کتابم را.
  if (word.length > 3 && word.endsWith('و')) {
    const rest = word.slice(0, -1);
    if (/[شمت]$/.test(rest) && isKnown(lex, rest)) return `${rest} را`;
  }
  // Copula -ه: خوبه → خوب است, حقیقتیه → حقیقتی است.
  if (word.length > 2 && word.endsWith('ه')) {
    const rest = word.slice(0, -1);
    if (isKnown(lex, rest) && !rest.endsWith('ه')) return `${rest} است`;
  }
  // -ون for -ان: خیابونا, ایرونی.
  for (let i = word.indexOf('ون'); i > 0; i = word.indexOf('ون', i + 1)) {
    const candidate = word.slice(0, i) + 'ان' + word.slice(i + 2);
    if (isKnown(lex, candidate)) return candidate;
  }
  // Plural -ا for -ها: کتابا → کتاب‌ها (not after a vowel letter).
  if (word.length > 3 && word.endsWith('ا') && !/[اوی]ا$/.test(word)) {
    const rest = word.slice(0, -1);
    if (lex.has(rest)) return `${rest}${Z}ها`;
  }
  return undefined;
}
