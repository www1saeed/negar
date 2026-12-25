import { expect, it } from 'vitest';
import { memoryKV } from './kv';
import { loadDraftChoices, saveDraftChoices } from './settingsStore';

const KEY = 'pinglish.draft-choices.v1';

it('restores choices only for the same draft', () => {
  const kv = memoryKV();
  saveDraftChoices(kv, 'in ketab', [[3, 'ketab', 'کتابی']]);
  expect(loadDraftChoices(kv, 'in ketab')).toEqual([[3, 'ketab', 'کتابی']]);
  expect(loadDraftChoices(kv, 'un ketab')).toEqual([]);
  saveDraftChoices(kv, 'in ketab', []);
  expect(kv.getItem(KEY)).toBeNull();
});

it.each(['{', 'null', '{"text":"a","choices":3}', '{"text":"a","choices":[null,["0","a","b"],[0,"a"]]}'])('ignores damaged choices: %s', (raw) => {
  expect(loadDraftChoices(memoryKV({ [KEY]: raw }), 'a')).toEqual([]);
});
