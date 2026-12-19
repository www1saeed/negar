import type { SiteContent } from '../types';

export const de: SiteContent = {
  lang: 'de',
  ogLocale: 'de_DE',
  title: 'Finglish in Persisch umwandeln – offline & kostenlos | Negar',
  description:
    'Persisch mit lateinischen Buchstaben tippen und sofort korrekte persische Schrift erhalten – mit Wörterbuch aus 27.000 Wörtern. Kostenlos, offline und lernfähig.',
  skipToTool: 'Zum Konverter springen',
  nav: { label: 'Seitenbereiche', tool: 'Konverter', features: 'Funktionen', offline: 'Offline', privacy: 'Datenschutz', more: 'Mehr', faq: 'FAQ' },
  languages: 'Sprachen',
  hero: {
    h1: 'Negar – Finglish-zu-Persisch-Konverter',
    alt: 'نگار – تبدیل فینگلیش به فارسی',
    lead:
      'Schreib Persisch so, wie du es im Chat tippst – mit lateinischen Buchstaben, auch Finglish oder Pinglish genannt. Negar wandelt den Text schon beim Tippen in korrekt geschriebene persische Schrift (Farsi) um, mit Halbleerzeichen und persischer Zeichensetzung.',
    benefits: ['Kostenlos', 'Wörterbuch mit 27.000 Wörtern', 'Ohne Registrierung', 'Ohne externe API', 'Funktioniert offline', 'Lernt deine Korrekturen', 'Datenschutzfreundlich'],
    cta: 'Jetzt schreiben',
    ctaOffline: 'Offline nutzen',
  },
  tool: {
    heading: 'Finglish-zu-Persisch-Konverter',
    loading: 'Konverter wird geladen …',
    noscript:
      'Der Live-Konverter benötigt JavaScript. Bitte aktiviere JavaScript – alles läuft lokal auf deinem Gerät, es wird nichts an einen Server gesendet.',
  },
  examples: {
    h2: 'Beispiele: Finglish in Persisch umwandeln',
    intro: 'Einige Sätze so, wie Negar sie umwandelt – erzeugt mit derselben Engine, die oben im Konverter läuft:',
    colIn: 'Finglish / Pinglish',
    colOut: 'Persisch (Farsi)',
  },
  features: {
    h2: 'Was Negar für dich erledigt',
    intro:
      'Negar ist mehr als eine Buchstabe-für-Buchstabe-Transliteration. Es kennt häufige Wörter, Verbformen und persische Rechtschreibregeln – und passt sich deiner Schreibweise an.',
    items: [
      {
        title: 'Live-Umwandlung',
        text: 'Der persische Text erscheint während des Tippens – ohne Knopfdruck und ohne Warten auf einen Server.',
      },
      {
        title: 'Großes persisches Wörterbuch',
        text: 'Rund 27.000 persische Wörter und Verbstämme bestimmen die Schreibweise – so wird `daneshgah` zu دانشگاه und `bimarestan` zu بیمارستان statt zu einer Buchstabe-für-Buchstabe-Vermutung. Wörter, die nicht im Wörterbuch stehen, werden weiterhin nach Regeln geschrieben.',
      },
      {
        title: 'Versteht den Zusammenhang',
        text: 'Negar schaut auf die Nachbarwörter: Rund 13.500 häufige Wortpaare und die Ezafe-Regeln wählen die richtige Lesart – `daste rast` → دست راست, `raise jomhur` → رئیس جمهور, `nane barbari` → نان بربری.',
      },
      {
        title: 'Jede Finglish-Schreibweise',
        text: '`mirawam`, `mi rawam`, `mi-rawam` und `miravam` werden alle zu می‌روم. Mit oder ohne Leerzeichen und Bindestriche, mit `kh` oder `x`, `gh` oder `q` – Negar versteht die üblichen Varianten.',
      },
      {
        title: 'Korrekte persische Rechtschreibung',
        text: 'Persisches ی und ک statt der arabischen Buchstaben, آ am Wortanfang, Possessiv- und Verbendungen, Ezafe und umgangssprachliche Formen wie `mibinamet` → می‌بینمت.',
      },
      {
        title: 'Halbleerzeichen (ZWNJ, نیم‌فاصله)',
        text: 'Verben mit می‌ und نمی‌, Plurale mit ‌ها und Perfektformen mit ‌است erhalten automatisch ein Halbleerzeichen. Auf Wunsch lassen sie sich sichtbar machen.',
      },
      {
        title: 'Alternativen für mehrdeutige Buchstaben',
        text: 'س, ص oder ث? ز, ذ, ض oder ظ? Cursor auf das Wort setzen und die richtige Schreibweise aus einer kurzen Liste wählen – per Klick oder mit Alt+1…9.',
      },
      {
        title: 'Lernt deine Korrekturen',
        text: 'Einmal korrigiert, merkt sich Negar das Wort – sogar abhängig vom vorherigen Wort. Korrekturen lassen sich durchsuchen, löschen und als JSON-Datei exportieren oder importieren.',
      },
      {
        title: 'Bearbeitbare Ausgabe',
        text: 'Den persischen Text direkt wie in jedem Editor bearbeiten. Deine Änderungen bleiben erhalten, während du weiter Finglish tippst.',
      },
      {
        title: 'Persische Ziffern und Satzzeichen',
        text: 'Zahlen werden zu ۰–۹, Komma, Semikolon und Fragezeichen zu ، ؛ ؟. Beides lässt sich abschalten.',
      },
      {
        title: 'Persische Tastatur inklusive',
        text: 'Lieber direkt Persisch tippen? Im Tastaturmodus gibt es eine persische Bildschirmtastatur – auch deine echte Tastatur schreibt dann Persisch.',
      },
      {
        title: 'Kopieren und weiterverwenden',
        text: 'Ein Klick (oder Strg+Enter) kopiert sauberen Unicode-Text für WhatsApp, Telegram, E-Mail, Word oder soziale Netzwerke.',
      },
    ],
  },
  offline: {
    download: 'Eigenständige HTML-Datei herunterladen',
    h2: 'Negar überall nutzen – auch ohne Internet',
    intro:
      'Negar ist offline-first gebaut. Die gesamte Umwandlung läuft in deinem Browser. Ist Negar einmal auf deinem Gerät, funktioniert es auch im Flugzeug, im Zug oder überall dort, wo die Verbindung abbricht.',
    stepsHeading: 'So funktioniert es',
    steps: [
      'Öffne negar.1irani.com einmal mit Internetverbindung.',
      'Warte einen Moment, bis „Offline bereit“ angezeigt wird. Alle Dateien sind dann auf deinem Gerät gespeichert.',
      'Optional: Installiere Negar als App – dann startet es aus dem Startmenü, vom Homescreen oder aus dem Dock in einem eigenen Fenster.',
      'Ab dann öffnet sich Negar auch ohne Internet. Die Umwandlung läuft vollständig auf deinem Gerät.',
    ],
    platformsHeading: 'Negar als App installieren',
    platforms: [
      {
        name: 'Windows',
        text: 'In Edge oder Chrome auf „App installieren“ in Negars Werkzeugleiste oder auf das Installationssymbol in der Adressleiste klicken. Negar erscheint dann im Startmenü und lässt sich an die Taskleiste anheften.',
      },
      {
        name: 'macOS',
        text: 'In Chrome oder Edge wie unter Windows „App installieren“ wählen. In Safari (ab macOS Sonoma): Ablage → „Zum Dock hinzufügen“.',
      },
      {
        name: 'Android',
        text: 'In Chrome das Menü ⋮ öffnen und „App installieren“ bzw. „Zum Startbildschirm hinzufügen“ wählen. Negar startet dann im Vollbild wie jede andere App.',
      },
      {
        name: 'iPhone & iPad',
        text: 'In Safari auf „Teilen“ tippen und „Zum Home-Bildschirm“ wählen. Negar einmal online vom Home-Bildschirm öffnen, damit es offline bereitsteht.',
      },
    ],
    note: 'Die eigenständige Desktop-Version besteht aus einer einzigen HTML-Datei. Öffnen Sie sie per Doppelklick im Browser und nutzen Sie Negar offline.',
  },
  privacy: {
    h2: 'Datenschutz: Dein Text bleibt auf deinem Gerät',
    intro: 'Negar hat keine serverseitige Umwandlung und keine Benutzerkonten. Das ist eine bewusste Entscheidung.',
    items: [
      'Alles, was du tippst, wird lokal in deinem Browser umgewandelt. Dein Text wird nie an einen Server gesendet.',
      'Negar nutzt keine externe Umwandlungs- oder Übersetzungs-API. Die Website lädt Google Tag Manager für die Besucherstatistik.',
      'Gelernte Korrekturen und Einstellungen werden ausschließlich im lokalen Speicher deines Browsers auf diesem Gerät abgelegt.',
      'Du behältst die Kontrolle: Korrekturen als Datei exportieren, woanders importieren oder jederzeit löschen.',
    ],
  },
  more: { h2: 'Mehr über Negar', intro: 'Wie der Algorithmus arbeitet, Negar als Browser-Erweiterung und wie genau und schnell es ist.' },
  faq: {
    h2: 'Häufige Fragen',
    items: [
      {
        id: 'what-is-finglish',
        q: 'Was ist Finglish (Pinglish)?',
        a: 'Finglish, auch Pinglish genannt, ist Persisch in lateinischen Buchstaben – zum Beispiel `salam, chetori?` für سلام، چطوری؟. Viele schreiben so auf Smartphones und Computern ohne persisches Tastaturlayout. Einen festen Standard gibt es nicht, daher wird dasselbe Wort oft unterschiedlich geschrieben.',
      },
      {
        id: 'convert',
        q: 'Wie wandle ich Finglish in Persisch um?',
        a: 'Tippe deinen Finglish-Text in das linke Feld des Konverters oder füge ihn ein. Der persische Text erscheint sofort rechts. Ist ein Wort nicht so geschrieben, wie du es möchtest, klick darauf und wähle eine Alternative oder bearbeite es direkt. Dann auf „Kopieren“ (oder Strg+Enter) klicken und den Text einfügen, wo du ihn brauchst.',
      },
      {
        id: 'spelling',
        q: 'Woher weiß Negar die richtige Schreibweise?',
        a: 'Finglish lässt kurze Vokale weg und hat keine feste Schreibweise, deshalb passt ein getipptes Wort oft zu mehreren persischen Wörtern. Negar vergleicht die Eingabe mit einem Wörterbuch aus rund 27.000 persischen Wörtern und Verbstämmen, prüft die Nachbarwörter gegen rund 13.500 häufige Wortpaare und wendet persische Grammatik wie Verbendungen und Ezafe an. Die anderen Kandidaten bleiben einen Klick entfernt.',
      },
      {
        id: 'accuracy',
        q: 'Ist Negar genauer als ein einfacher Finglish-Umschreiber?',
        a: 'Ja. Eine Umschrift Buchstabe für Buchstabe kann nicht wissen, ob `s` ein س, ص oder ث ist oder wo ein Wort ein ا braucht. Negar wählt echte persische Wörter aus dem Wörterbuch und dem Zusammenhang und lernt aus deinen Korrekturen – je mehr du es nutzt, desto besser wird es.',
      },
      {
        id: 'offline',
        q: 'Funktioniert Negar ohne Internet?',
        a: 'Ja. Nachdem du Negar einmal online geöffnet hast, sind alle benötigten Dateien auf deinem Gerät gespeichert. Der Konverter öffnet und funktioniert dann auch offline – im Browser und als installierte App. Die Umwandlung selbst braucht nie eine Netzwerkverbindung.',
      },
      {
        id: 'windows',
        q: 'Kann ich Negar unter Windows installieren?',
        a: 'Ja. In Microsoft Edge oder Google Chrome auf „App installieren“ in Negars Werkzeugleiste oder auf das Installationssymbol in der Adressleiste klicken. Negar läuft dann in einem eigenen Fenster aus dem Startmenü oder der Taskleiste. Entwickler können außerdem eine einzelne Offline-HTML-Datei bauen und eine Desktop-Verknüpfung anlegen.',
      },
      {
        id: 'mobile',
        q: 'Funktioniert Negar auf Android und iPhone?',
        a: 'Ja. Negar läuft in jedem aktuellen mobilen Browser. Unter Android bietet Chrome „App installieren“ an, auf iPhone und iPad bietet Safari „Zum Home-Bildschirm“. Einmal installiert und online geöffnet, funktioniert es auch offline.',
      },
      {
        id: 'corrections',
        q: 'Speichert Negar meine Korrekturen?',
        a: 'Ja. Wenn du ein Wort änderst, lernt Negar die neue Schreibweise und verwendet sie beim nächsten Mal automatisch – für jede Finglish-Variante dieses Wortes. Die Korrekturen liegen im Browser auf diesem Gerät. Unter „Korrekturen“ kannst du sie durchsuchen, löschen, exportieren und importieren.',
      },
      {
        id: 'privacy',
        q: 'Wird mein Text an einen externen Server gesendet?',
        a: 'Nein. Die Umwandlung läuft vollständig in deinem Browser. Negar nutzt keine externe API, und weder dein Text noch deine Korrekturen werden übertragen.',
      },
      {
        id: 'zwnj',
        q: 'Was ist ZWNJ (نیم‌فاصله)?',
        a: 'ZWNJ (Zero-Width Non-Joiner), persisch نیم‌فاصله, ist ein unsichtbares Zeichen, das Wortteile ohne volles Leerzeichen trennt – wie in می‌روم oder کتاب‌ها. Negar setzt es automatisch, wo die persische Rechtschreibung es verlangt. Im persischen Feld fügt Umschalt+Leertaste eines von Hand ein.',
      },
      {
        id: 'free',
        q: 'Ist Negar kostenlos?',
        a: 'Ja. Negar ist kostenlos, braucht keine Registrierung und zeigt keine Werbung. Es ist Open Source unter der MIT-Lizenz.',
      },
    ],
  },
  footer: {
    avaNegar: 'Ava Negar: Persische Spracheingabe',
    madeBy: 'Entwickelt von',
    source: 'Quellcode auf GitHub',
    license: 'Open Source (MIT)',
    top: 'Zurück zum Konverter',
  },
  hub: {
    name: 'Deutsch',
    text: 'Finglish (Pinglish) in Persisch umwandeln – kostenlos, privat und offline.',
    cta: 'Auf Deutsch öffnen',
  },
};
