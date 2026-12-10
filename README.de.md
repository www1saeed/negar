<p align="center">
  <img src="docs/banner.svg" alt="Negar · نگار – Pinglish zu Persisch" width="720">
</p>

<p align="center">
  <b>Persisch in lateinischen Buchstaben tippen und sauberes, korrekt geschriebenes Persisch erhalten. Offline.</b>
</p>

<p align="center">
  <a href="README.md">English</a> · <b>Deutsch</b> · <a href="README.fa.md">فارسی</a>
</p>

---

**Negar** (نگار, persisch für *Schreiben, Malen*) wandelt **Pinglish / Finglish** in korrekte
persische Schrift um: von rechts nach links, mit richtigen Halbleerzeichen (نیم‌فاصله / ZWNJ)
und persischen Satzzeichen. Die persische Ausgabe lässt sich direkt bearbeiten, und jede
Korrektur wird **dauerhaft gelernt**.

<p align="center">
  <img src="docs/screenshot.png" alt="Negar Screenshot" width="900">
</p>

## Funktionen

- **Live-Umwandlung** mit beliebigen Schreibweisen: `mirawam`, `mi rawam`, `mi-rawam`, `miravam` → می‌روم
- **Persische Rechtschreibung eingebaut**
  - ZWNJ bei می‌/نمی‌-Verben, Plural ‌ها und Perfekt ‌است: `mah ha` → ماه‌ها, `rafte ast` → رفته‌است
  - ی/ک statt arabisch ي/ك, آ am Wortanfang, persische Ziffern ۰–۹, ، ؛ ؟
  - Possessiv- und Indefinit-Endungen, Ezafe, Objekt-Endungen an Verben (`mibinamet` → می‌بینمت)
- **Bearbeitbare Ausgabe**: Buchstaben oder Wörter direkt im persischen Text ändern. Die
  Änderungen bleiben erhalten, auch wenn du links weitertippst.
- **Alternativen bei mehrdeutigen Buchstaben** (س/ص/ث, ز/ذ/ض/ظ, ت/ط, ه/ح, ق/غ) per Klick oder `Alt+1…9`
- **Lernt deine Korrekturen** dauerhaft, auch abhängig vom vorherigen Wort. Du kannst sie
  suchen, löschen sowie als JSON exportieren und importieren.
- **Englische Wörter lateinisch lassen** mit einem Klick (`Alt+0`), z. B. *WhatsApp*
- **Wort selbst schreiben** auf der persischen Bildschirmtastatur (`Alt+T`), wenn die richtige
  Schreibweise nicht unter den Alternativen ist, z. B. `tarahi` → طراحی. Negar ersetzt das Wort und merkt es sich.
- **Korrekturen für Wortanfänge (optional)**: Eine Korrektur als Wortanfang markieren, dann gilt sie
  auch für längere Wörter, die so beginnen. `tarah` → طراح ergibt dann auch `tarahi` → طراحی,
  `tarahha` / `tarah-ha` → طراح‌ها, `tarahan` → طراحان. Standardmäßig aus, damit kurze Wörter wie `dar` unberührt bleiben.
- **Tastaturmodus** (`Alt+M`): Persisch direkt in einem eigenen Editor mit realistischer
  Bildschirmtastatur schreiben. Auch die Computertastatur schreibt persisch (Layout „Persisch Standard“).
  Der Text bleibt genau so, wie getippt, ohne Umwandlung oder Korrektur. Beim Umschalten wird der
  bereits umgewandelte Text übernommen. Beide Modi behalten ihren eigenen Text.
- **Kopieren mit einem Klick**: sauberer Unicode-Text für WhatsApp, E-Mail, Word …
- **Oberfläche und Anleitung** auf فارسی · English · Deutsch · Français · Español · Italiano
- **Privat und offline**: kein Server, kein Tracking. Alle Daten bleiben in deinem Browserprofil.

## Schnellstart

