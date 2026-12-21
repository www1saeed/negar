import type { DictMatch } from './dictionary';
import { hasOfflineLM, openStore } from './ngramData/index';

export { hasOfflineLM };
export interface ModelStore {
  readonly V: number;
  readonly events: number;
  wordId(word: string): number;
  lookup(key: string): DictMatch[];
  unigram(id: number): number;
  bigram(id: number): number;
  trigram(id: number): number;
}

export interface LMWeights { bigram:number; trigram:number; unigram:number; switchCost:number }
export const DEFAULT_LM:LMWeights={bigram:.8,trigram:.6,unigram:.07,switchCost:.55};
function normalize(s:string):string{
 return s.normalize('NFC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[ۀة]/g,'ه').replace(/[\u200c\u200dـ\p{M}]/gu,'');
}
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
export class OfflineLM {
 readonly start = 1;
 readonly end = 2;
 private readonly V: number;
 private readonly denom: number;

 constructor(private readonly store: ModelStore) {
   this.V = store.V;
   this.denom = store.events + .25 * this.V;
 }

 lookup(key: string) { return this.store.lookup(key); }
 wordId(word: string) { return this.store.wordId(word); }
 /** Surface token sequence, same normalization as training script. */
 tokens(s:string):number[]{
  const words=normalize(s).match(/[\u0621-\u063a\u0641-\u064a\u066e-\u06d3]+/g)??[];
  const result:number[]=[];
  for(let i=0;i<words.length;i++){
   let word=words[i];if((word==='می'||word==='نمی')&&i+1<words.length)word+=words[++i];
   result.push(this.store.wordId(word));
  }
  return result.length?result:[0];
 }
 /** Smoothed conditional ratios. Backoff and clipping keep sparse counts bounded. */
 evidence(a:number,b:number,c:number,w:LMWeights):number{
  if(!c)return 0;
  const uc=this.store.unigram(c),p1=(uc+.25)/this.denom;
  const ub=b?this.store.unigram(b):0,bc=b?this.store.bigram(b*this.V+c):0;
  const p2=b?(bc+20*p1)/(ub+20):p1;
  const ab=a&&b?this.store.bigram(a*this.V+b):0,abc=ab?this.store.trigram((a*this.V+b)*this.V+c):0;
  const p3=ab?(abc+8*p2)/(ab+8):p2;
  const e2=clamp(Math.log(p2/p1),-.5,4.0)*(bc?bc/(bc+1):.5);
  const e3=clamp(Math.log(p3/p2),-.5,4.0)*(abc?abc/(abc+1):.5);
  return w.bigram*e2+w.trigram*e3+(c===this.end?0:w.unigram*Math.log1p(uc));
 }
 /** Returns exact raw counts for debugging/validation. */
 counts(a:number,b:number,c:number){return {u:this.store.unigram(c),b:this.store.bigram(b*this.V+c),t:this.store.trigram((a*this.V+b)*this.V+c)};}
}
let instance: OfflineLM | undefined;
export function getOfflineLM(): OfflineLM | undefined {
  if (!hasOfflineLM) return undefined;
  return instance ??= new OfflineLM(openStore());
}
