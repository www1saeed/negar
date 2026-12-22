import { minimalNotice } from '../tools/minimal-model.ts';

// Firefox reviewers need the same files to rebuild the packaged extension.
export function extensionNotices(minimal) {
  return [
    'LICENSE',
    'licenses/hazm.txt',
    'licenses/common-voice.txt',
    'licenses/leipzig-corpora.txt',
    'licenses/colloquial.txt',
    ...(minimal ? [minimalNotice] : []),
  ];
}
