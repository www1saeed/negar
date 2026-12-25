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
und persischen Satzzeichen. Die persische Ausgabe lässt sich direkt bearbeiten, und Negar merkt sich
bestätigte Korrekturen, solange der lokale Browserspeicher verfügbar bleibt.

<p align="center">
  <img src="docs/screenshot.png" alt="Negar Screenshot" width="900">
</p>

## Negar 1.4.0

Gespeicherte Korrekturen lassen sich jetzt hinzufügen, bearbeiten und rückgängig machen. Du legst fest, wo jede Korrektur gilt. Die Browser-Erweiterung gibt es auf Persisch, Englisch und Deutsch. Mehr dazu im [Changelog](CHANGELOG.md) und im [Release-Bericht](bench/release-1.4.0.md).

Die Umwandlung liefert auf beiden Testsets dieselben Ergebnisse wie 1.3.1. Die normalisierte Satzgenauigkeit auf 500 Sätzen lag in der verblindeten Messung bei 64,0 % und nach der Optimierung auf denselben Sätzen bei 94,2 %. Im separaten öffentlichen Regressionsbenchmark stimmen 650 von 672 Fällen exakt überein. Details stehen in der [Auswertung zu Negar 1.3.1](bench/release-1.3.1.md).

Tippe `in chie dige?` in [Negar](https://negar.1irani.com/) und lies **این چیه دیگه؟**.
Sobald die App offline bereit ist, kannst du die Verbindung trennen und die Seite neu laden.
Korrigiere einen Namen, schließe die persische Tastatur und tippe im ursprünglichen Feld weiter.

Negar kombiniert das Wissen aus 200 eigens verfassten Dialogzeilen
mit dem komprimierten V5 Minimal. Beide Modelle arbeiten lokal. Auf 868 zurückgehaltenen
Sätzen sank die Wortfehlerrate gegenüber dem Dialogmodell allein von 19,32 % auf 17,90 %.
Der größte Anteil der Verbesserung entfiel auf synthetische Umschriften.
[Benchmark mit 672 Testfällen](bench/results/v1.4.0.md) · [Studie und Grenzen](docs/RESEARCH.md) · [Leistung](docs/PERFORMANCE.md) · [Datenschutz](docs/PRIVACY.md)

Die Downloads verweisen auf veröffentlichte Versionen. Für einen kleineren eigenen Build
setze `NEGAR_MINIMAL_MODEL=0` vor dem Build der App und der Erweiterung.

## Funktionen

- **Live-Umwandlung** mit beliebigen Schreibweisen: `mirawam`, `mi rawam`, `mi-rawam`, `miravam` → می‌روم
- **Persische Rechtschreibung eingebaut**
  - ZWNJ bei می‌/نمی‌-Verben, Plural ‌ها und Perfekt ‌است: `mah ha` → ماه‌ها, `rafte ast` → رفته‌است
  - ی/ک statt arabisch ي/ك, آ am Wortanfang, persische Ziffern ۰–۹, ، ؛ ؟
  - Possessiv- und Indefinit-Endungen, Ezafe, Objekt-Endungen an Verben (`mibinamet` → می‌بینمت)
- **Bearbeitbare Ausgabe**: Buchstaben oder Wörter direkt im persischen Text ändern. Die
  Änderungen bleiben erhalten, auch wenn du links weitertippst.
- **Eingebautes Wörterbuch mit 27.123 persischen Wörtern**: Wörter werden über ihre Konsonanten gefunden, `nazar` → نظر, `taraf` → طرف, `fatemeh` → فاطمه klappen ohne Korrektur
- **Schreibweise im Kontext** berücksichtigt Ezafe und nach dem Laden der Leipziger Daten 113.873 unterschiedliche Wortpaare. Beispiele sind `daste rast` → دست راست, `daneshgahe tehran` → دانشگاه تهران, `nane barbari` → نان بربری
- **Alternativen bei mehrdeutigen Buchstaben** (س/ص/ث, ز/ذ/ض/ظ, ت/ط, ه/ح, ق/غ) per Klick oder `Alt+1…9`, nach Wahrscheinlichkeit sortiert, Wörterbuch-Wörter mit denselben Konsonanten zuerst
- **Lernt deine Korrekturen** lokal und berücksichtigt das vorherige und folgende Wort. Du kannst sie
  suchen, löschen sowie als JSON exportieren und importieren.
- **Englische Wörter lateinisch lassen** mit einem Klick (`Alt+0`), z. B. *WhatsApp*
- **Wort selbst schreiben** auf der persischen Bildschirmtastatur (`Alt+T`), wenn die richtige
  Schreibweise nicht unter den Alternativen ist, z. B. `tarahi` → طراحی. Negar ersetzt das Wort und merkt es sich.
- **Festlegen, wo eine Korrektur gilt**: nur hier, immer oder als Wortteil am Anfang, in der Mitte
  oder am Ende längerer Wörter. `tarah` → طراح ergibt dann auch `tarahi` → طراحی und
  `tarahha` / `tarah-ha` → طراح‌ها. Bekannte Wörter behalten ihre Schreibweise, weitere schließt du in der Vorschau aus.
- **Gelerntes rückgängig machen**: Negar zeigt an, was es gelernt oder vergessen hat, mit einem Knopf zum Rückgängigmachen.
  Korrekturen lassen sich in der Liste anlegen und bearbeiten, Wörter mit einem Knopf trennen oder verbinden.
- **Tastaturmodus** (`Alt+M`): Persisch direkt in einem eigenen Editor mit realistischer
  Bildschirmtastatur schreiben. Auch die Computertastatur schreibt persisch (Layout „Persisch Standard“).
  Der Text bleibt genau so, wie getippt, ohne Umwandlung oder Korrektur. Beim Umschalten wird der
  bereits umgewandelte Text übernommen. Beide Modi behalten ihren eigenen Text.
- **Kopieren mit einem Klick**: sauberer Unicode-Text für WhatsApp, E-Mail, Word …
- **Alle Einstellungen an einem Ort** (⚙ oder `Alt+S`): persische Ziffern, Perfekt-Endung رفته‌است / رفته است, sichtbares نیم‌فاصله, Sprache, helles oder dunkles Farbschema, Schriftgröße
- **Oberfläche und Anleitung** auf فارسی · English · Deutsch · Français · Español · Italiano
- **Privat und offline**: Die Umwandlung läuft auf deinem Gerät, dein Text wird nie verschickt. Alle Daten bleiben in deinem Browserprofil.

## Schnellstart

Für lokale Builds verwenden wir wie in CI [Node.js](https://nodejs.org) 24.

```bash
git clone https://github.com/www1saeed/negar.git
cd negar
npm ci
npm run dev          # http://localhost:5173
```

### Als Desktop-App nutzen

**Download:** `negar.html` aus dem [neuesten Release](https://github.com/www1saeed/negar/releases/latest) laden und per Doppelklick öffnen – ohne Build.

`npm run build` erzeugt **eine einzige Datei**, `dist/index.html`, in die Code, Styles und
Schrift eingebettet sind (dazu die Website in `dist-web/`, siehe unten). Sie öffnet sich per
Doppelklick – ohne Server, ohne Internet, ohne Service Worker. `npm run build:desktop` baut nur
diese Datei.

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

Sind alle Dateien gespeichert, zeigt die Werkzeugleiste **Offline bereit**. Neue Versionen werden im
Hintergrund geladen; **Aktualisieren** übernimmt sie sofort, sonst beim nächsten Öffnen. Korrekturen
bleiben im jeweiligen Browser; mit *Einstellungen → Korrekturen → Export JSON / Import JSON* sicherst oder überträgst du sie.

### Negar auf anderen Websites nutzen

In Chrome, Edge und Firefox wandelst du per Rechtsklick den markierten Text oder das ganze
Eingabefeld um. Im selben Menü öffnest du die persische Tastatur. Setze nach der Umwandlung
die Schreibmarke auf ein umgewandeltes Wort, um Vorschläge zu sehen oder eine Korrektur zu
speichern. Die [Anleitung zur Erweiterung](docs/EXTENSION.md#install) erklärt die Installation aus dem Store
und aus einem lokalen Build. Die Erweiterung speichert ihre Korrekturen getrennt von der App.
Mehr dazu unter [Datenschutz und Offline-Nutzung](docs/PRIVACY.md).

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
| `Alt+S` | Einstellungen |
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

Weitere Details stehen im [Benchmark-Leitfaden](docs/BENCHMARK.md), bei den
[Datenquellen und Lizenzen](docs/DATA_SOURCES.md) und im [Release-Leitfaden](docs/RELEASING.md).

```bash
npm test             # Unit-Tests (Vitest), inkl. SEO-Seiten
npm run typecheck
npm run build        # Typprüfung + Desktop-Datei (dist/index.html) + Website (dist-web/)
npm run build:desktop
npm run build:web
npm run preview      # dist-web/ auf http://localhost:4173 (mit Service Worker)
npm run og-image     # public/og-image.png (Social-Media-Vorschau) neu erzeugen
npm run store-images # Store-Screenshots und Werbebilder neu erzeugen
npm run bench        # Qualitäts-Benchmark: Exact Match, CER, WER, ZWNJ … (docs/BENCHMARK.md)
npm run build:extension
npm run bench:performance -- --offline-check
npm run bench:budgets
```

- **Qualität messen:** `npm run bench -- --no-write --compare bench/results/v1.2.1.json` vor und nach einer
  Änderung an der Engine ausführen und das Ergebnis im Pull Request angeben
  ([docs/BENCHMARK.md](docs/BENCHMARK.md), auf Englisch).

- **Lexikon erweitern:** Zeilen wie `ketab, ketaab = کتاب | alternative` in
  [`src/engine/lexiconData.ts`](src/engine/lexiconData.ts) ergänzen.
- **Neue Sprache:** Eintrag in `LANGS` und ein Wörterbuch in [`src/ui/i18n.ts`](src/ui/i18n.ts)
  hinzufügen. TypeScript prüft, ob alle Texte übersetzt sind.

## Bibliothek: `@1irani/negar`

Die Orthografie- und Virastar-Regeln (persische Buchstaben und Ziffern, Halbleerzeichen,
Satzzeichen, Abstände) gibt es auch als npm-Paket ohne Abhängigkeiten:
[`@1irani/negar`](packages/core/README.de.md), genutzt von
[AVA Negar](https://github.com/www1saeed/ava-negar). Die App importiert denselben Quelltext aus
`packages/core/src`. Release: Version in `packages/core/package.json` erhöhen, dann einen Tag
`core-vX.Y.Z` pushen ([`publish-core.yml`](.github/workflows/publish-core.yml), npm Trusted Publishing, ohne Token).

## Website, SEO & Offline-Architektur

Die Website wird beim Build als **statisches, indexierbares HTML** erzeugt – ohne
Framework-Wechsel, über ein kleines Vite-Plugin ([`tools/site-plugin.ts`](tools/site-plugin.ts)):

- `/` – sprachneutrale Startseite (x-default): App im Vollbild + Links zu allen Sprachen
- `/fa/`, `/en/`, `/de/`, `/fr/`, `/es/`, `/it/` – Landingpage je Sprache: Hero, eingebetteter
  Konverter, Beispiele, Funktionen, Offline- und Installationsanleitung, Datenschutz, FAQ;
  auch ohne JavaScript lesbar. Keine automatische Weiterleitung.
- `sitemap.xml`, `robots.txt`, `404.html`, `sw.js`, `manifest.webmanifest`

Jede Seite hat eigenen Titel, Description, Canonical-URL, `hreflang` für alle Sprachen,
Open-Graph-/Twitter-Metadaten und strukturierte Daten (`WebApplication`, `FAQPage`, `WebSite`,
`Person`). Texte: `src/site/content/<sprache>.ts`. Der Service Worker
(`src/pwa/sw.template.js`) lädt alle Dateien versioniert vorab, Updates erfolgen kontrolliert
über **Aktualisieren**. Die Desktop-Datei nutzt nichts davon.

Der Workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) testet, baut beide
Betriebsarten und veröffentlicht `dist-web/`. Details zu Caching, Browser-Unterstützung,
Search Console, optionalem datenschutzfreundlichem Analytics und Testverfahren:
**[docs/WEBSITE.md](docs/WEBSITE.md)** (Englisch).

## Grenzen

Pinglish ist mehrdeutig. Ob ein kurzes *a* mit ا geschrieben wird oder welches s (س/ص/ث)
gemeint ist, lässt sich aus der lateinischen Schreibweise oft nicht ablesen. Unbekannte Wörter
laufen über Buchstabenregeln und brauchen eventuell eine Korrektur, die Negar sich dann merkt.
Fehlt ein Wort unter den Alternativen, tippst du die genaue Schreibweise auf der persischen
Tastatur (`Alt+T`) ein.

Für die Offline-Nutzung ist ein erster Online-Besuch nötig. Korrekturen werden je Browser
(bzw. installierter App oder Desktop-Datei) gespeichert; Safari kann Daten von Websites löschen,
die 7 Tage nicht genutzt wurden – außer Negar liegt auf dem Home-Bildschirm.

## Entwickler

Entwickelt von **[Saeed Hatami](https://1saeed.com)**. Issues und Pull Requests sind willkommen.

## Lizenz

Für V5 Minimal gilt separat [CC BY-SA 4.0](licenses/v5-minimal.txt). Das vollständige V5 ist nicht enthalten.

[MIT](LICENSE). Die eingebettete Schrift und die Buchstaben im Logo basieren auf
[Vazirmatn](https://github.com/rastikerdar/vazirmatn) (SIL Open Font License 1.1).
Wortliste und Verbstämme stammen aus [hazm](https://github.com/roshan-research/hazm) (MIT).
Wortpaare und Worthäufigkeiten sind aus den persischen Sätzen von [Mozilla Common Voice](https://github.com/common-voice/common-voice/tree/main/server/data/fa) gezählt (CC0 1.0).
Zusätzliche, bei Bedarf nachgeladene Wortpaare sind aus dem persischen Nachrichtenkorpus 2024 der [Leipzig Corpora Collection](https://wortschatz.uni-leipzig.de/en/download) gezählt (CC BY 4.0, [Quellenangabe](licenses/leipzig-corpora.txt)).
