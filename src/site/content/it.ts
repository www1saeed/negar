import type { SiteContent } from '../types';

export const it: SiteContent = {
  lang: 'it',
  ogLocale: 'it_IT',
  title: 'Convertire il Finglish in persiano – offline e gratis | Negar',
  description:
    'Scrivi il persiano con lettere latine e ottieni subito un testo persiano corretto grazie a un dizionario di 27.000 parole. Gratis, offline e impara le tue correzioni.',
  skipToTool: 'Vai al convertitore',
  nav: { label: 'Sezioni della pagina', tool: 'Convertitore', features: 'Funzioni', offline: 'Offline', privacy: 'Privacy', more: 'Altro', faq: 'Domande' },
  languages: 'Lingue',
  hero: {
    h1: 'Negar – convertitore da Finglish a persiano',
    alt: 'نگار – تبدیل فینگلیش به فارسی',
    lead:
      'Scrivi il persiano come nei tuoi messaggi: con lettere latine, il cosiddetto Finglish o Pinglish. Negar lo trasforma mentre scrivi in scrittura persiana (farsi) corretta, con i semispazi e la punteggiatura persiana.',
    benefits: ['Gratis', 'Dizionario di 27.000 parole', 'Senza registrazione', 'Nessuna API esterna', 'Funziona offline', 'Impara le tue correzioni', 'Rispetta la privacy'],
    cta: 'Inizia a scrivere',
    ctaOffline: 'Usarlo offline',
  },
  tool: {
    heading: 'Convertitore da Finglish a persiano',
    loading: 'Caricamento del convertitore …',
    noscript:
      'Il convertitore dal vivo richiede JavaScript. Attivalo nel browser: tutto viene eseguito localmente sul tuo dispositivo e nulla viene inviato a un server.',
  },
  examples: {
    h2: 'Esempi: dal Finglish al persiano',
    intro: 'Alcune frasi come le converte Negar, generate dallo stesso motore del convertitore qui sopra:',
    colIn: 'Finglish / Pinglish',
    colOut: 'Persiano (farsi)',
  },
  features: {
    h2: 'Cosa fa Negar per te',
    intro:
      'Negar è più di una traslitterazione lettera per lettera. Conosce le parole comuni, le forme verbali e le regole ortografiche del persiano, e si adatta al tuo modo di scrivere.',
    items: [
      {
        title: 'Conversione dal vivo',
        text: 'Il testo persiano appare mentre scrivi, senza premere pulsanti e senza attendere un server.',
      },
      {
        title: 'Grande dizionario persiano',
        text: 'Circa 27.000 parole e radici verbali persiane decidono la grafia: `daneshgah` diventa دانشگاه e `bimarestan` diventa بیمارستان, invece di una conversione lettera per lettera. Le parole che non sono nel dizionario vengono comunque scritte secondo le regole.',
      },
      {
        title: 'Capisce il contesto',
        text: 'Negar guarda le parole vicine: circa 13.500 coppie di parole frequenti e le regole dell’ezafe scelgono la lettura giusta – `daste rast` → دست راست, `raise jomhur` → رئیس جمهور, `nane barbari` → نان بربری.',
      },
      {
        title: 'Ogni grafia del Finglish',
        text: '`mirawam`, `mi rawam`, `mi-rawam` e `miravam` diventano tutti می‌روم. Con o senza spazi e trattini, con `kh` o `x`, `gh` o `q`: Negar capisce le varianti abituali.',
      },
      {
        title: 'Ortografia persiana corretta',
        text: 'ی e ک persiane al posto delle lettere arabe, آ a inizio parola, desinenze possessive e verbali, ezafe e forme colloquiali come `mibinamet` → می‌بینمت.',
      },
      {
        title: 'Semispazi (ZWNJ, نیم‌فاصله)',
        text: 'I verbi con می‌ e نمی‌, i plurali con ‌ها e il passato prossimo con ‌است ricevono automaticamente un semispazio. Puoi renderli visibili con un clic.',
      },
      {
        title: 'Alternative per le lettere ambigue',
        text: 'س, ص o ث? ز, ذ, ض o ظ? Metti il cursore sulla parola e scegli la grafia giusta da un breve elenco, con un clic o con Alt+1…9.',
      },
      {
        title: 'Impara le tue correzioni',
        text: 'Correggi una parola una volta e Negar se ne ricorda, anche in base alla parola precedente. Le correzioni si possono cercare, eliminare ed esportare o importare come file JSON.',
      },
      {
        title: 'Testo di output modificabile',
        text: 'Modifica il testo persiano direttamente come in qualsiasi editor. Le tue modifiche restano mentre continui a scrivere in Finglish.',
      },
      {
        title: 'Cifre e punteggiatura persiane',
        text: 'I numeri diventano ۰–۹, la virgola, il punto e virgola e il punto interrogativo diventano ، ؛ ؟. Entrambe le opzioni si possono disattivare.',
      },
      {
        title: 'Tastiera persiana inclusa',
        text: 'Preferisci scrivere direttamente in persiano? La modalità tastiera offre una tastiera persiana su schermo, e anche la tastiera fisica scrive in persiano.',
      },
      {
        title: 'Copia e usa ovunque',
        text: 'Un clic (o Ctrl+Invio) copia testo Unicode pulito per WhatsApp, Telegram, e-mail, Word o social network.',
      },
    ],
  },
  offline: {
    download: 'Scarica il file HTML autonomo',
    h2: 'Usa Negar ovunque, anche senza Internet',
    intro:
      'Negar è progettato per funzionare offline. L’intero motore di conversione gira nel tuo browser: una volta che Negar è sul tuo dispositivo, funziona in aereo, in treno o dovunque manchi la connessione.',
    stepsHeading: 'Come funziona',
    steps: [
      'Apri negar.1irani.com una volta mentre sei online.',
      'Attendi un momento finché appare «Pronto offline». Tutti i file sono ora salvati sul tuo dispositivo.',
      'Facoltativo: installa Negar come app per avviarlo dalla schermata Home, dal menu Start o dal Dock in una finestra propria.',
      'Da quel momento Negar si apre anche senza Internet e la conversione avviene interamente sul tuo dispositivo.',
    ],
    platformsHeading: 'Installare Negar come app',
    platforms: [
      {
        name: 'Windows',
        text: 'In Edge o Chrome, fai clic su «Installa app» nella barra degli strumenti di Negar o sull’icona di installazione nella barra degli indirizzi. Negar comparirà nel menu Start.',
      },
      {
        name: 'macOS',
        text: 'In Chrome o Edge, usa «Installa app» come su Windows. In Safari (macOS Sonoma o successivo): File → Aggiungi al Dock.',
      },
      {
        name: 'Android',
        text: 'In Chrome, apri il menu ⋮ e scegli «Installa app» o «Aggiungi a schermata Home».',
      },
      {
        name: 'iPhone e iPad',
        text: 'In Safari, tocca Condividi e scegli «Aggiungi alla schermata Home». Apri Negar una volta dalla schermata Home mentre sei online, così sarà pronto offline.',
      },
    ],
    note: 'La versione desktop autonoma è un unico file HTML. Aprilo con un doppio clic nel browser e usa Negar offline.',
  },
  privacy: {
    h2: 'Privacy: il tuo testo resta sul tuo dispositivo',
    intro: 'Negar non ha conversione lato server né account utente. È una scelta voluta.',
    items: [
      'Tutto ciò che scrivi viene convertito localmente nel tuo browser. Il tuo testo non viene mai inviato a un server.',
      'Negar non usa API esterne di conversione o traduzione. Il sito carica Google Tag Manager per le statistiche di visita.',
      'Le correzioni apprese e le impostazioni sono salvate solo nella memoria locale del browser, su questo dispositivo.',
      'Decidi tu: esporta le correzioni in un file, importale altrove o eliminale in qualsiasi momento.',
    ],
  },
  more: { h2: 'Altro su Negar', intro: 'Come funziona l’algoritmo, Negar come estensione del browser, precisione e velocità (pagine in inglese).' },
  faq: {
    h2: 'Domande frequenti',
    items: [
      {
        id: 'what-is-finglish',
        q: 'Che cos’è il Finglish (Pinglish)?',
        a: 'Il Finglish, detto anche Pinglish, è il persiano scritto con lettere latine, ad esempio `salam, chetori?` per سلام، چطوری؟. Molti lo usano su telefoni e computer senza layout di tastiera persiano. Non esiste uno standard fisso, quindi la stessa parola si scrive spesso in modi diversi.',
      },
      {
        id: 'convert',
        q: 'Come converto il Finglish in persiano?',
        a: 'Scrivi o incolla il testo in Finglish nel campo sinistro del convertitore. Il testo persiano appare subito a destra. Se una parola non è scritta come vuoi, cliccala e scegli un’alternativa o modificala direttamente. Poi premi «Copia» (o Ctrl+Invio) e incolla il testo dove ti serve.',
      },
      {
        id: 'spelling',
        q: 'Come fa Negar a conoscere la grafia giusta?',
        a: 'Il finglish omette le vocali brevi e non ha un’ortografia fissa, quindi una parola digitata può corrispondere a più parole persiane. Negar confronta ciò che scrivi con un dizionario di circa 27.000 parole e radici verbali persiane, controlla le parole vicine con circa 13.500 coppie di parole frequenti e applica la grammatica persiana, come le desinenze verbali e l’ezafe. Le altre opzioni restano a un clic.',
      },
      {
        id: 'accuracy',
        q: 'Negar è più preciso di un semplice traslitteratore finglish?',
        a: 'Sì. Una traslitterazione lettera per lettera non può sapere se `s` è س, ص o ث, né dove una parola ha bisogno di ا. Negar sceglie vere parole persiane dal dizionario e dal contesto, e impara dalle tue correzioni: più lo usi, meglio funziona.',
      },
      {
        id: 'offline',
        q: 'Negar funziona senza Internet?',
        a: 'Sì. Dopo aver aperto Negar una volta online, tutti i file necessari sono salvati sul tuo dispositivo. Il convertitore si apre e funziona anche offline, sia nel browser sia come app installata. La conversione in sé non richiede mai la rete.',
      },
      {
        id: 'windows',
        q: 'Posso installare Negar su Windows?',
        a: 'Sì. In Microsoft Edge o Google Chrome, fai clic su «Installa app» nella barra degli strumenti di Negar o sull’icona di installazione nella barra degli indirizzi. Negar si avvierà in una finestra propria dal menu Start o dalla barra delle applicazioni.',
      },
      {
        id: 'mobile',
        q: 'Negar funziona su Android e iPhone?',
        a: 'Sì. Negar funziona in qualsiasi browser mobile recente. Su Android, Chrome offre «Installa app»; su iPhone e iPad, Safari offre «Aggiungi alla schermata Home». Una volta installato e aperto online, funziona anche offline.',
      },
      {
        id: 'corrections',
        q: 'Negar salva le mie correzioni?',
        a: 'Sì. Quando modifichi una parola, Negar impara la nuova grafia e la usa automaticamente la volta successiva, per tutte le varianti in Finglish di quella parola. Le correzioni sono salvate nel browser su questo dispositivo. In «Correzioni» puoi cercarle, eliminarle, esportarle e importarle.',
      },
      {
        id: 'privacy',
        q: 'Il mio testo viene inviato a un server esterno?',
        a: 'No. La conversione avviene interamente nel tuo browser. Negar non usa API esterne, e né il testo né le correzioni vengono trasmessi.',
      },
      {
        id: 'zwnj',
        q: 'Che cos’è lo ZWNJ (نیم‌فاصله)?',
        a: 'Lo ZWNJ (zero-width non-joiner), in persiano نیم‌فاصله, è un carattere invisibile che separa parti di una parola senza uno spazio intero, come in می‌روم o کتاب‌ها. Negar lo inserisce automaticamente dove l’ortografia persiana lo richiede. Nel campo persiano, Maiusc+Spazio ne inserisce uno a mano.',
      },
      {
        id: 'free',
        q: 'Negar è gratuito?',
        a: 'Sì. Negar è gratuito, non richiede registrazione e non mostra pubblicità. È software libero con licenza MIT.',
      },
    ],
  },
  footer: {
    avaNegar: 'Ava Negar: trascrizione vocale in persiano',
    madeBy: 'Sviluppato da',
    source: 'Codice sorgente su GitHub',
    license: 'Software libero (MIT)',
    top: 'Torna al convertitore',
  },
  hub: {
    name: 'Italiano',
    text: 'Converti il Finglish (Pinglish) in persiano: gratis, privato e offline.',
    cta: 'Apri in italiano',
  },
};
