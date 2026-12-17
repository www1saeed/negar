/**
 * @1irani/negar-core – Persian text normalization from Negar (https://github.com/www1saeed/negar).
 * Pure functions, no dependencies, no network.
 */
export {
  cleanZwnj,
  mapPunctuation,
  NON_JOINING,
  normalizeChars,
  normalizePersian,
  PUNCT_MAP,
  toPersianDigits,
  ZWNJ,
} from './orthography.js';
export { fixPunctuation, fixSpacing, insertHalfSpaces } from './virastar.js';
