// Instrument only the isolated benchmark module graph. Pin each insertion
// point so a changed decoder fails the trace instead of silently omitting data.
import { strict as assert } from 'node:assert';

export const tracePlugin = {
  name: 'external-ranking-trace',
  enforce: 'pre',
  transform(source, id) {
    if (!/\/src\/engine\/(engine|contextRank)\.ts$/.test(id)) return;
    let code = source.replaceAll('\r\n', '\n');
    function replace(marker, value) {
      assert.equal(code.split(marker).length, 2, 'Update trace probe: ' + marker);
      code = code.replace(marker, () => value);
    }
    if (id.endsWith('/engine.ts')) {
      const pairs = 'applyPairs(segments, pairAlts);';
      replace(pairs, `probe.before(segments); ${pairs} probe.after(segments);`);
    } else {
      const freeze = 'if(frozen)return';
      replace(freeze, `if(frozen) probe.freeze(s, reliableVerb ? 'verb' :
        s.source==='learned' || s.source==='stem' ? s.source : !k ? 'missing key' :
        s.src.includes(' ') || s.src.includes('-') ? 'group' :
        entry && (entry.alts.length===0 || entry.fa!==base) ? 'lexicon' : 'lexicon context');
        ${freeze}`);
      const shortlist = 'return [...map.values()].sort((a,b)=>a.cost-b.cost).slice(0,cfg.width);';
      replace(shortlist, `const ranked=[...map.values()].sort((a,b)=>a.cost-b.cost);
        probe.pruning(s, hits, ranked.slice(cfg.width));
        return ranked.slice(0,cfg.width);`);
      const fixed = "if (lists.every(list => list.length === 1 && list[0].kind === 'fixed')) return;";
      replace(fixed, `if (lists.every(list => list.length === 1 && list[0].kind === 'fixed')) {
        probe.fixed(ids, lists); return;
      }`);
      // Capture the first failed condition from the actual short-circuit path.
      const start = code.indexOf('const allowed = lists.map');
      const end = code.indexOf('for(let i=0;i<lists.length;i++){', start);
      assert(start > 0 && end > start);
      const gates = code.slice(start, end);
      const observed = gates.replace(/if \((.*)\) return false;/g, (_, condition) =>
        `if (${condition}) return probe.reject(ids[i], j, ${JSON.stringify(condition)});`)
        .replace(/return (extra <= 0 && !standalone[^;]+|lm\.counts\(left, token, right\)[^;]+);/g,
          (_, condition) => `return (${condition}) || probe.reject(ids[i], j, ${JSON.stringify('failed: ' + condition.trim())});`);
      replace(gates, observed + 'probe.options(ids, lists, anchor, support, allowed, lm.minimal);\n   ');
      const cursor = 'let a=s.a,b=s.b,cost=s.score+cand.cost;';
      replace(cursor, cursor + ' const startCost=cost;');
      const extra = 'const extra = j === anchor[i]';
      replace(extra, 'const afterPair=cost; ' + extra);
      const words = 'const words = tokens[i][j];';
      replace(words, 'const beforeLM=cost; ' + words);
      const update = 'if(!old||cost<old.score)next.set(key,{score:cost,a,b,last:j,prev:s});';
      replace(update, `if(!old||cost<old.score) {
        const path={score:cost,a,b,last:j,prev:s};
        probe.score(path, ids[i], j, i ? lists[i-1][s.last].fa : null,
          startCost-afterPair, beforeLM-afterPair, beforeLM-cost);
        next.set(key,path);
      }`);
      const finish = 'const base = lm.evidence(s.a,s.b,lm.end,lmConfig);';
      replace(finish, finish + ' const prefix=s.score;');
      const eos = 's.score -= mix ? mix(s.a,s.b,lm.end,base) : base;';
      replace(eos, eos + ' probe.end(s, prefix-s.score);');
      const winner = 'const s=segments[ids[i]],winner=lists[i][state.last].fa;';
      replace(winner, winner + ' probe.winner(ids[i],state);');
    }
    return "import { probe } from '../../bench/external-trace';\n" + code;
  },
};
