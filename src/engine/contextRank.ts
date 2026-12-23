/** Offline sequence decoder with dictionary and word-pair fallback. */
import { dialogueBonus, getColloquialLM, supportedReadings } from './colloquial';
import { getOfflineLM, DEFAULT_LM, type LMWeights } from './ngram';
import { ADJECTIVES } from './adjectives';
import { EZAFE_PENALTY } from './ezafe';
import type { Segment } from './engine';
import type { LexLookup } from './lexicon';
import { analyzeVerb, analyzeVerbWithStems, nounAnalyses, verbAnalyses, type AstMode } from './morphology';
import { getVerbStems, bestReading, lookupReadings } from './dictionary';
import { loanAlternatives, parseUnits } from './translit';
import { pairStrength } from './pairs';
import { cleanZwnj } from './orthography';
import { carriesEzafe } from './phrases';
import { personNoun } from './word';
import type { LanguageStyle } from './languageStyle';
import { needsDialogueEvidence } from './register';
import { afterNounReading, copulaNext, LEXICON_AFTER, LEXICON_PAIRS, PRONOUNS } from './wordContext';

type Evidence = (a: number, b: number, c: number, base: number) => number;
export interface RankConfig {
  pair:number; lemma:number; prior:number; morph:number; syntax:number; width:number; lm?:LMWeights|false;
  register?: (keys: string[], model: import('./ngram').OfflineLM) => Evidence | undefined;
}
export const DEFAULT_RANK: RankConfig = {pair:.5,lemma:.25,prior:1.3,morph:1,syntax:.2,width:8,lm:DEFAULT_LM};
interface Candidate { fa:string; cost:number; kind:string; alignment?:number; spatialLink?:boolean }
const Z='\u200c';
const stop=new Set(['از','در','به','با','و','یا','که','را','رو','تا','این','آن','اون','اگر','اگه','ولی','اما','برای','هم','نه','من','تو','او','ما','شما','آنها','اونها','یک','یه','است','بود','شد','هست','نیست']);
const prep=new Set(['از','در','به','با','برای','روی','زیر','کنار','وسط','نزدیک','پشت','جلوی']);
const advVerb=/^(ن?می\u200c|ن?می(?:اد|رم|ره|ریم|رن)|(?:کرد|شد|بود|رفت|گفت|آمد|داد|خواست|داشت|رسید|دید)(?:م|ی|یم|ید|ند|ن|ه)?$)/;
const clauseEnd=(next:Segment|undefined)=>!next;
// Compensate for disjoint Minimal contexts with the existing offline pair
// index. Apply only in the second pass so the original spelling is the anchor.
const MINIMAL_PAIR_SCALE = 6;

// Require independent forms of the same light verb. A lone infinitive
// or the reverse pair is weak evidence for a compound predicate.
function compoundStrength(noun: string, verb: string): number {
  const forms = /^(?:ن?می‌|ن|ب)?کن(?:م|ی|ه|د|یم|ین|ید|ند|ن)?$/.test(verb) ? ['کن', 'کند', 'کرد', 'کردن'] :
    /^(?:ن?می‌|ن|ب)?ش(?:و|ه|م|ی|یم|ین|ید|ن|ود)$/.test(verb) ? ['شد', 'شود', 'شدن'] : undefined;
  if (!forms) return 0;
  let count = 0, strength = 0;
  for (const form of forms) {
    const pair = pairStrength(noun, form);
    if (pair) { count++; strength += pair; }
  }
  return count >= 2 ? strength / count : 0;
}
function lemmas(fa:string,lex:LexLookup):string[] {
 const a=[fa];
 for(const suffix of ['‌هایشان','‌هایمان','‌هایتان','‌هایی','‌های','‌ها','‌تر','‌ترین','‌ی','شان','مان','تان','شون','مون','تون','های','ان','ام','اش','ات','ها','مو','شو','تو','م','ت','ش','و','ی']){
  if(fa.endsWith(suffix)&&fa.length-suffix.length>=3){const stem=fa.slice(0,-suffix.length).replace(/‌$/,'');if(lex.dict?.has(stem)&&!a.includes(stem))a.push(stem);}
 }
 return a.slice(0,4);
}
const PRECIPITATION = new Set(['باران', 'بارون', 'برف', 'تگرگ', 'ژاله', 'رگبار']);
const FOREIGN_RELATIONS = new Set(['تحریم', 'تهدید', 'حمایت', 'محاصره', 'مذاکره', 'میانجیگری']);
function isHumanPlural(key: string, reading: string, lex: LexLookup): boolean {
  const stem = key.slice(0, -2);
  return reading.endsWith('ان') && personNoun(stem, lex) === reading.slice(0, -2);
}

const COUNTRY_HEADS = new Set(['کشور', 'دولت', 'حکومت', 'پایتخت', 'وزیر', 'سفیر', 'سفارت', 'امیر', 'مردم', 'نمایندگان', 'نماینده', 'کنسول', 'رئیس‌جمهور']);
const COUNTRIES = new Set(['قطر', 'عمان', 'سودان', 'یمن', 'مصر', 'هند', 'چین', 'کره', 'اردن', 'کوبا', 'پرتغال']);
const DIPLOMACY = new Set(['تحریم', 'مذاکره', 'مذاکرات', 'محاصره', 'تروریسم', 'میانجیگری', 'سفیر', 'سفارت', 'پیمان', 'توافقنامه']);
const TRANSPORT = new Set(['ریل', 'ایستگاه', 'مترو', 'مسافر', 'مسافران', 'واگن', 'بلیت', 'بلیط', 'حرکت', 'سوار', 'سفر']);

