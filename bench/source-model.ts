import { Dictionary, type DictMatch } from '../src/engine/dictionary';
import { META, WORDS, UNIGRAM, BIGRAM, TRIGRAM } from './source-data';
import type { ModelStore } from '../src/engine/ngram';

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
class SourceStore implements ModelStore {
 private readonly ids=new Map(WORDS.split('\n').map((w,i)=>[w,i]));
 private readonly uni=unpack(UNIGRAM,META.unigrams);
 private readonly bi=unpack(BIGRAM,META.bigrams);
 private readonly tri=unpack(TRIGRAM,META.trigrams);
 readonly V=META.vocabulary;
 readonly events=META.token_events;

 private vocabDict:Dictionary|undefined;
 /** Candidate retrieval over attested corpus words, ranked by actual unigram counts. */
 lookup(key:string):DictMatch[]{
  if(!this.vocabDict){
   const ranked=[...this.ids.entries()].filter(([,i])=>i>2&&get(this.uni,i)>=2).sort((a,b)=>get(this.uni,b[1])-get(this.uni,a[1])).map(([w])=>w);
   this.vocabDict=new Dictionary(ranked);
  }
  return this.vocabDict.lookup(key,4,true);
 }

 wordId(word:string){return this.ids.get(word) ?? 0;}
 unigram(id:number){return get(this.uni,id);}
 bigram(id:number){return get(this.bi,id);}
 trigram(id:number){return get(this.tri,id);}
}
export const hasOfflineLM = META.vocabulary > 0;
export const openStore = () => new SourceStore();
