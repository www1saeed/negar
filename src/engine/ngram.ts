/** Offline counted surface n-grams; separate language data attribution in model provenance. */
import { Dictionary, type DictMatch } from './dictionary';
// Keep this path explicit. A sibling ngramData.ts must never shadow the release fallback.
import { META, WORDS, UNIGRAM, BIGRAM, TRIGRAM } from './ngramData/index';
export interface LMWeights { bigram:number; trigram:number; unigram:number; switchCost:number }
export const DEFAULT_LM:LMWeights={bigram:.8,trigram:.6,unigram:.07,switchCost:.55};
type Table={keys:Float64Array,counts:Uint32Array};
function unpack(encoded:string,size:number):Table{
 const bytes=atob(encoded),keys=new Float64Array(size),counts=new Uint32Array(size);
 let at=0,id=0;
 const read=()=>{let value=0,m=1,b=0;do{b=bytes.charCodeAt(at++);value+=(b&127)*m;m*=128;}while(b>=128);return value;};
 for(let i=0;i<size;i++){id+=read();keys[i]=id;counts[i]=read();}
 if(at!==bytes.length)throw Error('Invalid offline n-gram data');
 return {keys,counts};
}
function get(t:Table,k:number):number{
 let lo=0,hi=t.keys.length;
 while(lo<hi){const m=(lo+hi)>>>1;if(t.keys[m]<k)lo=m+1;else hi=m;}
 return t.keys[lo]===k?t.counts[lo]:0;
}
function normalize(s:string):string{
 return s.normalize('NFC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[ۀة]/g,'ه').replace(/[\u200c\u200dـ\p{M}]/gu,'');
}
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
export class OfflineLM {
 private readonly ids=new Map(WORDS.split('\n').map((w,i)=>[w,i]));
 private readonly uni=unpack(UNIGRAM,META.unigrams);
 private readonly bi=unpack(BIGRAM,META.bigrams);
 private readonly tri=unpack(TRIGRAM,META.trigrams);
 readonly V=META.vocabulary;
 readonly start=1;readonly end=2;
 private readonly denom=META.token_events+.25*this.V;
 private vocabDict:Dictionary|undefined;
 /** Candidate retrieval over attested corpus words, ranked by actual unigram counts. */
 lookup(key:string):DictMatch[]{
  if(!this.vocabDict){
   const ranked=[...this.ids.entries()].filter(([,i])=>i>2&&get(this.uni,i)>=2).sort((a,b)=>get(this.uni,b[1])-get(this.uni,a[1])).map(([w])=>w);
   this.vocabDict=new Dictionary(ranked);
  }
  return this.vocabDict.lookup(key,4,true);
 }
 /** Surface token sequence, same normalization as training script. */
 tokens(s:string):number[]{
  const words=normalize(s).match(/[\u0621-\u063a\u0641-\u064a\u066e-\u06d3]+/g)??[];
  const result:number[]=[];
  for(let i=0;i<words.length;i++){
   let word=words[i];if((word==='می'||word==='نمی')&&i+1<words.length)word+=words[++i];
   result.push(this.ids.get(word)??0);
  }
  return result.length?result:[0];
 }
 /** Smoothed conditional ratios. Backoff and clipping keep sparse counts bounded. */
 evidence(a:number,b:number,c:number,w:LMWeights):number{
  if(!c)return 0;
  const uc=get(this.uni,c),p1=(uc+.25)/this.denom;
  const ub=b?get(this.uni,b):0,bc=b?get(this.bi,b*this.V+c):0;
  const p2=b?(bc+20*p1)/(ub+20):p1;
  const ab=a&&b?get(this.bi,a*this.V+b):0,abc=ab?get(this.tri,(a*this.V+b)*this.V+c):0;
  const p3=ab?(abc+8*p2)/(ab+8):p2;
  const e2=clamp(Math.log(p2/p1),-.5,4.0)*(bc?bc/(bc+1):.5);
  const e3=clamp(Math.log(p3/p2),-.5,4.0)*(abc?abc/(abc+1):.5);
  return w.bigram*e2+w.trigram*e3+(c===this.end?0:w.unigram*Math.log1p(uc));
 }
 /** Returns exact raw counts for debugging/validation. */
 counts(a:number,b:number,c:number){return {u:get(this.uni,c),b:get(this.bi,b*this.V+c),t:get(this.tri,(a*this.V+b)*this.V+c)};}
}
let instance:OfflineLM|undefined;
export const hasOfflineLM = META.vocabulary > 0;
export function getOfflineLM(): OfflineLM | undefined {
  if (!hasOfflineLM) return undefined;
  return instance ??= new OfflineLM();
}