// Require a political predicate or diplomatic vocabulary in the same
// clause before replacing the ordinary reading of a subject or object.
function politicalRole(segments: Segment[], ids: number[], index: number): boolean {
  const marker = segments[ids[index + 1]]?.key;
  const marked = /^(?:ra|ro|niz|ham|az|ba)$/.test(marker ?? '');
  if (!marked && index !== 0) return false;
  let stance = false, diplomatic = false, from = false;
  for (let j = index + 1; j < Math.min(index + 9, ids.length); j++) {
    const word = segments[ids[j]].base;
    if (TRANSPORT.has(word)) return false;
    if (word === 'از') from = true;
    if (marked && DIPLOMACY.has(word)) diplomatic = true;
    // At the start of a clause the subject need not have an overt
    // marker. Require an international body or a diplomatic act.
    if (index === 0 && /^(?:ناتو|یونسکو|اوپک|سازمان‌ملل|تکذیب|محکومیت)$/.test(word)) diplomatic = true;
    if (word === 'استقبال' || word === 'انتقاد' || word === 'حمایت') stance = true;
  }
  return diplomatic || (stance && from && /^(?:niz|ham|az)$/.test(marker ?? ''));
}

// A postnominal quantity can follow several linked modifiers. Stop at
// the first unlinked word instead of scanning into another noun phrase.
function pluralQuantity(segments: Segment[], ids: number[], index: number): boolean {
  for (let j = index + 1; j < Math.min(index + 6, ids.length); j++) {
    const key = segments[ids[j]].key ?? '';
    if (/^(?:bishtar|kamtar|digar|mokhtalef|motaaded)i?$/.test(key)) return true;
    if (!key.endsWith('e') || /^(?:be|ke|che|ye)$/.test(key)) break;
  }
  return false;
}

// In کام برآمدن (a wish coming true), a source phrase can intervene
// between the noun and verb. A bare comparative کم از is inconclusive.
function wishPredicate(segments: Segment[], ids: number[], index: number): boolean {
  const key = (offset: number) => segments[ids[index + offset]]?.key ?? '';
  let offset = 1;
  if (key(offset) === 'az') {
    offset++;
    while (offset < 5 && key(offset).endsWith('e') && !key(offset + 1).startsWith('bar')) offset++;
    offset++;
  }
  const particle = key(offset);
  const predicate = particle === 'bar' ? particle + key(offset + 1) : particle;
  return /^bar(?:(?:na|ne)?y?amad(?:am|i|im|id|and|e)?|(?:ne)?miy?ay(?:am|i|ad|im|id|and))$/.test(predicate);
}

