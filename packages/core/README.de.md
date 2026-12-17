# @1irani/negar-core

[English](README.md) · **Deutsch** · [فارسی](README.fa.md)

Normalisierung persischer Texte aus [Negar](https://github.com/www1saeed/negar) als kleine
Bibliothek: reine Funktionen, keine Abhängigkeiten, kein Netzwerk. Negar selbst und
[AVA Negar](https://github.com/www1saeed/ava-negar) nutzen sie, AVA Negar zum Bereinigen der
Spracherkennung.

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

| Export                   | Wirkung                                                                            |
| ------------------------ | ---------------------------------------------------------------------------------- |
| `normalizeChars(text)`   | arabische ي ى ك ة und arabisch-indische Ziffern → persisch; Länge bleibt gleich    |
| `cleanZwnj(text)`        | doppelte Halbleerzeichen zusammenfassen, an Wortgrenzen und nach nicht verbindenden Buchstaben entfernen |
| `normalizePersian(text)` | `normalizeChars` + `cleanZwnj`                                                     |
| `toPersianDigits(text)`  | 0–9 → ۰–۹, Dezimal- `٫` und Tausendertrennzeichen `٬`                              |
| `insertHalfSpaces(text)` | می/نمی‌, ‌ها/‌های…, ‌تر/‌ترین, ‌ام/‌ای nach stummem ه                              |
| `fixPunctuation(text)`   | `, ; ? %` → `، ؛ ؟ ٪` nach persischem Text; Abstände um Satzzeichen                |
| `fixSpacing(text)`       | Leerzeichen zusammenfassen, Zeilen trimmen, höchstens eine Leerzeile               |
| `mapPunctuation(char)`   | ein lateinisches Satzzeichen → persische Form                                      |

Alle Funktionen sind idempotent. Nur ESM, Node 18+ und alle aktuellen Browser.

## Lizenz

MIT
