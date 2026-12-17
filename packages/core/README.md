# @1irani/negar-core

**English** · [Deutsch](README.de.md) · [فارسی](README.fa.md)

Persian (Farsi) text normalization from [Negar](https://github.com/www1saeed/negar), as a small
library: pure functions, no dependencies, no network. Used by Negar itself and by
[AVA Negar](https://github.com/www1saeed/ava-negar) to clean up speech recognition output.

```sh
npm install @1irani/negar-core
```

```ts
import { fixPunctuation, fixSpacing, insertHalfSpaces, normalizePersian } from '@1irani/negar-core';

const raw = 'اين گوشي ها خيلي بزرگ تر از قبلي ها هستند , نه ?';
fixPunctuation(insertHalfSpaces(fixSpacing(normalizePersian(raw))));
// → 'این گوشی‌ها خیلی بزرگ‌تر از قبلی‌ها هستند، نه؟'
```

## API

| Export                      | What it does                                                                     |
| --------------------------- | -------------------------------------------------------------------------------- |
| `normalizeChars(text)`      | Arabic ي ى ك ة and Arabic-Indic digits → Persian; keeps the string length        |
| `cleanZwnj(text)`           | collapses repeated ZWNJ, removes it at word edges and after non-joining letters  |
| `normalizePersian(text)`    | `normalizeChars` + `cleanZwnj`                                                   |
| `toPersianDigits(text)`     | 0–9 → ۰–۹, decimal `٫` and thousands separator `٬`                               |
| `insertHalfSpaces(text)`    | می/نمی‌, ‌ها/‌های…, ‌تر/‌ترین, ‌ام/‌ای after silent ه                            |
| `fixPunctuation(text)`      | `, ; ? %` → `، ؛ ؟ ٪` after Persian text; spacing around punctuation             |
| `fixSpacing(text)`          | collapses spaces, trims lines, at most one empty line in a row                   |
| `mapPunctuation(char)`      | one Latin punctuation mark → its Persian form                                    |
| `ZWNJ`, `NON_JOINING`, `PUNCT_MAP` | constants                                                                 |

All functions are idempotent: applying them twice gives the same result as once. ESM only,
Node 18+ and all current browsers.

## License

MIT
