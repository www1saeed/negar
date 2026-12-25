import type { InfoContent } from '../types';

export const de: InfoContent = {
  ogLocale: 'de_DE',
  nav: {
    label: 'Negar-Seiten',
    app: 'Konverter',
    algorithm: 'So funktioniert’s',
    extension: 'Browser-Erweiterung',
    benchmark: 'Benchmark',
    improvements: 'Verbesserungen',
    languages: 'Sprachen',
    onThisPage: 'Auf dieser Seite',
  },
  common: {
    madeBy: 'Entwickelt von',
    source: 'Quellcode auf GitHub',
    license: 'Open Source (MIT)',
    top: 'Nach oben',
    tableView: 'Tabelle',
    chartView: 'Diagramm',
    noscript: 'Die interaktiven Diagramme brauchen JavaScript. Alle Ergebnisse stehen zusätzlich in den Tabellen dieser Seite.',
    input: 'Finglish',
    output: 'Persisch',
    example: 'Beispiel',
    examples: 'Beispiele',
    more: 'Mehr erfahren',
  },
  teaser: {
    algorithm: {
      title: 'Wie Negar das richtige Wort findet',
      text: 'Wie Negar mit Wörterbuch, Ezafe, Wortpaaren, Dialogmodell und V5 Minimal aus Pinglish persische Schrift macht. Mit Berechnungen und Beispielen.',
    },
    extension: {
      title: 'Negar für Firefox, Chrome und Edge',
      text: 'Finglish offline in unterstützten Textfeldern in Persisch umwandeln. Negar für Firefox, Chrome und Edge installieren und die Kompatibilität prüfen.',
    },
    improvements: { title: 'Wie Negar genauer wurde', text: 'Die wichtigsten Änderungen, Messwerte und Grenzen der Auswertung.' },
    benchmark: {
      title: 'Benchmark und Performance',
      text: 'Wie genau und wie schnell Negar ist: 672 Testfälle, 11 Kategorien, Editor-Zeiten und Dateigrößen je Version.',
    },
  },

  algorithm: {
    title: 'Wie Negar Finglish in Persisch umwandelt – der Algorithmus',
    description: 'Wie Negar mit Wörterbuch, Ezafe, Wortpaaren, Dialogmodell und V5 Minimal aus Pinglish persische Schrift macht. Mit Berechnungen und Beispielen.',
    h1: 'Wie Negar das richtige persische Wort findet',
    lead: 'Eine lateinische Schreibweise kann mehrere persische Wörter meinen. Negar vergleicht Aussprache und Schreibweise und prüft dann den Satzkontext. Die Umwandlung läuft lokal. Die Beispiele zeigen die Endergebnisse beim Bau der Website.',
    kpis: {
      words: 'Wörter im Wörterbuch',
      lexicon: 'kuratierte Schreibweisen',
      stems: 'Verbstämme',
      pairs: 'bekannte Wortpaare',
      network: 'externe Anfragen zur Umwandlung',
    },
    toc: {
      pipeline: 'Pipeline',
      trace: 'Wörterbuchberechnung',
      scoring: 'Kostenmodell',
      cascade: 'Entscheidungsreihenfolge',
      ezafe: 'Ezafe',
      pairs: 'Wortpaare',
      morphology: 'Morphologie',
      exceptions: 'Ausnahmen',
      orthography: 'Orthografie',
      learning: 'Lernen',
    },
    pipeline: {
      h2: 'Die Pipeline im Überblick',
      intro: 'Diese acht Ansichten erklären die Umwandlung. Der Editor nutzt unveränderte Zeilen erneut. Ziffern und Satzzeichen formatiert er bereits bei der Verarbeitung einzelner Zeichenfolgen. Wähle einen Schritt für ein Beispiel.',
      play: 'Abspielen',
      pause: 'Pause',
      stages: {
        tokenize: {
          name: 'Zerlegen',
          short: 'Text in Teile teilen',
          text:
            'Die Eingabe wird verlustfrei in Wörter, Leerzeichen, Zeilenumbrüche, Bindestriche, Zahlen, Satzzeichen, vorhandenen persischen Text und Literale in Backticks zerlegt. Zusammengesetzt ergeben die Teile exakt die Eingabe – so kann der Editor jedes persische Zeichen seiner Quelle zuordnen.',
        },
        group: {
          name: 'Gruppieren',
          short: 'Zusammenfügen, was zusammengehört',
          text:
            'Getrennte Teile eines Wortes werden verbunden: `mi` / `nemi` mit dem Verb, abgetrennte Endungen (`ha`, `tar`, `tarin`), Hilfsverben nach einem Partizip (`rafte ast`), die Ezafe `e` / `ye` und alles mit Bindestrich. Nach einem Verb bleibt `ye` der Artikel یه.',
        },
        canonical: {
          name: 'Kanonischer Schlüssel',
          short: 'Ein Schlüssel pro Schreibweise',
          text:
            'Jede Schreibweise wird auf einen Schlüssel reduziert: Kleinbuchstaben, Akzente entfernt, `x → kh`, `q → gh`, `w → v`, `ph → f`, `c → k`, `oo/ou → u`, `ee → i`, ein `eh` am Ende → `e`, und ein i zwischen Vokalen wird zum Gleitlaut y. **a und aa bleiben verschieden**, weil sie Wörter wie در und دار trennen.',
        },
        context: {
          name: 'Kontext',
          short: 'Die Nachbarn ansehen',
          text:
            'Für jedes Wort liest Negar die Umgebung: das vorige und nächste Wort, ob eine Ezafe folgt, ein Adjektiv, ein Pronomen mit Körperbezug, ein Zeitwort, das Satzende, ein folgendes Hilfsverb oder ein nahes mi-Verb.',
        },
        word: {
          name: 'Wortentscheidung',
          short: 'Erste Lesart wählen',
          text:
            'Eine Kaskade fragt zuerst die verlässlichen Quellen: gelernte Korrekturen, das kuratierte Lexikon mit Kontextpaaren, Verb- und Nomenmorphologie, Ezafe-Stämme, Umgangsformen, dann das Wörterbuch mit rund 27.000 Wörtern, sortiert nach Alignment-Kosten und Häufigkeit, und erst zuletzt Buchstabenregeln.',
        },
        pairs: {
          name: 'Wortpaare',
          short: 'Knappe Fälle entscheiden',
          text:
            'Lag eine Wörterbuch-Lesart knapp neben einer anderen, prüft ein zweiter Durchgang bekannte Wortpaare mit dem tatsächlichen Nachbarn. Ein Kandidat, der ein bekanntes Paar bildet, schlägt eine erste Lesart, die das nicht tut: fasle bahar → فصل بهار statt فاصله بهار.',
        },
        rank: {
          name: 'Satzkontext',
          short: 'Wortfolgen vergleichen',
          text: 'Negar prüft bis zu acht Kandidaten pro Position auf Grammatik und lautliche Nähe. Bei jedem Modellschritt bleiben bis zu 64 Wortfolgen im Rennen. Gespeicherte Korrekturen und gelernte Stämme haben Vorrang. Stützen Nachbarwörter eine Lesart aus den 200 Dialogzeilen, hat das Dialogmodell für diese Wortfolge Vorrang. Sonst nutzt die Standardversion V5 Minimal mit gerundeten Häufigkeiten und ausgewählten Wortpaaren.',
        },
        orthography: {
          name: 'Orthografie',
          short: 'Persische Typografie',
          text:
            'Halbleerzeichen (ZWNJ) werden bereinigt, persisches ی und ک verwendet, Ziffern werden zu ۰–۹ mit ٫ und ٬, und , ; ? % werden zu ، ؛ ؟ ٪. Text in Backticks bleibt unverändert.',
        },
      },
    },
    trace: {
      h2: 'Wörterbuchberechnung',
      intro:
        'Wähle ein Wort. Du siehst, wie sein Schlüssel entsteht, welches Konsonantenskelett es hat, welche Wörterbuchwörter dieses Skelett teilen, was jedes kostet – und die vollständige Alignment-Tabelle des gewählten Wortes. Die Tabelle ist das dynamische Programm, das die Kosten berechnet; der markierte Pfad ist die günstigste Zuordnung.',
      pick: 'Wort wählen',
      steps: 'Kanonischer Schlüssel',
      key: 'Schlüssel',
      units: 'Lauteinheiten',
      unitsHint: 'Digraphen wie kh, gh, sh, ch, zh und aa zählen als eine Einheit.',
      skeleton: 'Konsonantenskelett',
      skeletonHint: 'Vokale, v, y und der Apostroph fallen weg; Buchstaben mit gleichem Laut teilen eine Klasse.',
      candidates: 'Wörterbuch-Kandidaten mit diesem Skelett',
      cols: { word: 'Wort', cost: 'Alignment-Kosten', rarity: 'Seltenheitsaufschlag', score: 'Score', rank: 'Häufigkeitsrang' },
      chosen: 'Ergebnis',
      decidedBy: 'entschieden durch',
      noHits: 'Kein Wörterbuchwort hat dieses Skelett, oder die Morphologie hat vorher entschieden: Das Ergebnis kommt aus den Regeln unter „Entscheidungsreihenfolge“.',
      matrix: 'Alignment-Tabelle',
      matrixHint: 'Zeilen: getippte Einheiten. Spalten: Buchstaben des persischen Wortes. Jede Zelle enthält die günstigsten Kosten, um alles bis dorthin zuzuordnen.',
      legend: { match: 'Einheit passt zu Buchstabe', skipPinglish: 'getippt, nicht geschrieben', skipPersian: 'geschrieben, nicht getippt' },
      reading: 'Für dieses Wort liest die Suche die Endung als {units}; die Tabelle ordnet diese Lesart zu.',
      surcharge: 'Aufschlag für die Endung',
      sources: {
        learned: 'gelernte Korrektur',
        stem: 'gelernter Stamm',
        lexicon: 'kuratiertes Lexikon',
        dictionary: 'Wörterbuch',
        morph: 'Morphologie',
        rule: 'Buchstabenregeln',
        raw: 'unverändert',
      },
      alternatives: 'Angebotene Alternativen',
    },
    scoring: {
      h2: 'Das Kostenmodell',
      intro:
        'Das Wörterbuch ist nach Konsonantenskeletten indiziert. Jedes Wort im Fach des getippten Skeletts bekommt Alignment-Kosten: eine gewichtete Editierdistanz zwischen den getippten Lauteinheiten und den geschriebenen Buchstaben. Niedriger ist besser.',
      formula: 'Score = Alignment-Kosten + 0,3 × log₁₀(Rang + 1)',
      formulaParts: {
        cost: 'wie gut die Schreibweise zum Getippten passt',
        rarity: 'ein kleiner Aufschlag für seltene Wörter',
        rank: 'Häufigkeitsrang (0 = am häufigsten), der bessere aus hazm und Common Voice',
      },
      thresholds: { confident: 'sicher', fallback: 'Rückfall', max: 'verworfen über' },
      thresholdsText:
        'Kosten bis **0,8** werden automatisch verwendet. Bis **1,6** wird ein Wörterbuchwort noch den Buchstabenregeln vorgezogen, aber erst nachdem die Morphologie ihre Chance hatte. Wörter über **3** werden gar nicht angeboten. Pro Suche bleiben höchstens 8 Treffer.',
      explorer: 'Die Formel ausprobieren',
      costLabel: 'Alignment-Kosten',
      rankLabel: 'Häufigkeitsrang',
      verdict: {
        confident: 'Sicher – wird direkt verwendet',
        fallback: 'Rückfall – wird verwendet, wenn nichts Besseres kommt',
        candidate: 'Nur als Kandidat angeboten',
        dropped: 'Verworfen',
      },
      tables: 'Kostentabellen',
      tablesIntro:
        'Das sind die Werte, die die Engine verwendet – beim Bauen direkt aus ihrem Code gelesen. Konsonanten müssen ihre Lautklasse exakt treffen (Kosten 0); spannend sind die Vokale und die stummen Buchstaben.',
      positions: { initial: 'Wortanfang', medial: 'Wortinneres', final: 'Wortende' },
      impossible: 'passt nicht',
      skipTyped: 'Getippte Einheit ohne geschriebenen Buchstaben',
      skipTypedCols: { unit: 'Einheit', medial: 'innen', hiatus: 'vor Vokal', final: 'am Ende' },
      skipWritten: 'Geschriebener Buchstabe ohne getippte Einheit',
      skipWrittenCols: { letter: 'Buchstabe', cost: 'Kosten' },
      notes: [
        'Ein Vokal am Wortanfang braucht immer einen Buchstaben (ا آ ع): ihn wegzulassen kostet 2.',
        'Ein doppelter Konsonant wird einmal geschrieben (Taschdid): der zweite kostet 0.',
        'ا oder آ am Anfang kostet nichts, wenn das Wort mit einem Vokal getippt wurde: `ishan` → ایشان.',
        'و zwischen خ und ا kostet nur 0,1: `khahar` → خواهر.',
        'Ein a oder aa am Ende darf nach einem Konsonanten als ی gelesen werden (+0,6, `mostafa` → مصطفی), ein -ai am Ende als -āyi (+0,4, `nahai` → نهایی).',
      ],
    },
    cascade: {
      h2: 'Entscheidungsreihenfolge',
      intro: 'Die Regeln ergeben eine erste Lesart. Eine gespeicherte Korrektur kann sie vor der Prüfung von Wortpaaren und Wortfolgen ersetzen. Die Beispiele zeigen das Endergebnis einschließlich späterer Entscheidungen.',
      steps: {
        verbContext: {
          title: 'Partizip vor Hilfsverb',
          text: 'Folgt ein Hilfsverb (am, i, ast, budam …), wird eine Verblesart bevorzugt, und ein Lexikonwort, das auch Partizip ist, gewinnt: `goshte budam` → گشته بودم, nicht گوشته.',
        },
        temporal: {
          title: 'Zeitwort vor az',
          text: 'Vor `az` und nicht nach einem Nomen werden `bad` und `ghabl` zu بعد und قبل.',
        },
        lexicon: {
          title: 'Kuratiertes Lexikon',
          text: 'Rund 640 von Hand geprüfte Schreibweisen. Feste Paare wählen eine andere Lesart (`doste gol` → دسته گل), und am Satzende kann eine -e-Form des Lexikons die umgangssprachliche Kopula sein (`u doste` → او دوسته).',
        },
        verbs: {
          title: 'Verbmorphologie',
          text: 'Präfixe می‌ / نمی‌ / ب / ن, rund 100 häufige Präsens- und Vergangenheitsstämme, Personalendungen, Objektklitika und das Perfekt mit است. Unbekannte Verben werden gegen 690 Stammpaare aus hazm geprüft – mit strenger Kostengrenze 0,6.',
        },
        copula: {
          title: 'Umgangssprachliche Kopula',
          text: 'Am Satzende bedeutet ein getipptes -e nach Konsonant „ist“: `khube` → خوبه. Wörter, die selbst mit ه geschrieben werden, behalten es (`hafte` → هفته). -ie an einem Adjektiv ergibt آبیه.',
        },
        ezafe: {
          title: 'Ezafe-Stamm',
          text: 'Kann eine Ezafe folgen, konkurriert der Stamm ohne Ezafe mit dem ganzen Wort (siehe unten). `morede in` → مورد این.',
        },
        pastVerb: {
          title: 'Vergangenheit vor Nomen',
          text: 'Führt das Lexikon einen Verbstamm als Alternative, gewinnt die Vergangenheitsform: `goshtam` → گشتم. Eine plausible Vergangenheitsform schlägt auch einen ähnlich geschriebenen Namen: `bastam` → بستم (بسطام bleibt Kandidat).',
        },
        noun: {
          title: 'Nomenendungen',
          text: 'Bekannte Stämme mit ها, های, تر, ترین, Possessiva, dem umgangssprachlichen Objektmarker -o und Plural -a: `ketabam` → کتابم, `ketabaro` → کتابارو.',
        },
        colloquial: {
          title: 'Umgangsformen bekannter Wörter',
          text: '-un für -ān (`tabestun` → تابستون, +0,1) und -st nach ā (`kojast` → کجاست).',
        },
        dictionary: {
          title: 'Wörterbuch',
          text: 'Der beste Skelett-Treffer mit Kosten ≤ 0,8. Knappe Verfolger (Score innerhalb 0,35) werden für den Wortpaar-Durchgang aufgehoben.',
        },
        dictMorph: {
          title: 'Wörterbuchstämme mit Endungen',
          text: 'Wörterbuch-Nomen mit Endungen (`nazaram` → نظرم) und Verben aus der Stammliste ohne می‌. Danach der schwächere Wörterbuchtreffer bis 1,6.',
        },
        rules: {
          title: 'Buchstabenregeln',
          text: 'Eine Beam-Suche (Breite 48) über alle Schreibweisen jedes Lautes: س/ص/ث, ز/ذ/ض/ظ, ت/ط, ه/ح, ق/غ, kurzes a mit oder ohne ا. Eine Schreibweise, die selbst ein Wörterbuchwort ist, wird bevorzugt.',
        },
      },
      after: 'Gelernte Korrekturen und gelernte Stämme werden vor all diesen Schritten geprüft; siehe „Lernen“.',
    },
    ezafe: {
      h2: 'Ezafe: der schwierigste Teil',
      intro:
        'Die Ezafe (کسره اضافه) verbindet ein Nomen mit dem, was folgt: `gole sorkh` – die rote Blume. Im Finglish sieht sie genau aus wie ein Wort, das auf e endet: `daste` kann دسته (Griff) sein oder دست + Ezafe (die Hand von). Negar entscheidet durch einen Score-Vergleich und den Kontext.',
      rules: {
        consonant: {
          title: 'Nach Konsonant',
          text: 'Die Ezafe wird nicht geschrieben: `gole sorkh` → گل سرخ. Der Stamm konkurriert mit dem ganzen Wort, mit einem Aufschlag von +0,25.',
        },
        vowel: {
          title: 'Nach Vokal',
          text: '-ye nach ا oder و wird zu ی: `havaye bad` → هوای بد. Nach ه wird es zu ‌ی mit Halbleerzeichen.',
        },
        afterI: {
          title: 'Nach -i',
          text: '-ie und -iye werden nicht geschrieben: `abie` → آبی. Passt das Wort selbst gut (Kosten ≤ 1,0), bleibt es: hediye → هدیه.',
        },
        temporal: {
          title: 'Zeitausdrücke',
          text: 'Ein Zeitwort macht بعد / قبل sicher: `bade nahar` → بعد ناهار, aber `bade saba` → باد صبا. `bad` nach hafteye, sale, mahe … bedeutet „nächste“.',
        },
        adjective: {
          title: 'Vor einem Adjektiv',
          text: 'Ein Adjektiv macht eine Ezafe wahrscheinlich, daher fällt der Aufschlag auf 0. Ein Adjektiv kann selbst eine Ezafe tragen: `gole sorkhe man` → گل سرخ من.',
        },
        body: {
          title: 'Pronomen mit Körperbezug',
          text: 'Ein Pronomen gefolgt von درد, زخم, شکسته … bevorzugt den Nomenstamm: `paye man dard mikonad` → پای من. Ohne diesen Hinweis bleibt پایه.',
        },
        number: {
          title: 'Vor Zahl und dar',
          text: 'Vor einer Zahl und vor einem abschließenden `dar` gewinnt die Ezafe-Lesart: `sale 1402` → سال ۱۴۰۲.',
        },
      },
      compare: 'Der Grundvergleich in Zahlen',
      compareIntro:
        'Bestes ganzes Wort gegen besten Stamm plus Ezafe-Aufschlag. Der niedrigere Wert gewinnt – es sei denn, Kontext, Lexikon oder ein Wortpaar entscheiden anders.',
      compareCols: { input: 'Getippt', whole: 'Ganzes Wort', stem: 'Stamm + Aufschlag', verdict: 'Ohne Kontext' },
      wholeWins: 'ganzes Wort',
      stemWins: 'Stamm + Ezafe',
    },
    pairs: {
      h2: 'Wortpaare entscheiden knappe Fälle',
      intro: 'Manche Lesarten sind fast gleich gut. Dann entscheidet der Nachbar: Negar weiß, welche persischen Wörter oft aufeinander folgen.',
      points: [
        'Die Paare stammen aus Mozilla Common Voice (CC0, rund 13.500) und dem persischen Nachrichtenkorpus der Leipzig Corpora Collection (CC BY 4.0, rund 109.000), gespeichert als delta-kodierte IDs und per Binärsuche durchsucht.',
        'Nur Kandidaten innerhalb einer Score-Marge von **0,35** zur besten Lesart nehmen teil, dazu der Ezafe-Stamm nach Konsonant.',
        'Der Durchgang läuft, nachdem alle Wörter eine erste Lesart haben, und schaut über Leerzeichen hinweg auf den echten Nachbarn; Satzzeichen sind eine Grenze. Pronomen zählen nicht als Beleg, weil sie fast jedem Nomen folgen können.',
        'Ein Kandidat gewinnt nur, wenn er ein bekanntes Paar bildet und die erste Lesart nicht. Lexikon, Morphologie, Kontext und gelernte Entscheidungen werden nie überschrieben.',
        'Die Wortpaarprüfung ergibt eine vorläufige Lesart. Die folgende Kontextprüfung kann zulässige Alternativen noch anders bewerten.',
      ],
      count: 'bekannte Paare in diesem Build',
    },
    morphology: {
      h2: 'Morphologie',
      intro: 'Persisch bildet aus einem Stamm viele Formen. Negar analysiert sie, statt jede Form zu speichern.',
      verbs: 'Verben',
      verbsText:
        'Präfix + Stamm + Endung: می‌ / نمی‌ / ب / ن, Präsens- und Vergangenheitsstämme, Endungen م ی د یم ید ند (und umgangssprachlich ه ن ین), Objektklitika ش ت مون تون شون, das Perfekt mit ‌ام ‌ای ‌است. ب/ن vor آ ergibt بیا / نیا, vor ا ein بی / نی.',
      nouns: 'Nomen',
      nounsText:
        'ها / های / هایی mit Halbleerzeichen, تر / ترین, Possessiva abhängig vom Stammende (Konsonant, ه oder Vokal), der umgangssprachliche Objektmarker -o und Plural -a mit رو.',
    },
    exceptions: {
      h2: 'Ausnahmen und Sonderregeln',
      intro: 'Allgemeine Regeln reichen für echtes Persisch nicht. Diese Sonderfälle sind gewollt – jeder abgesichert durch Tests und den Benchmark.',
      items: {
        aVsAa: { title: 'a und aa bleiben verschieden', text: 'Anders als oo/u oder x/kh werden a und aa nicht zusammengelegt: Sie trennen در und دار.' },
        finalAi: { title: '-ai am Ende als -āyi', text: 'Nach einem Konsonanten darf -ai für +0,4 als ایی gelesen werden.' },
        finalA: { title: 'a am Ende als ی', text: 'Nach einem Konsonanten darf ein a am Ende ی sein (Alef maqsura), für +0,6 – aber nur bei ganzen Wörtern, nie bei Stämmen: `milaha` bleibt میله‌ها.' },
        blocklist: { title: 'Gesperrte Ezafe-Stämme', text: 'Vulgäre oder irreführende Stämme werden nie automatisch als Ezafe-Stamm gewählt; als Kandidat können sie erscheinen.' },
        notPlural: { title: 'Kein Plural', text: 'dar und bar sind zuerst Präpositionen: `darham` → درهم, nicht در + هام. Kurze Stämme behalten ihre Lesart: `raham` → راهم.' },
        noPerfect: { title: 'خسته, nicht خواسته', text: 'khaste(am) heißt „müde“; nur mit Präfix ist es das Perfekt von خواستن.' },
        roStem: { title: 'رو braucht einen Stamm aus drei Buchstaben', text: 'Zwei Buchstaben sind zu mehrdeutig: `baro` ist برو, nicht بارو.' },
        article: { title: 'ye nach einem Verb', text: 'Nach einem Verb ist ye der Artikel یه, keine Ezafe.' },
        progressive: { title: 'dare', text: 'dare ist nur dann das Progressiv داره, wenn ein mi-Verb folgt; sonst kann es در + Ezafe sein.' },
        khaa: { title: 'خوا', text: 'Das stumme و in خوا kostet nur 0,1 – so finden khahar und khastam خواهر und خواستم.' },
        glide: { title: 'Gleitlaute', text: 'Vokalstämme nehmen vor einer Endung ی: می‌گویم; ب/ن + ا wird zu بی / نی.' },
        literal: { title: 'Literale', text: 'Text in Backticks bleibt, wie er getippt wurde.' },
      },
    },
    orthography: {
      h2: 'Orthografie',
      intro: 'Das Ergebnis soll aussehen wie sorgfältig getipptes Persisch, nicht wie eine Transliteration.',
      items: [
        'Halbleerzeichen (ZWNJ) in می‌روم, کتاب‌ها, بزرگ‌تر, خانه‌ام – nach nicht verbindenden Buchstaben und am Wortrand wieder entfernt.',
        'Persisches ی und ک statt der arabischen Buchstaben; ة wird zu ه.',
        'Persische Ziffern ۰–۹ mit Dezimaltrenner ٫ und Tausendertrenner ٬ (abschaltbar).',
        'Persische Satzzeichen: ، ؛ ؟ ٪.',
        'Die Perfekt-Endung als رفته‌است oder رفته است (Einstellung).',
      ],
    },
    learning: {
      h2: 'Lernen',
      intro: 'Korrigierst du ein Wort, merkt Negar es sich lokal auf deinem Gerät. Gelerntes hat Vorrang in dieser Reihenfolge:',
      order: [
        'Korrektur für dieses Wort mit gleichem vorigem und nächstem Wort',
        'Korrektur mit gleichem vorigem Wort',
        'Korrektur mit gleichem nächstem Wort',
        'Korrektur für das Wort allein',
        'Gelernter Stamm: tarah → طراح ergibt auch tarahi → طراحی',
        'Die automatische Entscheidung, die diese Seite beschreibt',
      ],
      note: 'Der Benchmark misst Negar ohne gelernte Korrekturen – also das, was neue Nutzer bekommen.',
    },
  },

  extension: {
    title: 'Negar Browser-Erweiterung für Firefox, Chrome und Edge',
    description: 'Finglish offline in unterstützten Textfeldern in Persisch umwandeln. Negar für Firefox, Chrome und Edge installieren und die Kompatibilität prüfen.',
    h1: 'Negar in unterstützten Textfeldern',
    lead: 'Markiere Text oder setze den Cursor in ein unterstütztes Feld und drücke das Tastenkürzel. Negar wandelt lokal um. Passwortfelder und schreibgeschützte Felder bleiben ausgenommen. Die Website kann Inhalte ihrer eigenen Felder weiterhin lesen.',
    status: { available: 'Verfügbar', install: 'Installieren' },
    stores: {
      firefox: { name: 'Firefox', note: 'Firefox Add-ons (AMO), ab Firefox 140' },
      chrome: { name: 'Chrome', note: 'Chrome Web Store, auch für Brave und Vivaldi' },
      edge: { name: 'Edge', note: 'Microsoft Edge Add-ons' },
    },
    benefits: {
      h2: 'Warum die Erweiterung',
      items: [
        { title: 'Funktioniert, wo du schreibst', text: 'Eingabefelder, Textbereiche und einfache editierbare Bereiche – zum Beispiel Chatfelder bei Instagram und Facebook.' },
        { title: '100 % offline', text: 'Die komplette Engine mit rund 27.000 Wörtern und über 100.000 Wortpaaren steckt in der Erweiterung. Nichts wird irgendwohin gesendet.' },
        { title: 'Keine Datensammlung', text: 'Keine Analyse, kein Konto, keine Umwandlung auf einem Server. Korrekturen bleiben im lokalen Speicher des Browsers.' },
        { title: 'Minimale Berechtigungen', text: 'Kein dauerhafter Zugriff auf Websites. Negar handelt nur im aktiven Tab, wenn du es aufrufst.' },
        { title: 'Vorschläge und Lernen', text: 'Klick auf ein umgewandeltes Wort zeigt andere Schreibweisen. Deine Wahl wird gelernt, auch abhängig vom Kontext.' },
        { title: 'Persische Tastatur inklusive', text: 'Eine persische Bildschirmtastatur mit Halbleerzeichen und Symbolen tippt direkt in die Seite.' },
        { title: 'Natives Rückgängig', text: 'Die Änderung ist eine normale Browser-Änderung: Strg+Z holt dein Finglish zurück.' },
        { title: 'Pro Website', text: 'Schalte Negar mit einem Klick oder Tastenkürzel für eine Website ab.' },
      ],
    },
    install: {
      h2: 'Installation',
      intro: 'Wähle deinen Browser:',
      browsers: {
        firefox: [
          'Öffne die Negar-Seite bei **Firefox Add-ons** (Schaltfläche oben).',
          'Klicke auf **Zu Firefox hinzufügen** und bestätige die Berechtigungen.',
          'Optional: Negar über das Puzzle-Symbol an die Symbolleiste anheften.',
        ],
        chrome: [
          'Öffne die Negar-Seite im **Chrome Web Store** (Schaltfläche oben).',
          'Klicke auf **Hinzufügen**, dann auf **Erweiterung hinzufügen**.',
          'Optional: Negar über das Puzzle-Symbol in der Symbolleiste anheften.',
        ],
        edge: [
          'Öffne die Negar-Seite bei **Microsoft Edge Add-ons** (Schaltfläche oben).',
          'Klicke auf **Abrufen** und bestätige.',
        ],
      },
    },
    usage: {
      h2: 'So benutzt du sie',
      intro: 'Vier Schritte von Finglish zu Persisch:',
      steps: [
        { title: 'Finglish tippen', text: 'Schreib wie gewohnt in ein unterstütztes Feld: `salam, chetori? farda mibinamet`.' },
        { title: 'Umwandeln', text: 'Drück **Alt+Umschalt+Y** oder Rechtsklick → **Finglish in Persisch umwandeln** (Convert Finglish to Persian). Mit Auswahl wird nur die Auswahl umgewandelt, sonst das ganze Feld.' },
        { title: 'Schreibweise wählen', text: 'Setz den Cursor auf ein umgewandeltes Wort: Vorschläge erscheinen. Wähl einen oder tipp deine eigene Schreibweise und drück **Lernen** (Learn).' },
        { title: 'Jederzeit rückgängig', text: 'Strg+Z stellt den Text wieder her. **Automatisch** (Automatic) vergisst eine gelernte Korrektur.' },
      ],
    },
    shortcuts: {
      h2: 'Tastenkürzel',
      action: 'Aktion',
      windows: 'Windows / Linux',
      mac: 'macOS',
      rows: [
        { action: 'Auswahl oder Feld umwandeln', win: 'Alt+Shift+Y', mac: 'Control+Shift+Y' },
        { action: 'Negar für diese Website an/aus', win: 'Alt+Shift+O', mac: 'Control+Shift+O' },
        { action: 'Persische Tastatur öffnen', win: 'Rechtsklick → Persische Tastatur öffnen (Open Persian keyboard)', mac: 'Rechtsklick → Persische Tastatur öffnen (Open Persian keyboard)' },
      ],
      note: 'Kürzel lassen sich unter `chrome://extensions/shortcuts`, `edge://extensions/shortcuts` oder in Firefox unter „Tastenkombinationen für Erweiterungen verwalten“ ändern.',
    },
    permissions: {
      h2: 'Berechtigungen und Datenschutz',
      intro: 'Negar fragt nur nach dem, was es braucht:',
      cols: { permission: 'Berechtigung', use: 'Wofür' },
      rows: [
        { name: 'activeTab', use: 'Vorübergehender Zugriff auf den aktuellen Tab – nur, wenn du Negar aufrufst.' },
        { name: 'scripting', use: 'Das kleine Bearbeitungsskript in diesen Tab einfügen.' },
        { name: 'contextMenus', use: 'Die zwei Einträge im Rechtsklick-Menü.' },
        { name: 'storage', use: 'Deine Korrekturen und abgeschalteten Websites lokal speichern.' },
      ],
      note: 'Keine dauerhaften Host-Berechtigungen, keine vorinstallierten Content-Scripts, keine Analyse, keine Serveraufrufe. Passwortfelder, schreibgeschützte Felder und sensible Autocomplete-Felder werden übersprungen.',
    },
    compat: {
      h2: 'Wo es funktioniert',
      works: 'Unterstützt',
      worksItems: [
        'Text-, Such-, URL- und Telefonfelder sowie Textbereiche',
        'Einfache editierbare Bereiche, auch mehrzeilig',
        'Chat-Eingaben im Klartext (Lexical), z. B. Instagram- und Facebook-Nachrichten',
        'React-gesteuerte Felder – die Seite behält ihren Zustand',
      ],
      limits: 'Nicht unterstützt',
      limitsItems: [
        'Passwort- und schreibgeschützte Felder (bewusst)',
        'E-Mail-Felder (keine Auswahl-API)',
        'Rich-Text-Editoren mit Formatierung, iframes und verschachtelte Editoren',
        'Canvas-Editoren wie Google Docs und browserinterne Seiten',
      ],
    },
    faq: {
      h2: 'Fragen',
      items: [
        { q: 'Sendet die Erweiterung meinen Text irgendwohin?', a: 'Nein. Die Engine ist Teil der Erweiterung, die Umwandlung läuft auf deinem Gerät. Es gibt keine Analyse.' },
        { q: 'Werden Korrekturen mit der Website oder App geteilt?', a: 'Nein, jede hat ihren eigenen Speicher. In der Web-App kannst du Korrekturen als JSON exportieren und importieren.' },
        { q: 'Warum ist Edge „in Prüfung“?', a: 'Microsoft prüft jeden Eintrag, bevor er erscheint. Bis dahin kann Edge die Version aus dem Chrome Web Store installieren.' },
        { q: 'Auf einer Seite passiert nichts – warum?', a: 'Das Feld wird vielleicht nicht unterstützt (siehe oben), oder Negar ist für diese Seite aus: Das Symbol zeigt AUS (OFF), und Negar blendet beim Aufruf einen Hinweis ein. Auf das Negar-Symbol klicken und „Für diese Website einschalten“ (Turn on for this site) wählen oder Alt+Umschalt+O drücken.' },
      ],
    },
  },

  benchmark: {
    title: 'Negar Benchmark – Genauigkeit und Performance',
    description:
      'Wie genau und schnell ist Negar? Exakte Treffer, CER und WER auf 672 Finglish-Testfällen in 11 Kategorien, Editor-Zeiten und Build-Größen je Version.',
    h1: 'Wie genau und schnell konvertiert Negar?',
    lead: 'Die Messungen zeigen, wie häufig Negar die Referenzschreibweise trifft und wie lange die Umwandlung dauert. Die 672 Fälle des öffentlichen Benchmarks dienten auch zur Verbesserung des Konverters. Gespeicherte Korrekturen fließen in die Messungen nicht ein.',
    toc: {
      quality: 'Genauigkeit',
      categories: 'Kategorien',
      difficulty: 'Schwierigkeit',
      dataset: 'Datensatz',
      speed: 'Geschwindigkeit',
      size: 'Dateigröße',
      method: 'Methode',
    },
    kpis: {
      exact: 'exakte Treffer',
      cer: 'Zeichenfehlerrate',
      wer: 'Wortfehlerrate',
      zwnj: 'Halbleerzeichen-F1',
      items: 'Testfälle',
      time: 'für den ganzen Benchmark',
    },
    kpiNote: '{run} mit {items} Fällen aus Datensatz {dataset}. Die Zeit umfasst den Benchmark in Node einschließlich Auswertung.',
    holdout: 'Auf 868 separaten Sätzen erhöhte V5 Minimal die exakten Treffer gegenüber dem Dialogmodell allein von 88 auf 98. Die Wortfehlerrate sank von 19,321 % auf 17,896 %. Von 236 eingesparten Wortänderungen entfielen 222 auf synthetische Umschriften. Dieser Test erlaubt keinen direkten Vergleich mit 1.2.1.',
    versions: { release: 'Release' },
    quality: {
      h2: 'Genauigkeit über die Versionen',
      intro: 'Die erste Tabelle zeigt den gesamten Datensatz. Das Diagramm und die Auswertungen nach Kategorie und Schwierigkeit nutzen die 580 gemeinsamen Originalfälle.',
      chart: 'Exakte Treffer auf den 580 Original-Testfällen',
    },
    categories: {
      h2: 'Nach Kategorie',
      intro: 'Niedrigere CER und WER bedeuten weniger Änderungen pro Referenzzeichen oder Referenzwort. Wähle eine Kennzahl für die Originalfälle.',
      metric: { exact: 'Exakte Treffer', cer: 'CER', wer: 'WER' },
      names: {
        chat: 'Chat',
        colloquial: 'Umgangssprache',
        ezafe: 'Ezafe',
        loanwords: 'Lehnwörter',
        mixed: 'Gemischt Latein/Persisch',
        names: 'Namen',
        'numbers-punctuation': 'Zahlen & Satzzeichen',
        sentences: 'Sätze',
        verbs: 'Verben',
        words: 'Einzelwörter',
        zwnj: 'Halbleerzeichen',
      },
    },
    difficulty: { h2: 'Nach Schwierigkeit', intro: 'Die Fälle sind von 1 (häufig, eindeutig) bis 4 (Chat mit viel Umgangssprache) eingestuft.', level: 'Stufe' },
    dataset: {
      h2: 'Der Datensatz',
      intro: 'Für Negar geschrieben, mit korrekter persischer Schreibweise und akzeptierten Varianten.',
      original: 'Original-Fälle (1.0.0)',
      added: 'neue Fälle (1.1.0)',
      points: [
        'Die Original-Fälle ändern sich nie – so bleibt jede Version vergleichbar.',
        'Neue Fälle tragen die Version, die sie hinzugefügt hat, und werden getrennt ausgewiesen.',
        'Akzeptierte Varianten wie خانه‌ی / خانهٔ zählen als richtig.',
        'Die Engine läuft mit Standardeinstellungen und ohne gelernte Korrekturen.',
      ],
    },
    metrics: {
      h3: 'Was die Zahlen bedeuten',
      items: [
        { name: 'Exakte Treffer', text: 'Anteil der Fälle, deren Ausgabe einer akzeptierten Referenz entspricht – wie oft du nichts korrigieren musst.' },
        { name: 'CER', text: 'Zeichenänderungen geteilt durch Referenzzeichen – die Größe der verbleibenden Fehler.' },
        { name: 'WER', text: 'Wortänderungen geteilt durch Referenzwörter – wie viele Wörter du anfassen musst.' },
        { name: 'Halbleerzeichen-F1', text: 'Qualität der ZWNJ-Entscheidungen zwischen Buchstaben, die beide Texte teilen.' },
      ],
    },
    speed: {
      h2: 'Geschwindigkeit',
      intro: 'Die früheren Vergleiche unten zeigen normales Tempo und vierfache CPU-Drosselung auf einem Windows-PC.',
      reference: 'Chrome 159 unter Windows mit vierfacher CPU-Drosselung. Mediane aus fünf Starts und 21 Einzelzeichenänderungen je Textlänge. Die erste Umwandlung folgt auf Modul- und Indexaufbau. Der Heap-Wert gilt nach Laden der Wortpaare und Speicherbereinigung. Auf einem Android-Handy dauerte eine Änderung in 10.000 Wörtern separat gemessen 7,1 ms.',
      optimization: 'Die Editor-Optimierung in 1.1.0',
      optimizationIntro: 'Vorher und nachher: Der Editor verwendet unveränderte Zeilen wieder und baut das Wörterbuch erst bei Bedarf. Logarithmische Skala.',
      before: 'vorher',
      after: '1.1.0',
      check: 'Prüfung für 1.2.0',
      checkIntro: 'Median aus drei abwechselnden Läufen je Version. 1.2.0 bringt über 100.000 Wortpaare und neue Regeln; die Zeiten bleiben innerhalb weniger Prozent.',
      profile: { desktop: 'Desktop', cpu4: '4× langsamere CPU' },
      rows: {
        editor: 'Editor sichtbar nach Navigation',
        import: 'Engine laden',
        index: 'Wörterbuch-Index aufbauen',
        first: 'Erste Umwandlung',
        edit100: 'Bearbeiten in 100 Wörtern',
        edit1000: 'Bearbeiten in 1.000 Wörtern',
        edit10000: 'Bearbeiten in 10.000 Wörtern',
      },
      logNote: 'Logarithmische Achse: Jede Gitterlinie ist das Zehnfache der vorigen.',
      heap: 'Belegter Speicher nach der ersten Umwandlung',
      leipzig: 'Die Leipzig-Wortpaare laden nach dem Start im Hintergrund',
    },
    size: {
      h2: 'Dateigröße',
      intro: 'Historische Buildgrößen vor und nach gzip in dezimalen kB.',
      versions: ['vor 1.1.0', '1.1.0', 'Prüfung 1.2.0'],
      rows: { webMain: 'Web-App (zum Start nötig)', webLeipzig: 'Leipzig-Wortpaare (nach dem Start)', desktop: 'Desktop-Datei (alles eingebettet)' },
      gzip: 'gzip',
      raw: 'unkomprimiert',
      note: 'Die Wortpaare laden, wenn der Editor bereit ist, und werden für die Offline-Nutzung zwischengespeichert. Externe Skripte wie Analyse sind nicht enthalten.',
    },
    method: {
      h2: 'Methode',
      intro: 'Der öffentliche Benchmark läuft nach der Installation offline.',
      points: [
        'Für jede normalisierte Ausgabe zählt die zugelassene Schreibweise mit den wenigsten Zeichenänderungen. CER und WER teilen die Summe der Änderungen durch die gesamte Referenzlänge.',
        'Die Seite nutzt archivierte Release-Berichte. Der Befehl unten bewertet frühere Ausgaben anhand der aktuellen Referenzen neu. Die CI prüft die Qualität gegen 1.0.0.',
        'Zeiten sind Mediane mehrerer Seitenaufrufe und Bearbeitungen; die Bearbeitungszeit umfasst das React-Update und die DOM-Schreibvorgänge.',
        'Hardwareabhängige Zeiten sagen mehr über relative Veränderung als über die absolute Geschwindigkeit auf deinem Gerät.',
      ],
      reproduce: 'Nachmessen',
    },
  },
};