// Keep the verb alternatives closed: an attested homophone is not a reason
// to introduce arbitrary dictionary matches. Look only within this clause.
function options(segments: Segment[], ids: number[], index: number, lex: LexLookup, ast: AstMode, cfg: RankConfig): Candidate[] {
 const s = segments[ids[index]], prev = segments[ids[index - 1]], next = segments[ids[index + 1]];
 const earlier = segments[ids[index - 2]], third = segments[ids[index - 3]];
 const base=s.base,k=s.key??'', entry=lex.get(k),dict=lex.dict!;
 if (k === 'kam' && base === 'کم' && s.source !== 'learned' && s.source !== 'stem' &&
     !lex.stems?.has(k) && wishPredicate(segments, ids, index)) {
   return [{fa:'کام',cost:0,kind:'noun'}];
 }
 // Third-person forms of بردن and باریدن can share the same Latin
 // spelling. A precipitation subject licenses the long-vowel stem.
 if (prev && PRECIPITATION.has(prev.base) && !prep.has(earlier?.base ?? '') &&
     !entry && (s.source === 'morph' || s.source === 'dictionary' || s.source === 'rule')) {
   const present = /^(?:nemi|mi|be|na)bar(?:ad|e)$/.test(k);
   const past = /^(?:na|nemi|mi)?barid(?:e(?:ast)?)?$/.test(k);
   const stem = present ? 'بر' : 'برید';
   if ((present || past) && base.includes(stem)) {
     return [
       {fa:base.replace(stem, present ? 'بار' : 'بارید'), cost:-cfg.morph, kind:'verb'},
       {fa:base, cost:0, kind:'verb'},
     ];
   }
 }
 const verbs=verbAnalyses(k,ast);
 const reliableVerb=verbs[0]?.fa===base||(/^(?:mi|nemi)/.test(k)&&analyzeVerbWithStems(k,getVerbStems(),ast,true)===base);
 const frozen=(reliableVerb && verbs.length < 2)||s.source==='learned'||s.source==='stem'||!k||s.src.includes(' ')||s.src.includes('-')|| (entry && (entry.alts.length===0 || entry.fa!==base)) ||
  (s.prevKey!==undefined&&LEXICON_AFTER.has(s.prevKey+' '+k))||(s.nextKey!==undefined&&LEXICON_PAIRS.has(k+' '+s.nextKey));
 if(frozen)return [{fa:s.auto,cost:0,kind:'fixed'}];
 // Preserve a spelled-out broken plural or final ayn under attached
 // Ezafe. A frequent singular or silent-heh noun can share its skeleton.
 if (s.source === 'morph' && k.endsWith('e') && lex.get(k.slice(0, -1))?.fa === base &&
     ((base.endsWith('ع') && /[iu]e$/.test(k)) || (/^ت.ا.ی.$/.test(base) && /^ta.+a.+i.+e$/.test(k)))) {
   return [{fa:base,cost:0,kind:'noun'}];
 }
 // A written geminate in a linked noun can distinguish a short vowel
 // from an inserted alef. Keep the contextual reading over a common
 // homophone when the only difference is that vowel.
 if (s.source === 'morph' && /([^aeiou])\1e$/.test(k) && base.length === 2 &&
     !base.includes('ا') && lex.get(k.slice(0, -2))?.fa === base[0] + 'ا' + base[1]) {
   return [{fa:base,cost:0,kind:'noun'}];
 }
 if (reliableVerb) {
   if (s.subjunctiveComplement && base.startsWith('نگذاشت')) return [{fa:base,cost:0,kind:'verb'}];
   const left = [prev, earlier, third].map(w => w?.key);
   const from = left.includes('az') && !left.some(w => w === 'ra' || w === 'ro');
   // A time subject with a progressive past can express elapsed time.
   // Avoid the bare infinitive and vaght gozāshtan (to make time).
   const elapsed = /^(?:ne)?mi/.test(k) && verbs.some(v => v.stem === 'گذشت') &&
     ![...left, segments[ids[index - 4]]?.key].some(w => w === 'ra' || w === 'ro') &&
     [prev, earlier, third, segments[ids[index - 4]]].some(w =>
       w && /^(?:زمان|عمر|لحظات|دقایق|(?:ساعت|روز|سال|ماه|هفته)‌?ها)$/.test(w.base));
   const nominal = prev && (prep.has(prev.base) || (prev.key?.endsWith('e') && earlier && prep.has(earlier.base)))
     && !/^(?:mi|nemi)/.test(next?.key ?? '');
   return verbs.map(v => {
     const preferred = (v.kind === 'noun' && nominal) ||
       (from && (v.stem === 'گذشت' || v.stem === 'گذر')) || (elapsed && v.stem === 'گذشت');
     return { ...v, cost: cfg.morph * (preferred ? -0.5 : v.cost) };
   }).slice(0, cfg.width);
 }
 const hits=dict.lookup(k,8,true), best=hits[0]; const map=new Map<string,Candidate>();
 const offer=(fa:string|undefined,cost:number,kind:string)=>{if(!fa)return;fa=cleanZwnj(fa);if(fa===base)cost=Math.min(cost,0);if(!map.has(fa)||map.get(fa)!.cost>cost)map.set(fa,{fa,cost,kind});};
 offer(base,0,'base');
 if (s.source === 'rule' && !best) {
   for (const fa of loanAlternatives(k, base)) offer(fa, cfg.prior, 'variant');
 }
 if (entry?.alts.length && !COUNTRIES.has(base)) {
   const country = entry.alts.find(fa => COUNTRIES.has(fa));
   if (country && politicalRole(segments, ids, index)) return [{fa:country,cost:0,kind:'noun'}];
 }
 if (entry?.alts.includes('شعب') && !/eh$/i.test(s.src) && !lex.stems?.has('shoab') &&
     pluralQuantity(segments, ids, index)) {
   return [{fa:'شعب',cost:0,kind:'noun'}];
 }
 if (k === 'bad' && base === 'بد' && /^(?:saniye|daghighe|saat|ruz|hafte|mah|sal|lahze|marhale|daghayeghi)$/.test(prev?.key ?? '') &&
     copulaNext({ nextKey: next?.key, nextFa: next?.base })) return [{fa:base,cost:0,kind:'adjective'}];
 // Time expressions of the form az ... be bad are open on the right.
 if (k === 'bad' && prev?.key === 'be' && third?.key === 'az' && earlier &&
     /^(?:in|an|un|emruz|farda|hala|aknun|alan|inja|anja)$/.test(earlier.key ?? '')) {
   return [{fa:'بعد',cost:0,kind:'noun'}];
 }
 // Coordinated spatial expressions use بر rather than the noun بار.
 if (k === 'bare' && (prev?.key === 'o' || prev?.key === 'va') &&
     /^(?:dor|dur)$/.test(earlier?.key ?? '') && !lex.stems?.has('bar') && !/eh$/i.test(s.src)) {
   return [{fa:'بر',cost:0,kind:'noun'}];
 }
 // In an agent noun split across two words, the first part supplies
 // the context for the following place name, not the generic کننده.
 if (prev && ((COUNTRY_HEADS.has(prev.base) && prev.key && carriesEzafe(prev.key, prev.src, ast, k)) ||
     (earlier && FOREIGN_RELATIONS.has(earlier.base) && /^کننده(?:‌ی)?$/.test(prev.base)))) {
   const country = COUNTRIES.has(base) ? base : entry?.alts.find(fa => COUNTRIES.has(fa)) ??
     hits.filter(h => h.cost <= .8 && COUNTRIES.has(h.fa)).sort((a,b) => a.cost - b.cost)[0]?.fa;
   if (country && entry?.alts.includes(country) && /^(?:نمایندگان|سفیر|کنسول|وزیر)$/.test(prev.base)) {
     return [{fa:country,cost:0,kind:'noun'}];
   }
   if (country) offer(country, -cfg.morph, 'noun');
 }
 // A joined dictionary compound supports the reading of a separated
 // prefix even when its shorter homophone has higher frequency.
 if (next && entry?.alts.length && base.length >= 3 && next.base.length >= 3 &&
     entry.alts.some(fa => fa.length < base.length && !dict.has(fa + next.base)) &&
     dict.has(base + next.base)) offer(base, -cfg.morph, 'noun');
 // A possessive pronoun favours a common noun with a written vowel
 // over the corresponding place name (قوم vs قم).
 if (next && PRONOUNS.has(next.base) && /o[^aeiou]e$/.test(k) && !/eh$/i.test(s.src)) {
   const root = lex.get(k.slice(0, -1));
   const collective = root?.alts.find(fa => fa.includes('و') && fa.replace('و', '') === root.fa);
   if (collective) offer(collective, -cfg.morph, 'noun');
 }
 // A preposition cannot carry Ezafe. Prefer its attested long-vowel
 // noun reading when the typed link precedes a nominal complement.
 // Unlike بر, در is also a noun (door) and can take the link directly.
 if (next && base === 'بر' && s.source === 'morph' && !lex.stems?.has(k.slice(0, -1)) &&
     !stop.has(next.base) && carriesEzafe(k, s.src, ast, next.key)) {
   const noun = lex.get(k.slice(0, -1))?.alts.find(fa => fa.replace('ا', '') === base);
   if (noun) offer(noun, -cfg.morph, 'noun');
 }
 for(const [i,alt] of (entry?.alts??[]).entries())offer(alt,cfg.prior+.07*i,'lex');
 for(const h of hits) {
  const relative=h.score-(best?.score??h.score);
  const penalty=s.source==='lexicon'?cfg.prior+.70:s.source==='morph'?cfg.prior+.65:s.source==='rule'&&h.cost<=.8?-.25:cfg.prior*.55;
  offer(h.fa,penalty+Math.max(0,relative), 'dict');
 }
 // Dictionary-attested candidates from the existing word generator, incl. transliteration variants.
 for(const [i,fa] of s.candidates.entries()){
  if(dict.has(fa))offer(fa,cfg.prior+.10*i,'existing');
 }
 if (!entry && !stop.has(base)) {
   // A plural followed by unwritten Ezafe has the same spelling as
   // its unlinked form. Keep the usual stem ambiguity and stop filters.
   if (s.source === 'rule' && next && !best && /[^aeiou]ane$/.test(k) && !/eh$/i.test(s.src)) {
     const root = k.slice(0, -3);
     for (const h of dict.lookup(root, 3)) {
       if (h.cost <= .6 && h.fa.length >= 3 && !stop.has(h.fa) && !/[هاوی]$/.test(h.fa)) {
         offer(h.fa + 'ان', (-.42 + .3*h.cost)*cfg.morph, 'noun');
       }
     }
   }
   // A space may separate the halves of a dictionary compound. Resolve
   // the reading without changing the editable boundaries or learning keys.
   if (next && next.base.length >= 3 && !stop.has(next.base) && hits.length > 1 &&
       !dict.has(base + Z + next.base)) {
     const head = hits.find(h => h.cost <= .8 && dict.has(h.fa + Z + next.base));
     if (head) offer(head.fa, -.5 * cfg.morph, 'noun');
   }
   if (prev && prev.base.length >= 3 && !stop.has(prev.base) && (!best || best.cost > 1)) {
     const tail = getVerbStems().present.lookup(k, 1)[0];
     if (tail && tail.cost <= .6 && dict.has(prev.base + Z + tail.fa)) {
       offer(tail.fa, -.5 * cfg.morph, 'noun');
     }
   }
   for (const form of nounAnalyses(k, lex)) {
     if (stop.has(form.stem) || form.fa === base) continue;
     const plural = form.kind === 'plural' && prev?.key === 'hame' &&
       lex.get(k.replace(/(?:sh|[mt])$/, ''))?.fa === form.stem + 'ا';
     const object = form.kind === 'object' && base === form.stem;
     const fallback = s.source === 'rule' && !dict.has(base) && form.kind !== 'plural';
     const cost = plural || object || fallback ? -0.4 : cfg.prior + form.cost;
     offer(form.fa, cost * cfg.morph, 'noun');
   }
 }
 // Vowel-bearing plural and productive nominal suffixes: rank stem hypotheses, not a word allowlist.
 const morphs:[RegExp,string][]=[[/^(.{3,})yan$/,'یان'],[/^(.{3,})gan$/,'گان'],[/^(.{3,})aan$/,'ان'],[/^(.{3,})an$/,'ان'],[/^(.{3,})ha$/,'‌ها'],[/^(.{3,})haro$/,'‌ها رو'],[/^(.{3,})aro$/,'ا رو'],[/^(.{3,})o$/,'و'],[/^(.{3,})a$/,'ا'],[/^(.{3,})shuno$/,'شونو'],[/^(.{3,})muno$/,'مونو']];
 for(const [rx,suffix] of morphs){
  const m=rx.exec(k);if(!m)continue;const stem=m[1],e=lex.get(stem),dh=dict.lookup(stem,3);
  const roots=e?[{fa:e.fa,cost:0,score:0},...e.alts.map(fa=>({fa,cost:0,score:.5}))]:dh.filter(h=>h.cost<=.65);
  for(const [i,h] of roots.entries()) {
   if(/^(?:می|نمی)‌/.test(h.fa)||stop.has(h.fa))continue;
   if(suffix==='و'||suffix==='ا'){if(!e||s.source!=='rule')continue;}
   const strong=s.source==='rule'&&(!best||best.cost>1.1)&&!dict.has(base);
   const cost=(strong?-.42:cfg.prior+.32)+.28*i+.30*h.cost;
   const root = suffix === 'گان' && stem.endsWith('e') ? h.fa.replace(/ه$/, '') : h.fa;
   offer(root+suffix,cost*cfg.morph,'noun');
  }
 }
 // Restore an attested stem before a typed Ezafe, retaining vowel-final spelling.
 if(s.source==='rule'||(s.source==='morph'&&!dict.has(base)&&!reliableVerb)){
  const ez=/^(.{3,})(?:ye|e)$/.exec(k);
  if(ez&&next&&!stop.has(next.base)&&!advVerb.test(next.base)){
   const stem=ez[1],e=lex.get(stem),dh=dict.lookup(stem,3);
   const roots=e?[{fa:e.fa,cost:0},...e.alts.map(fa=>({fa,cost:.45}))]:dh.filter(h=>h.cost<=.65);
   for(const [i,h] of roots.entries()){
    if(stop.has(h.fa))continue;
    const fa=/[او]$/.test(h.fa)?h.fa+'ی':h.fa.endsWith('ه')?h.fa+Z+'ی':h.fa;
    const cost=s.source==='rule'&&(!best||best.cost>1.3)&&!dict.has(base)?-.24+.26*i+.3*h.cost:cfg.prior+.26*i+.3*h.cost;
    offer(fa,cost,'ezafe');
   }
  }
 }
 // Robust verbal alternatives for bare colloquial subjunctive endings and repeated letters.
 const variants=new Set<string>();
 if(/^nm/.test(k))variants.add(k.replace(/^nm/,'nemi'));
 if(/^nmi/.test(k))variants.add(k.replace(/^nmi/,'nemi'));
 if(/(.)\1\1/.test(k))variants.add(k.replace(/(.)\1{2,}/g,'$1'));
 if(/(?:i{2,}|u{2,}|e{2,})/.test(k))variants.add(k.replace(/([iue])\1+/g,'$1'));
 if(/([^aeiou])\1/.test(k))variants.add(k.replace(/([^aeiou])\1+/g,'$1'));
 if(/^(?:nemi|mi).+s(?:am|i|im|id|an|and)$/.test(k))variants.add(k.replace(/s(am|i|im|id|an|and)$/,'st$1'));
 for(const variant of variants){
  const v=analyzeVerb(variant,ast)??analyzeVerbWithStems(variant,getVerbStems(),ast,true);
  if(v&&(s.source!=='morph'||/^(?:mi|nemi)/.test(k))&&!reliableVerb)offer(v,(!best||best.cost>1.2?-.40:cfg.prior+.30)*cfg.morph,'verb');
  const e=lex.get(variant);if(e)offer(e.fa,(!best||best.cost>1.2?-.25:cfg.prior+.30)*cfg.morph,'variant');
  const h=dict.lookup(variant,1,true)[0];if(h&&h.cost<=.4&&s.source==='rule')offer(h.fa,(!best||best.cost>1.2?-.22:cfg.prior+.3)*cfg.morph,'variant');
 }
 if(/.{3,}(?:an|in|im|ad|and|e)$/.test(k)&&!entry&&(!best||best.cost>1.0)&&(s.source==='rule'||(/an$/.test(k)&&!isHumanPlural(k, base, lex)))&&!/^(?:mi|nemi|be|na|ne)/.test(k)){
  const v=analyzeVerb('be'+k,ast);
  if(v?.startsWith('ب')&&!v.startsWith('بی')&&v.slice(1)!==base)offer(v.slice(1),(clauseEnd(next)||next?.base==='که'?-.30:cfg.prior+.25)*cfg.morph,'verb');
 }
 // Adjective readings after a noun or before a finite verb; place/name decisions can still use pairs.
 if(entry?.alts.length&&next && advVerb.test(next.base))for(const a of [entry.fa,...entry.alts])if(ADJECTIVES.has(a))offer(a,-cfg.syntax,'adjective');
 if(entry?.alts.length&&prev && !stop.has(prev.base)&&!advVerb.test(prev.base))for(const a of entry.alts)if(ADJECTIVES.has(a)&&next && (stop.has(next.base)||advVerb.test(next.base)))offer(a,.05-cfg.syntax,'adjective');
 if(entry?.alts.length&&prev&&/e(?:h)?$/i.test(prev.src)&&!stop.has(prev.base)&&!advVerb.test(prev.base))for(const a of entry.alts)if(ADJECTIVES.has(a))offer(a,-cfg.syntax,'adjective');
 // Whole-word dictionary hits already carry bestReading's cost. Only reuse
 // it for the exact surface, since offer() may have changed the joiners.
 for(const hit of hits){
  const candidate=map.get(hit.fa);
  if(candidate)candidate.alignment=hit.cost;
 }
 return [...map.values()].sort((a,b)=>a.cost-b.cost).slice(0,cfg.width);
}

