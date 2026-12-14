/**
 * Loading and validation of the benchmark dataset (`bench/data`).
 *
 * Layout:
 *   bench/data/manifest.json   dataset version, license, allowed sources
 *   bench/data/<category>.jsonl one item per line; the file name is the item's category
 *
 * Item fields (JSON, one object per line):
 *   id          unique, lower-case, e.g. "verb-012"
 *   difficulty  1 = single word, 2 = phrase, 3 = sentence, 4 = longer or chat-style text
 *   input       Finglish text as a person would type it
 *   reference   correct Persian text (ZWNJ written as ‌)
 *   accept      optional further correct spellings (e.g. خانهٔ / خانه‌ی)
 *   source      optional; defaults to the manifest's defaultSource
 *   since       optional dataset version that added the item; defaults to "1.0.0"
 *   notes       optional free text (why the item is there, what it tests)
 */
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { ZWNJ } from './metrics';

export interface BenchItem {
  id: string;
  category: string;
  difficulty: 1 | 2 | 3 | 4;
  input: string;
  reference: string;
  accept: string[];
  source: string;
  /** Dataset version that added the item, so original and new items can be reported apart. */
  since: string;
  notes?: string;
}

export interface Manifest {
  name: string;
  version: string;
  license: string;
  defaultSource: string;
  /** Allowed values of `source`, with a description of each (provenance and license). */
  sources: Record<string, string>;
  /** Short description of each category file. */
  categories: Record<string, string>;
}

export interface Dataset {
  manifest: Manifest;
  items: BenchItem[];
}

const ALLOWED_KEYS = new Set(['id', 'difficulty', 'input', 'reference', 'accept', 'source', 'since', 'notes']);

/** Version of the first dataset; items without `since` belong to it. */
export const FIRST_VERSION = '1.0.0';

const semver = (v: string) => v.split('.').map(Number);
/** a ≤ b for MAJOR.MINOR.PATCH strings. */
function versionAtMost(a: string, b: string): boolean {
  const [x, y] = [semver(a), semver(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i];
  return true;
}

/** Problems in a Persian reference text; an empty list means it is well-formed. */
export function referenceProblems(text: string): string[] {
  const p: string[] = [];
  if (text !== text.normalize('NFC')) p.push('not NFC');
  if (text !== text.trim()) p.push('leading or trailing whitespace');
  if (/\s{2,}/.test(text) || /[\t\n\r]/.test(text)) p.push('double space or control whitespace');
  if (/[يىك]/.test(text)) p.push('Arabic ي/ى/ك instead of Persian ی/ک');
  if (/[٠-٩]/.test(text)) p.push('Arabic-Indic digits instead of Persian ۰-۹');
  if (new RegExp(`${ZWNJ}{2}|(^|\\s)${ZWNJ}|${ZWNJ}(\\s|$)`).test(text)) p.push('ZWNJ doubled or next to a space');
  if (!/[؀-ۿ]/.test(text)) p.push('no Persian letters');
  return p;
}

/** Parses one category file; throws with file and line on any problem. */
export function parseItems(category: string, text: string, manifest: Manifest, file = category): BenchItem[] {
  const items: BenchItem[] = [];
  text.split(/\r?\n/).forEach((line, idx) => {
    if (!line.trim()) return;
    const where = `${file}:${idx + 1}`;
    let raw: Record<string, unknown>;
    try {
      raw = JSON.parse(line) as Record<string, unknown>;
    } catch (e) {
      throw new Error(`${where}: invalid JSON (${(e as Error).message})`);
    }
    for (const k of Object.keys(raw)) if (!ALLOWED_KEYS.has(k)) throw new Error(`${where}: unknown field "${k}"`);
    const { id, difficulty, input, reference } = raw;
    if (typeof id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) throw new Error(`${where}: bad id`);
    if (difficulty !== 1 && difficulty !== 2 && difficulty !== 3 && difficulty !== 4)
      throw new Error(`${where}: difficulty must be 1–4`);
    if (typeof input !== 'string' || !input.trim()) throw new Error(`${where}: empty input`);
    if (typeof reference !== 'string') throw new Error(`${where}: missing reference`);
    const accept = raw.accept === undefined ? [] : raw.accept;
    if (!Array.isArray(accept) || accept.some((a) => typeof a !== 'string')) throw new Error(`${where}: accept must be a string list`);
    const source = raw.source === undefined ? manifest.defaultSource : raw.source;
    if (typeof source !== 'string' || !(source in manifest.sources)) throw new Error(`${where}: unknown source "${String(source)}"`);
    const since = raw.since === undefined ? FIRST_VERSION : raw.since;
    // Canonical MAJOR.MINOR.PATCH between the first dataset and the manifest version, so that
    // grouping by the raw string cannot split a cohort (1.00.0, 0.9.0).
    if (
      typeof since !== 'string' ||
      !/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(since) ||
      !versionAtMost(FIRST_VERSION, since) ||
      !versionAtMost(since, manifest.version)
    )
      throw new Error(`${where}: since must be a dataset version from ${FIRST_VERSION} to ${manifest.version}`);
    for (const r of [reference, ...(accept as string[])]) {
      const p = referenceProblems(r);
      if (p.length) throw new Error(`${where}: reference "${r}": ${p.join(', ')}`);
    }
    items.push({
      id,
      category,
      difficulty,
      input,
      reference,
      accept: accept as string[],
      source,
      since,
      ...(typeof raw.notes === 'string' ? { notes: raw.notes } : {}),
    });
  });
  return items;
}

/** Loads all category files of a dataset directory, sorted by category and file order. */
export function loadDataset(dir: string): Dataset {
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as Manifest;
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.jsonl'))
    .sort();
  const items: BenchItem[] = [];
  const seen = new Set<string>();
  for (const f of files) {
    const category = basename(f, '.jsonl');
    if (!(category in manifest.categories)) throw new Error(`${f}: category "${category}" is not described in manifest.json`);
    for (const item of parseItems(category, readFileSync(join(dir, f), 'utf8'), manifest, f)) {
      if (seen.has(item.id)) throw new Error(`${f}: duplicate id "${item.id}"`);
      seen.add(item.id);
      items.push(item);
    }
  }
  return { manifest, items };
}
