# @1irani/negar

[English](README.md) · **Deutsch** · [فارسی](README.fa.md)

Normalisierung persischer Texte aus [Negar](https://github.com/www1saeed/negar) als kleine
Bibliothek: reine Funktionen, keine Abhängigkeiten, kein Netzwerk. Negar selbst und
[AVA Negar](https://github.com/www1saeed/ava-negar) nutzen sie, AVA Negar zum Bereinigen der
Spracherkennung.

```sh
npm install @1irani/negar
```

```ts
import { fixPunctuation, fixSpacing, insertHalfSpaces, normalizePersian } from '@1irani/negar';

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

## Wortvorschläge: `@1irani/negar/suggest`

Für Text, der schon persisch ist, etwa die Ausgabe einer Spracherkennung: für jedes Wort die
wahrscheinlichste Schreibung, die Alternativen, wie sicher die Wahl ist und warum. Ein eigener
Einstieg, weil er eine Wortliste mitbringt (rund 27.000 Wörter mit Häufigkeitsrang, ~430 KB als
Quelltext), die die Normalisierung nicht braucht; die Liste wird erst beim ersten Aufruf geladen.

```ts
import { applySuggestions, suggest } from '@1irani/negar/suggest';

const words = suggest('این موزوع دیگه خیلی مهم است');
// [{ text: 'این', best: 'این', confidence: 0.99, … },
//  { text: 'موزوع', best: 'موضوع', candidates: ['موزوع'], reasons: ['unknown', 'homophone'], … },
//  { text: 'دیگه', best: 'دیگه', candidates: ['دیگر'], reasons: ['colloquial'], … }, …]
applySuggestions('این موزوع', suggest('این موزوع')); // → 'این موضوع'
```

Worauf es achtet:

- **Gleich klingende Wörter.** Spracherkenner verwechseln Buchstaben mit gleichem Laut: ت/ط,
  س/ص/ث, ز/ذ/ض/ظ, ه/ح, ق/غ und ا/ع/ء. Ein Wort, das nicht im Wörterbuch steht, wird zum gleich
  klingenden Wörterbuchwort (موزوع → موضوع), auch mit Endungen (موزوعات → موضوعات). Ein bekanntes
  Wort bleibt, seine gleich klingenden Alternativen werden aber angeboten, gereiht nach Häufigkeit
  und nach häufigen Wortpaaren mit den Nachbarwörtern.
- **Unbekannte Wörter** bekommen häufige Wörter mit einem Buchstaben Unterschied als Kandidaten
  und bleiben stehen, denn es können Namen sein.
- **Zusammen- oder getrennt geschriebene Wörter:** هیچوقت → هیچ وقت / هیچ‌وقت, کتاب ها → کتاب‌ها.
  Ein Vorschlag zum Zusammenschreiben umfasst beide Wörter.
- **Umgangssprache** (دیگه, نیومدی, حقیقتیه, تهرون) bekommt die Schriftform (دیگر, نیامدی,
  حقیقتی است, تهران). Das ist kein Fehler, daher standardmäßig nur ein Kandidat.
- **Beugungsformen** werden erkannt und nicht für Fehler gehalten: کتاب‌هایمان, نرفته‌اند,
  بزرگ‌ترین, دانشجویان.

| Feld         | Bedeutung                                                                        |
| ------------ | -------------------------------------------------------------------------------- |
| `start`, `end` | Position im Text (end exklusiv)                                                |
| `text`       | das Wort, wie es dasteht                                                         |
| `best`       | die wahrscheinlichste Schreibung (kann von `text` abweichen)                     |
| `candidates` | andere Schreibungen, die wahrscheinlichste zuerst; `text` ist dabei, wenn `best` abweicht |
| `confidence` | 0–1                                                                              |
| `reasons`    | `unknown`, `homophone`, `split`, `merge`, `colloquial`, `learned`                |
| `uncertain`  | Sicherheit unter 0,75 und etwas zur Auswahl: lohnt eine Markierung               |

Optionen: `colloquial: 'off' | 'offer' | 'replace'` (Standard `offer`), `maxCandidates`
(Standard 6) und `learned(word, prev, next)`, eine Abfrage früherer Korrekturen mit den
Nachbarwörtern als Kontext wie bei Negar; die App speichert sie selbst. Außerdem exportiert:
`applySuggestions(text, words, keep?)`, `isKnownWord(word)` und `soundKey(word)`.

`npm run bench:suggest` im Repository misst, wie gut falsch gehörte Wörter gefunden und
korrigiert werden.

## Lizenz

MIT. Die Wortliste stammt aus [hazm](https://github.com/roshan-research/hazm) (MIT),
Worthäufigkeiten und Wortpaare aus den persischen Sätzen von
[Mozilla Common Voice](https://github.com/common-voice/common-voice) (CC0 1.0).
