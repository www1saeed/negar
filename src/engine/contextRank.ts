/** Offline sequence decoder with dictionary and word-pair fallback. */
import { getColloquialLM, supportedReadings } from './colloquial';
import { getOfflineLM, DEFAULT_LM, type LMWeights } from './ngram';
import { ADJECTIVES } from './adjectives';
import type { Segment } from './engine';
import type { LexLookup } from './lexicon';
import { analyzeVerb, analyzeVerbWithStems, nounAnalyses, verbAnalyses, type AstMode } from './morphology';
import { getVerbStems, bestReading, lookupReadings } from './dictionary';
import { parseUnits } from './translit';
import { pairStrength } from './pairs';
import { cleanZwnj } from './orthography';
import { carriesEzafe } from './phrases';
import { afterNounReading, LEXICON_AFTER, LEXICON_PAIRS, PRONOUNS } from './wordContext';

type Evidence = (a: number, b: number, c: number, base: number) => number;
export interface RankConfig {
  pair:number; lemma:number; prior:number; morph:number; syntax:number; width:number; lm?:LMWeights|false;
  register?: (keys: string[], model: import('./ngram').OfflineLM) => Evidence | undefined;
}
export const DEFAULT_RANK: RankConfig = {pair:.5,lemma:.25,prior:1.3,morph:1,syntax:.2,width:8,lm:DEFAULT_LM};
interface Candidate { fa:string; cost:number; kind:string; alignment?:number }
const Z='\u200c';
const stop=new Set(['از','در','به','با','و','یا','که','را','رو','تا','این','آن','اون','اگر','اگه','ولی','اما','برای','هم','نه','من','تو','او','ما','شما','آنها','اونها','یک','یه','است','بود','شد','هست','نیست']);
const prep=new Set(['از','در','به','با','برای','روی','زیر','کنار','وسط','نزدیک','پشت','جلوی']);
const advVerb=/^(ن?می\u200c|ن?می(?:اد|رم|ره|ریم|رن)|(?:کرد|شد|بود|رفت|گفت|آمد|داد|خواست|داشت|رسید|دید)(?:م|ی|یم|ید|ند|ن|ه)?$)/;
const clauseEnd=(next:Segment|undefined)=>!next;
// Compensate for disjoint Minimal contexts with the existing offline pair
// index. Apply only in the second pass so the original spelling is the anchor.
const MINIMAL_PAIR_SCALE = 6;
function lemmas(fa:string,lex:LexLookup):string[] {
 const a=[fa];
 for(const suffix of ['‌هایشان','‌هایمان','‌هایتان','‌هایی','‌های','‌ها','‌تر','‌ترین','‌ی','شان','مان','تان','شون','مون','تون','های','ان','ام','اش','ات','ها','مو','شو','تو','م','ت','ش','و','ی']){
  if(fa.endsWith(suffix)&&fa.length-suffix.length>=3){const stem=fa.slice(0,-suffix.length).replace(/‌$/,'');if(lex.dict?.has(stem)&&!a.includes(stem))a.push(stem);}
 }
 return a.slice(0,4);
}
// Keep the verb alternatives closed: an attested homophone is not a reason
// to introduce arbitrary dictionary matches. Look only within this clause.
function options(s:Segment,prev:Segment|undefined,next:Segment|undefined,lex:LexLookup,ast:AstMode,cfg:RankConfig,
  earlier: Segment | undefined, third: Segment | undefined):Candidate[]{
 const base=s.base,k=s.key??'', entry=lex.get(k),dict=lex.dict!;
 const verbs=verbAnalyses(k,ast);
 const reliableVerb=verbs[0]?.fa===base||(/^(?:mi|nemi)/.test(k)&&analyzeVerbWithStems(k,getVerbStems(),ast,true)===base);
 const frozen=(reliableVerb && verbs.length < 2)||s.source==='learned'||s.source==='stem'||!k||s.src.includes(' ')||s.src.includes('-')|| (entry && (entry.alts.length===0 || entry.fa!==base)) ||
  (s.prevKey!==undefined&&LEXICON_AFTER.has(s.prevKey+' '+k))||(s.nextKey!==undefined&&LEXICON_PAIRS.has(k+' '+s.nextKey));
 if(frozen)return [{fa:s.auto,cost:0,kind:'fixed'}];
 if (reliableVerb) {
   const left = [prev, earlier, third].map(w => w?.key);
   const from = left.includes('az') && !left.some(w => w === 'ra' || w === 'ro');
   const nominal = prev && (prep.has(prev.base) || (prev.key?.endsWith('e') && earlier && prep.has(earlier.base)))
     && !/^(?:mi|nemi)/.test(next?.key ?? '');
   return verbs.map(v => {
     const preferred = (v.kind === 'noun' && nominal) ||
       (from && (v.stem === 'گذشت' || v.stem === 'گذر'));
     return { ...v, cost: cfg.morph * (preferred ? -0.5 : v.cost) };
   }).slice(0, cfg.width);
 }
 const hits=dict.lookup(k,8,true), best=hits[0]; const map=new Map<string,Candidate>();
 const offer=(fa:string|undefined,cost:number,kind:string)=>{if(!fa)return;fa=cleanZwnj(fa);if(fa===base)cost=Math.min(cost,0);if(!map.has(fa)||map.get(fa)!.cost>cost)map.set(fa,{fa,cost,kind});};
 offer(base,0,'base');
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
   offer(h.fa+suffix,cost*cfg.morph,'noun');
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
 if(/.{3,}(?:an|in|im|ad|and|e)$/.test(k)&&!entry&&(!best||best.cost>1.0)&&(s.source==='rule'||/an$/.test(k))&&!/^(?:mi|nemi|be|na|ne)/.test(k)){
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

export function rankContext(segments:Segment[],lex:LexLookup,ast:AstMode,cfg:RankConfig=DEFAULT_RANK):void{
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
  const lists=ids.map((i,j)=>options(segments[i],j?segments[ids[j-1]]:undefined,j+1<ids.length?segments[ids[j+1]]:undefined,lex,ast,cfg,segments[ids[j-2]],segments[ids[j-3]]));
  // No alternative path or corpus expansion is possible for a fixed phrase.
  if (lists.every(list => list.length === 1 && list[0].kind === 'fixed')) return;
  const dp:number[][]=[],back:number[][]=[];
  for(let i=0;i<lists.length;i++){dp[i]=[];back[i]=[];for(let j=0;j<lists[i].length;j++){
    let best=Infinity,bi=0; if(!i)best=0;else for(let p=0;p<lists[i-1].length;p++){let score=dp[i-1][p]-connection(lists[i-1][p],lists[i][j]);if(score<best){best=score;bi=p;}}
    dp[i][j]=best+lists[i][j].cost;back[i][j]=bi;
  }}
  const lmConfig=cfg.lm===undefined?DEFAULT_LM:cfg.lm;
  const primary = lmConfig === false ? undefined : getOfflineLM();
  // The small model can only rank existing alternatives in a phrase.
  const small = (!primary || primary.minimal) && lmConfig !== false && ids.length > 1 && lists.some(list => list.length > 1)
    ? getColloquialLM() : undefined;
  const dialogueTokens = small && lists.map(list => list.map(c => small.tokens(c.fa)));
  const readings = small && dialogueTokens && supportedReadings(small, dialogueTokens);
  const support = readings?.some(row => row.some(Boolean)) ? readings : undefined;
  const lm = support ? small : primary;
  if(lmConfig!==false && lm){
   const mix = cfg.register?.(ids.map(i => segments[i].key ?? ''), lm);
   // State consists of last two LM tokens and previous candidate; keeps trigram context.
   const anchor:number[]=[];let q=dp.at(-1)!.reduce((m,v,i,a)=>v<a[m]?i:m,0);
   for(let i=ids.length-1;i>=0;i--){anchor[i]=q;q=back[i][q];}
   type State={score:number,a:number,b:number,last:number,prev:State|null};
   let states:State[]=[{score:0,a:lm.start,b:lm.start,last:-1,prev:null}];
   // Corpus vocabulary broadens low-confidence candidate sets without modifying the curated lexicon.
   if (!support) for(let i=0;i<ids.length;i++){
    const seg=segments[ids[i]],list=lists[i],chosen=list[anchor[i]];
    if(chosen.kind==='fixed'||['noun','verb','variant','ezafe'].includes(chosen.kind)||!seg.key||seg.key.length<3)continue;
    if(seg.source!=='rule'&&seg.source!=='dictionary'&&seg.source!=='morph')continue;
    const hits=lex.dict!.lookup(seg.key,1,true),best=hits[0];
    const corpus=lm.lookup(seg.key).filter(h=>h.cost<=.8);
    for(const h of corpus){
     if(list.some(x=>x.fa===h.fa))continue;
     // Keep the candidate alignment, and require stronger evidence for overriding a confident word.
     const cost=(seg.source==='rule'&&(!best||best.cost>1.0)?.20:1.0)+h.cost*.60;
     list.push({fa:h.fa,cost,kind:'corpus'});
     if(list.length>=12)break;
    }
   }
   const tokens=support && dialogueTokens ? dialogueTokens : lists.map(list=>list.map(c=>lm.tokens(c.fa)));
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
    const attributive = ADJECTIVES.has(original.fa) && prev && carriesEzafe(prev.key ?? '', prev.src, ast);
    return list.map((cand, j) => {
      if (j === anchor[i]) return true;
      if (support && !support[i][j]) return false;
      if (attributive || ['noun','verb','variant','ezafe'].includes(original.kind)) return false;
      if (!preservesSpelling(segment, original.fa, cand.fa, next)) return false;
      const after = compact(cand.fa);
      if (lm.minimal) {
        // Pair frequency cannot justify removing written Ezafe, adding a
        // final heh before an adjective or replacing explicit long a with i.
        if (linked && key.endsWith('ye') && /[هاو]ی$/.test(before)) return false;
        if (linked && after === before + 'ه' && (ADJECTIVES.has(next.base) || afterNounReading(next.key ?? '', key, next.nextKey))) return false;
        if (key.endsWith('a') && before.endsWith('ا') && after.endsWith('ی')) return false;
      }
      if (/(?:a|o|i|ha|aye|ayi|aro|haaye)$/.test(key) && before.startsWith(after) && before.length > after.length) return false;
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
   for(let i=0;i<lists.length;i++){
    const next=new Map<string,State>();
    for(const s of states)for(let j=0;j<lists[i].length;j++){
     if(!allowed[i][j])continue;
     const cand=lists[i][j];
     let a=s.a,b=s.b,cost=s.score+cand.cost;
     if(i){
       const pair = connection(lists[i-1][s.last],cand);
       cost -= lm.minimal && pair > 0 ? MINIMAL_PAIR_SCALE * pair : pair;
     }
     // Every allowed alternative and its anchor were aligned above.
     const extra = j === anchor[i] ? 0 : cand.alignment! - lists[i][anchor[i]].alignment!;
     if (lm.minimal && j !== anchor[i]) {
       // Vocabulary membership alone is not evidence against an unknown spelling.
       cost -= Math.min(1, Math.max(0, -extra));
     }
     if(j!==anchor[i])cost+=lmConfig.switchCost+.45*Math.max(0,extra);
     // A frequent prepositional phrase can be a poor cue for a name.
     // If the original fits at least as well, keep unigram and right-hand
     // evidence, but do not reward the alternative for this preposition.
     const weakLeft = lm.minimal && i > 0 && j !== anchor[i] &&
       extra >= 0 && prep.has(lists[i-1][s.last].fa);
     const words = tokens[i][j];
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
  let j=dp.at(-1)!.reduce((m,v,i,a)=>v<a[m]?i:m,0);
  for(let i=ids.length-1;i>=0;i--){const s=segments[ids[i]],winner=lists[i][j].fa;
   if(s.source!=='learned'&&s.source!=='stem'&&winner!==s.base){s.base=s.auto=winner;s.candidates=[winner,...s.candidates.filter(x=>x!==winner)];}
   j=back[i][j];
  }
 };
 let ids:number[]=[];
 for(let i=0;i<segments.length;i++){const s=segments[i];if(s.kind==='word')ids.push(i);else if(s.kind!=='space'||s.src.includes('\n')){run(ids);ids=[];}}
 run(ids);
}