// The corpus contains both informal spellings and missing Ezafe marks. Compare
// against the pair decoder's reading before scoring any paths through the beam.
function preservesSpelling(segment: Segment, original: string, alternative: string, next?: Segment): boolean {
  const key = segment.key ?? '';
  if (segment.source === 'morph' && original.endsWith('ست') && key.endsWith('st') &&
      next?.key === 'ke' && !alternative.endsWith('ست')) return false;
  if (key.endsWith('eyi') && original.endsWith('ه' + Z + 'ای') && !alternative.endsWith('ای')) return false;
  if (key.endsWith('haye') && original.endsWith('های') && !alternative.endsWith('های')) return false;
  // A single-token dictionary hit cannot erase a resolved copula before که.
  if (segment.source === 'morph' && original.endsWith('ه که') && !alternative.endsWith('ه که')) return false;
  if (original.endsWith('ه' + Z + 'ی')) {
    // An omitted Ezafe must retain the noun. Keep the written link when it
    // determines the following attributive reading.
    return alternative === original.slice(0, -2) && !!next &&
      !ADJECTIVES.has(next.base) && !afterNounReading(next.key ?? '', key, next.nextKey);
  }
  if (original.startsWith('آ') && alternative.startsWith('ا') &&
      original.slice(1).replaceAll(Z, '') === alternative.slice(1)) return false;
  if (original.endsWith('ه') && /eh$/i.test(segment.src) && !alternative.endsWith('ه')) return false;
  // A repeated final consonant adds a suffix that was never typed.
  if (alternative === original + original.slice(-1) && !/(.)\1$/.test(key)) return false;
  return true;
}