Voraussetzung: [Node.js](https://nodejs.org) 20.19+ oder 22+.

```bash
git clone https://github.com/www1saeed/negar.git
cd negar
npm install
npm run dev          # http://localhost:5173
```

### Als Desktop-App nutzen

`npm run build` erzeugt **eine einzige Datei**, `dist/index.html`, in die Code, Styles und
Schrift eingebettet sind. Sie öffnet sich per Doppelklick, ein Server ist nicht nötig.

Unter Windows legt dieser Befehl eine Desktop-Verknüpfung **Negar** an, die die App als eigenes
Fenster öffnet:

```powershell
npm run shortcut
```

### Installieren & offline nutzen (ohne Build)

**https://negar.1irani.com** einmal mit Internet öffnen. Danach funktioniert Negar auch offline.

- **Chrome / Edge** (Windows, macOS, Linux): In Negars Werkzeugleiste **App installieren** klicken
  (oder das Installations-Symbol in der Adressleiste). Negar startet dann aus Startmenü, Desktop oder Dock im eigenen Fenster.
- **Android** (Chrome): Menü ⋮ → *App installieren* / *Zum Startbildschirm hinzufügen*.
- **iPhone / iPad** (Safari): Teilen → *Zum Home-Bildschirm*. **Mac** (Safari): Ablage → *Zum Dock hinzufügen*.

Updates kommen automatisch, sobald du Negar mit Internet öffnest. Korrekturen bleiben im jeweiligen
Browser; mit *Korrekturen → Export JSON / Import JSON* sicherst oder überträgst du sie.

## Tastenkürzel

| Kürzel | Aktion |
|---|---|
| `Strg+Enter` / `Alt+C` | Persischen Text kopieren |
| `Alt+1` … `Alt+9` | Alternative für das Wort am Cursor wählen |
| `Alt+0` | Wort in lateinischen Buchstaben lassen |
| `Alt+R` | Wort auf den Auto-Vorschlag zurücksetzen und die Korrektur vergessen |
| `Shift+Leertaste` (persisches Feld) | نیم‌فاصله einfügen |
| `Alt+N` | نیم‌فاصله als `·` anzeigen |
| `Alt+L` | Leeren |
| `Alt+K` | Korrekturen verwalten |
| `Alt+T` | Persische Tastatur: Wort am Cursor selbst schreiben |
| `Alt+M` | Zwischen Pinglish und Tastaturmodus wechseln |
| `F1` / `Alt+H` | Anleitung |

`` `Text in Backticks` `` wird unverändert übernommen. Ein Link wie `#lang=fa&text=salam`
belegt Sprache und Text vor. Der Teil nach `#` wird nie an einen Server gesendet.

## Aufbau

- `src/engine/`: Pinglish-Engine in reinem TypeScript, ohne DOM, vollständig getestet
  (Tokenisierung, Normalisierung, Lexikon, Morphologie, Regel-Fallback, Rechtschreibung,
  Synchronisation der Ausgabe)
- `src/storage/`: Speicherung über eine kleine Key-Value-Schnittstelle (standardmäßig localStorage)
- `src/ui/`: React-Oberfläche, Übersetzungen, Anleitung, Korrektur-Verwaltung
- `src/ui/keyboard/`: wiederverwendbare persische Bildschirmtastatur (Layout und Belegung der
  echten Tasten, Darstellungskomponente, Hooks für das Einfügen an der Schreibmarke, anpassbares CSS)

Details stehen im [englischen README](README.md#how-it-works).

## Entwicklung

```bash
npm test             # Unit-Tests (Vitest)
npm run typecheck
npm run build        # Einzeldatei-Build in dist/
```

- **Lexikon erweitern:** Zeilen wie `ketab, ketaab = کتاب | alternative` in
  [`src/engine/lexiconData.ts`](src/engine/lexiconData.ts) ergänzen.
- **Neue Sprache:** Eintrag in `LANGS` und ein Wörterbuch in [`src/ui/i18n.ts`](src/ui/i18n.ts)
  hinzufügen. TypeScript prüft, ob alle Texte übersetzt sind.

## Grenzen

Pinglish ist mehrdeutig. Ob ein kurzes *a* mit ا geschrieben wird oder welches s (س/ص/ث)
gemeint ist, lässt sich aus der lateinischen Schreibweise oft nicht ablesen. Unbekannte Wörter
laufen über Buchstabenregeln und brauchen eventuell eine Korrektur, die Negar sich dann merkt.
Fehlt ein Wort unter den Alternativen, tippst du die genaue Schreibweise auf der persischen
Tastatur (`Alt+T`) ein.

## Entwickler

Entwickelt von **[Saeed Hatami](https://1saeed.com)**. Issues und Pull Requests sind willkommen.

## Lizenz

[MIT](LICENSE). Die eingebettete Schrift und die Buchstaben im Logo basieren auf
[Vazirmatn](https://github.com/rastikerdar/vazirmatn) (SIL Open Font License 1.1).
