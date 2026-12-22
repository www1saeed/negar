import type { DictMatch } from './dictionary';
import { ngramWords } from './ngramWords';
import { hasOfflineLM, openStore } from './ngramData/index';

export { hasOfflineLM };
export interface ModelStore {
  readonly minimal?: boolean;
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

 get minimal() { return this.store.minimal; }
 /** Sparse models reserve zero for unknown words, never a pair observation. */
 pairCount(left: number, right: number): number {
   return left && right ? this.store.bigram(left * this.V + right) : 0;
 }
 lookup(key: string) { return this.store.lookup(key); }
 wordId(word: string) { return this.store.wordId(word); }
 /** Surface token sequence, same normalization as training script. */
 tokens(s:string):number[]{
  const words = ngramWords(s);
  return words.length ? words.map(word => this.store.wordId(word)) : [0];
 }
 /** Smoothed conditional ratios. Backoff and clipping keep sparse counts bounded. */
 evidence(a:number,b:number,c:number,w:LMWeights):number{
  if(!c)return 0;
  const uc=this.store.unigram(c),p1=(uc+.25)/this.denom;
  const ub=b?this.store.unigram(b):0,bc=b?this.store.bigram(b*this.V+c):0;
  const p2=b?(bc+20*p1)/(ub+20):p1;
  // The only triples in Minimal are single words between sentence markers.
  const history = a && b && (!this.minimal || (a === this.start && c === this.end));
  const ab=history?this.store.bigram(a*this.V+b):0,abc=ab?this.store.trigram((a*this.V+b)*this.V+c):0;
  const p3=ab?(abc+8*p2)/(ab+8):p2;
  // Minimal deliberately omits most transitions. Missing entries carry no
  // evidence against a spelling, even after a frequent context.
  const e2=this.minimal && !bc ? 0 : clamp(Math.log(p2/p1),-.5,4.0)*(bc?bc/(bc+1):.5);
  const e3=this.minimal && !abc ? 0 : clamp(Math.log(p3/p2),-.5,4.0)*(abc?abc/(abc+1):.5);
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