export function rankContext(
 segments: Segment[], lex: LexLookup, ast: AstMode, cfg: RankConfig = DEFAULT_RANK, style: LanguageStyle = 'auto',
): void {
 if(!lex.dict)return;
 const lemmaCache=new Map<string,string[]>(), pairCache=new Map<string,number>();
 const getLemma=(w:string)=>{let r=lemmaCache.get(w);if(!r){r=lemmas(w,lex);lemmaCache.set(w,r);}return r;};
 const connection=(a:Candidate,b:Candidate)=>{
  const k=a.fa+'\0'+b.fa,old=pairCache.get(k);if(old!==undefined)return old;
  let reward=0;
  if(!stop.has(a.fa)&&!stop.has(b.fa)&&!PRONOUNS.has(a.fa)&&!PRONOUNS.has(b.fa)){
   const exact=pairStrength(a.fa,b.fa);
   if(exact) reward=cfg.pair*exact;
   else for(const x of getLemma(a.fa))for(const y of getLemma(b.fa))reward=Math.max(reward,cfg.pair*cfg.lemma*pairStrength(x,y));
  }
  if(prep.has(a.fa)&&advVerb.test(b.fa))reward-=cfg.syntax*.6;
  pairCache.set(k,reward);return reward;
 };
 const run=(ids:number[])=>{
  if(!ids.length)return;
  const lists = ids.map((_, j) => options(segments, ids, j, lex, ast, cfg));
  // No alternative path or corpus expansion is possible for a fixed phrase.
  if (lists.every(list => list.length === 1 && list[0].kind === 'fixed')) return;
  const dp:number[][]=[],back:number[][]=[];
  for(let i=0;i<lists.length;i++){dp[i]=[];back[i]=[];for(let j=0;j<lists[i].length;j++){
    let best=Infinity,bi=0; if(!i)best=0;else for(let p=0;p<lists[i-1].length;p++){let score=dp[i-1][p]-connection(lists[i-1][p],lists[i][j]);if(score<best){best=score;bi=p;}}
    dp[i][j]=best+lists[i][j].cost;back[i][j]=bi;
  }}
  const lmConfig=cfg.lm===undefined?DEFAULT_LM:cfg.lm;
  const primary = lmConfig === false ? undefined : getOfflineLM();
  const anchor: number[] = [];
  let q = dp.at(-1)!.reduce((m, v, i, a) => v < a[m] ? i : m, 0);
  for (let i = ids.length - 1; i >= 0; i--) {
    anchor[i] = q;
    q = back[i][q];
  }
  // Corpus vocabulary broadens low-confidence candidate sets without modifying the curated lexicon.
  if (primary) for(let i=0;i<ids.length;i++){
   const seg=segments[ids[i]],list=lists[i],chosen=list[anchor[i]];
   if(chosen.kind==='fixed'||['noun','verb','variant','ezafe'].includes(chosen.kind)||!seg.key||seg.key.length<3)continue;
   if(seg.source!=='rule'&&seg.source!=='dictionary'&&seg.source!=='morph')continue;
   const hits=lex.dict!.lookup(seg.key,1,true),best=hits[0];
   const corpus=primary.lookup(seg.key).filter(h=>h.cost<=.8);
   for(const h of corpus){
    if(list.some(x=>x.fa===h.fa))continue;
    // Keep the candidate alignment, and require stronger evidence for overriding a confident word.
    const cost=(seg.source==='rule'&&(!best||best.cost>1.0)?.20:1.0)+h.cost*.60;
    list.push({fa:h.fa,cost,kind:'corpus'});
    if(list.length>=12)break;
   }
  }
  // The pair decoder defines the anchor. Only the primary vocabulary can
  // extend its shortlist. Dialogue support is evaluated on the final lists.
  const small = (!primary || primary.minimal) && lmConfig !== false && ids.length > 1 &&
    lists.some(list => list.length > 1) &&
    (style !== 'written' || needsDialogueEvidence(ids.map(i => segments[i].key ?? '')))
    ? getColloquialLM() : undefined;
  const dialogueTokens = small && lists.map(list => list.map(c => small.tokens(c.fa)));
  const support = small && dialogueTokens && supportedReadings(small, dialogueTokens);
  const lm = primary ?? (support?.some(row => row.some(Boolean)) ? small : undefined);
  if(lmConfig!==false && lm){
   const mix = cfg.register?.(ids.map(i => segments[i].key ?? ''), lm);
   // State consists of last two LM tokens and previous candidate; keeps trigram context.
   type State={score:number,a:number,b:number,last:number,prev:State|null};
   let states:State[]=[{score:0,a:lm.start,b:lm.start,last:-1,prev:null}];
   const tokens = primary ? lists.map(list=>list.map(c=>lm.tokens(c.fa))) : dialogueTokens!;
   const compact=(s:string)=>s.replace(/[\s\u200c]/g,'');
   // Evaluate once per candidate, independent of the number of beam states.
   const allowed = lists.map((list, i) => {
    const segment = segments[ids[i]], original = list[anchor[i]];
    if (list.length === 1) return [true];
    // Align only surviving alternatives and their anchor, once per segment.
    let readings: ReturnType<typeof lookupReadings> | undefined;
    const alignment = (c: Candidate) => c.alignment ??= bestReading(
      readings ??= lookupReadings(parseUnits(segment.key ?? ''), true), c.fa
    ).cost;
    const key = segment.key ?? '', before = compact(original.fa);
    const baseToken = tokens[i][anchor[i]][0];
    const prev = segments[ids[i - 1]], next = segments[ids[i + 1]];
    const linked = lm.minimal && next && carriesEzafe(key, segment.src, ast, next.key);
    // A consonant-final stem with unwritten Ezafe consumes the final -e.
    // Charging it as a deletion makes a spurious written suffix look closer.
    if (linked && (segment.source === 'morph' || segment.source === 'dictionary') && original.fa === segment.base &&
        /[^aeiouy']e$/.test(key) && !/[اوی]$/.test(before)) {
      const root = key.slice(0, -1);
      if (lex.get(root)?.fa === original.fa ||
          (segment.source === 'dictionary' && lex.dict!.lookup(root, 1)[0]?.fa === original.fa)) {
        const stem = bestReading(lookupReadings(parseUnits(root), true), original.fa);
        original.alignment = Math.min(alignment(original), stem.cost + EZAFE_PENALTY);
      }
    }
    const attributive = ADJECTIVES.has(original.fa) && prev && carriesEzafe(prev.key ?? '', prev.src, ast);
    return list.map((cand, j) => {
      if (j === anchor[i]) return true;
      if (!primary && support && !support[i][j]) return false;
      if (attributive || ['noun','verb','variant','ezafe'].includes(original.kind)) return false;
      if (!preservesSpelling(segment, original.fa, cand.fa, next)) return false;
      const after = compact(cand.fa);
      if (lm.minimal) {
        // Pair frequency cannot justify removing written Ezafe, adding a
        // final heh before an adjective or replacing explicit long a with i.
        if (linked && key.endsWith('ye') && /[هاو]ی$/.test(before)) return false;
        // A written alif in a broken plural is not interchangeable
        // with the singular's final heh when the glide was explicit.
        if (linked && /aye[^aeiou]+e$/.test(key) && /ای.$/.test(before) && after === before.replace(/ای(.)$/, 'ی$1ه')) return false;
        if (linked && after === before + 'ه' && (ADJECTIVES.has(next.base) || afterNounReading(next.key ?? '', key, next.nextKey))) return false;
        if (key.endsWith('a') && before.endsWith('ا') && after.endsWith('ی')) return false;
        // Retain a typed glide and a long a next to i. Removing them
        // changes the spoken word, even if a shorter word is frequent.
        if (key.endsWith('ay') && /[اأ]ی$/.test(before) && before.slice(0, -1).replace('أ', 'ا') === after) return false;
        if (key.includes('ia') && before.includes('یا') && before.replace('یا', 'ی') === after) return false;
      }
      if (/(?:a|o|i|ha|aye|ayi|aro|haaye)$/.test(key) && before.startsWith(after) && before.length > after.length) return false;
      // Re-align a spatial linker without its unwritten Ezafe only when
      // both the directional pair and the primary model attest this use.
      if (lm.minimal && prev && linked && prep.has(prev.base) && prep.has(cand.fa) &&
          /[^aeiou]e$/.test(key) && !/eh$/i.test(segment.src) && alignment(cand) - alignment(original) <= 1 &&
          pairStrength(prev.base, cand.fa) &&
          lm.pairCount(tokens[i-1][anchor[i-1]].at(-1)!, tokens[i][j][0])) {
        const stem = bestReading(lookupReadings(parseUnits(key.slice(0, -1)), true), cand.fa);
        if (stem.cost <= alignment(original)) {
          cand.alignment = Math.min(alignment(cand), stem.cost);
          cand.spatialLink = true;
        }
      }
      const extra = alignment(cand) - alignment(original);
      if (extra > 1) return false;
      // An unwritten Ezafe can explain a missing final heh before another word,
      // but cannot justify changing the stem or dropping a clause-final copula.
      if (key.endsWith('e') && before.endsWith('ه') && !after.endsWith('ه')) {
        if (!next && before.slice(0, -1) === after) return false;
        if (extra > 0 && before.slice(0, -1) !== after) return false;
      }
      const token = tokens[i][j][0];
      if (ids.length === 1) {
        // Sentence boundaries alone cannot displace an attested standalone
        // reading. Allow a better-supported isolated form for unseen readings.
        const standalone = (id: number) => lm.counts(lm.start, id, lm.end).t;
        return extra <= 0 && !standalone(baseToken) && standalone(token) > 0 &&
          lm.counts(0, 0, token).u > lm.counts(0, 0, baseToken).u;
      }
      // Hamza variants are often collapsed in informal writing. Require
      // evidence for the spelling in the whole local phrase.
      if (before !== after && before.replace(/ؤ/g, 'و').replace(/ئ/g, 'ی') === after) {
        const left = i ? tokens[i-1][anchor[i-1]].at(-1)! : lm.start;
        const right = i+1 < ids.length ? tokens[i+1][anchor[i+1]][0] : lm.end;
        return lm.counts(left, token, right).t > lm.counts(left, baseToken, right).t;
      }
      return true;
    });
   });
   // Evaluate right-hand context once per candidate, before beam expansion.
   const scales = lm.minimal && lists.map((list, i) => list.map((cand, j) => {
     const original = list[anchor[i]], right = lists[i+1]?.[anchor[i+1]];
     if (j === anchor[i] || !allowed[i][j] || cand.alignment! < original.alignment!) return MINIMAL_PAIR_SCALE;
     // An incoming collocation should not displace a better-attested
     // complement before a preposition, even if stop words were skipped.
     if (right && prep.has(right.fa) && pairStrength(original.fa, right.fa) > pairStrength(cand.fa, right.fa)) return 1;
     if (segments[ids[i]].source === 'lexicon' && cand.kind !== 'lex' &&
         (!right || !pairStrength(cand.fa, right.fa))) return 1;
     return MINIMAL_PAIR_SCALE;
   }));
   for(let i=0;i<lists.length;i++){
    const next=new Map<string,State>();
    for(const s of states)for(let j=0;j<lists[i].length;j++){
     if(!allowed[i][j])continue;
     const cand=lists[i][j];
     let a=s.a,b=s.b,cost=s.score+cand.cost;
     if(i){
       const left = lists[i-1][s.last];
       const pair = connection(left,cand);
       let reward = pair;
       if (scales && pair > 0) {
         const corroborated = scales[i][j] === 1 && lm.pairCount(s.b, tokens[i][j][0]);
         reward *= corroborated ? MINIMAL_PAIR_SCALE : scales[i][j];
       } else if (scales && !pair && cand.spatialLink && s.last === anchor[i-1]) {
         // Ordinary stop words have no pair reward. A confirmed spatial
         // complement also carries the direction of its governing preposition.
         reward = cfg.pair * MINIMAL_PAIR_SCALE * pairStrength(left.fa, cand.fa);
       } else if (scales && !pair && lists[i-1].length > 1 &&
           left.alignment! <= lists[i-1][anchor[i-1]].alignment! + .3 &&
           (!segments[ids[i-1]].key?.endsWith('i') || left.fa.endsWith('ی'))) {
         reward = cfg.pair * MINIMAL_PAIR_SCALE * compoundStrength(left.fa, cand.fa);
       }
       cost -= reward;
     }
     // Every allowed alternative and its anchor were aligned above.
     const extra = j === anchor[i] ? 0 : cand.alignment! - lists[i][anchor[i]].alignment!;
     if (lm.minimal && j !== anchor[i]) {
       // Vocabulary membership alone is not evidence against an unknown spelling.
       cost -= Math.min(1, Math.max(0, -extra));
     }
     if (j !== anchor[i]) {
       let penalty = lmConfig.switchCost;
       // Prefer a closer transcription if the actual left context also
       // favors it. Compare counts only inside the same primary model.
       if (lm.minimal && i && extra < 0 && s.b) {
         const count = lm.pairCount(s.b, tokens[i][j][0]);
         const prior = lm.pairCount(s.b, tokens[i][anchor[i]][0]);
         if (count > prior) penalty *= (prior + 1) / (count + 1);
       }
       cost += penalty + .45 * Math.max(0, extra);
     }
     // A frequent prepositional phrase can be a poor cue for a name.
     // If the original fits at least as well, keep unigram and right-hand
     // evidence, but do not reward the alternative for this preposition.
     const weakLeft = lm.minimal && i > 0 && j !== anchor[i] &&
       extra >= 0 && prep.has(lists[i-1][s.last].fa) &&
       !(cand.spatialLink && s.last === anchor[i-1]);
     const words = tokens[i][j];
     if (primary && small && dialogueTokens && i && (support?.[i][j] || support?.[i-1][s.last])) {
       cost -= dialogueBonus(small, dialogueTokens[i-1][s.last], dialogueTokens[i][j]);
     }
     for(let k = 0; k < words.length; k++){
       const c = words[k];
       const base = weakLeft && k === 0 ? lm.evidence(0,0,c,lmConfig) : lm.evidence(a,b,c,lmConfig);
       cost -= mix ? mix(a,b,c,base) : base;
       a=b;b=c;
     }
     const key=a+':'+b+':'+j,old=next.get(key);
     if(!old||cost<old.score)next.set(key,{score:cost,a,b,last:j,prev:s});
    }
    states=[...next.values()].sort((a,b)=>a.score-b.score).slice(0,64);
   }
   for (const s of states) {
     const base = lm.evidence(s.a,s.b,lm.end,lmConfig);
     s.score -= mix ? mix(s.a,s.b,lm.end,base) : base;
   }
   let state:State|null=states.reduce((m,s)=>s.score<m.score?s:m);
   for(let i=ids.length-1;i>=0&&state;i--){
    const s=segments[ids[i]],winner=lists[i][state.last].fa;
    if(s.source!=='learned'&&s.source!=='stem'&&winner!==s.base){s.base=s.auto=winner;s.candidates=[winner,...s.candidates.filter(x=>x!==winner)];}
    state=state.prev;
   }
   return;
  }
  for(let i=ids.length-1;i>=0;i--){const s=segments[ids[i]],winner=lists[i][anchor[i]].fa;
   if(s.source!=='learned'&&s.source!=='stem'&&winner!==s.base){s.base=s.auto=winner;s.candidates=[winner,...s.candidates.filter(x=>x!==winner)];}
  }
 };
 let ids:number[]=[];
 for(let i=0;i<segments.length;i++){const s=segments[i];if(s.kind==='word')ids.push(i);else if(s.kind!=='space'||s.src.includes('\n')){run(ids);ids=[];}}
 run(ids);
}
