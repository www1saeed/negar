import type { SiteContent } from '../types';

export const fr: SiteContent = {
  lang: 'fr',
  ogLocale: 'fr_FR',
  title: 'Convertir le Finglish en persan – hors ligne et gratuit | Negar',
  description:
    'Écrivez le persan en lettres latines et obtenez aussitôt un texte persan correct grâce à un dictionnaire de 27 000 mots. Gratuit, hors ligne et apprend vos corrections.',
  skipToTool: 'Aller au convertisseur',
  nav: { label: 'Sections de la page', tool: 'Convertisseur', features: 'Fonctions', offline: 'Hors ligne', privacy: 'Confidentialité', more: 'Plus', faq: 'FAQ' },
  languages: 'Langues',
  hero: {
    h1: 'Negar – convertisseur Finglish vers persan',
    alt: 'نگار – تبدیل فینگلیش به فارسی',
    lead:
      'Écrivez le persan comme dans vos messages – en lettres latines, ce qu’on appelle le Finglish ou Pinglish. Negar le transforme pendant la frappe en écriture persane (farsi) correcte, avec les demi-espaces et la ponctuation persane.',
    benefits: ['Gratuit', 'Dictionnaire de 27 000 mots', 'Sans inscription', 'Sans API externe', 'Fonctionne hors ligne', 'Apprend vos corrections', 'Respecte la vie privée'],
    cta: 'Commencer à écrire',
    ctaOffline: 'Utiliser hors ligne',
  },
  tool: {
    heading: 'Convertisseur Finglish vers persan',
    loading: 'Chargement du convertisseur …',
    noscript:
      'Le convertisseur en direct nécessite JavaScript. Veuillez l’activer : tout s’exécute localement sur votre appareil, rien n’est envoyé à un serveur.',
  },
  examples: {
    h2: 'Exemples : du Finglish au persan',
    intro: 'Quelques phrases telles que Negar les convertit – produites par le même moteur que le convertisseur ci-dessus :',
    colIn: 'Finglish / Pinglish',
    colOut: 'Persan (farsi)',
  },
  features: {
    h2: 'Ce que Negar fait pour vous',
    intro:
      'Negar ne se contente pas d’une translittération lettre par lettre. Il connaît les mots courants, la conjugaison et les règles d’orthographe persanes, et s’adapte à votre façon d’écrire.',
    items: [
      {
        title: 'Conversion en direct',
        text: 'Le texte persan apparaît pendant que vous tapez – sans bouton à presser ni attente d’un serveur.',
      },
      {
        title: 'Grand dictionnaire persan',
        text: 'Environ 27 000 mots et radicaux verbaux persans déterminent la graphie : `daneshgah` devient دانشگاه et `bimarestan` devient بیمارستان, au lieu d’une conversion lettre par lettre. Les mots absents du dictionnaire sont toujours écrits selon les règles.',
      },
      {
        title: 'Comprend le contexte',
        text: 'Negar regarde les mots voisins : environ 13 500 paires de mots fréquentes et les règles de l’ezafe choisissent la bonne lecture – `daste rast` → دست راست, `raise jomhur` → رئیس جمهور, `nane barbari` → نان بربری.',
      },
      {
        title: 'Toutes les graphies du Finglish',
        text: '`mirawam`, `mi rawam`, `mi-rawam` et `miravam` donnent tous می‌روم. Avec ou sans espaces et traits d’union, avec `kh` ou `x`, `gh` ou `q` : Negar comprend les variantes courantes.',
      },
      {
        title: 'Orthographe persane correcte',
        text: 'ی et ک persans au lieu des lettres arabes, آ en début de mot, terminaisons possessives et verbales, ezafe et formes familières comme `mibinamet` → می‌بینمت.',
      },
      {
        title: 'Demi-espaces (ZWNJ, نیم‌فاصله)',
        text: 'Les verbes en می‌ et نمی‌, les pluriels en ‌ها et le passé composé en ‌است reçoivent automatiquement un antiliant sans chasse. Vous pouvez les rendre visibles.',
      },
      {
        title: 'Alternatives pour les lettres ambiguës',
        text: 'س, ص ou ث ? ز, ذ, ض ou ظ ? Placez le curseur sur le mot et choisissez la bonne graphie dans une courte liste – par clic ou avec Alt+1…9.',
      },
      {
        title: 'Apprend vos corrections',
        text: 'Corrigez un mot une fois et Negar s’en souvient – même selon le mot précédent. Les corrections peuvent être recherchées, supprimées, exportées et importées en JSON.',
      },
      {
        title: 'Texte de sortie modifiable',
        text: 'Modifiez le texte persan directement, comme dans n’importe quel éditeur. Vos changements restent en place pendant que vous continuez à taper.',
      },
      {
        title: 'Chiffres et ponctuation persans',
        text: 'Les nombres deviennent ۰–۹, la virgule, le point-virgule et le point d’interrogation deviennent ، ؛ ؟. Les deux sont désactivables.',
      },
      {
        title: 'Clavier persan intégré',
        text: 'Vous préférez taper directement en persan ? Le mode clavier propose un clavier persan à l’écran, et votre clavier physique tape aussi en persan.',
      },
      {
        title: 'Copier et réutiliser partout',
        text: 'Un clic (ou Ctrl+Entrée) copie un texte Unicode propre pour WhatsApp, Telegram, l’e-mail, Word ou les réseaux sociaux.',
      },
    ],
  },
  offline: {
    download: 'Télécharger le fichier HTML autonome',
    h2: 'Negar partout – même sans Internet',
    intro:
      'Negar est conçu pour fonctionner hors ligne. Tout le moteur de conversion s’exécute dans votre navigateur : une fois Negar sur votre appareil, il fonctionne dans l’avion, le train ou partout où la connexion manque.',
    stepsHeading: 'Comment ça marche',
    steps: [
      'Ouvrez negar.1irani.com une fois en étant connecté.',
      'Patientez un instant jusqu’à ce que « Prêt hors ligne » s’affiche. Tous les fichiers sont alors enregistrés sur votre appareil.',
      'Facultatif : installez Negar comme application pour le lancer depuis l’écran d’accueil, le menu Démarrer ou le Dock, dans sa propre fenêtre.',
      'Ensuite, Negar s’ouvre aussi sans Internet – la conversion se fait entièrement sur votre appareil.',
    ],
    platformsHeading: 'Installer Negar comme application',
    platforms: [
      {
        name: 'Windows',
        text: 'Dans Edge ou Chrome, cliquez sur « Installer l’app » dans la barre d’outils de Negar ou sur l’icône d’installation de la barre d’adresse. Negar apparaît alors dans le menu Démarrer.',
      },
      {
        name: 'macOS',
        text: 'Dans Chrome ou Edge, utilisez « Installer l’app » comme sous Windows. Dans Safari (macOS Sonoma ou plus récent) : Fichier → Ajouter au Dock.',
      },
      {
        name: 'Android',
        text: 'Dans Chrome, ouvrez le menu ⋮ et choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».',
      },
      {
        name: 'iPhone et iPad',
        text: 'Dans Safari, touchez Partager puis « Sur l’écran d’accueil ». Ouvrez Negar une fois depuis l’écran d’accueil avec une connexion pour qu’il soit prêt hors ligne.',
      },
    ],
    note: 'La version de bureau autonome tient dans un seul fichier HTML. Double-cliquez sur le fichier pour l’ouvrir dans votre navigateur et utiliser Negar hors ligne.',
  },
  privacy: {
    h2: 'Confidentialité : votre texte reste sur votre appareil',
    intro: 'Negar n’a ni conversion côté serveur ni comptes utilisateur. C’est un choix délibéré.',
    items: [
      'Tout ce que vous tapez est converti localement dans votre navigateur. Votre texte n’est jamais envoyé à un serveur.',
      'Negar n’utilise aucune API externe de conversion ou de traduction. Le site charge Google Tag Manager pour mesurer son audience.',
      'Les corrections apprises et vos réglages sont stockés uniquement dans le stockage local de votre navigateur, sur cet appareil.',
      'Vous gardez la main : exportez vos corrections dans un fichier, importez-les ailleurs ou supprimez-les à tout moment.',
    ],
  },
  more: { h2: 'En savoir plus', intro: 'Comment fonctionne l’algorithme, Negar comme extension de navigateur, sa précision et sa vitesse (pages en anglais).' },
  faq: {
    h2: 'Questions fréquentes',
    items: [
      {
        id: 'what-is-finglish',
        q: 'Qu’est-ce que le Finglish (Pinglish) ?',
        a: 'Le Finglish, aussi appelé Pinglish, c’est du persan écrit en lettres latines – par exemple `salam, chetori?` pour سلام، چطوری؟. Beaucoup l’utilisent sur téléphone ou ordinateur sans disposition de clavier persane. Il n’existe pas de norme, un même mot s’écrit donc souvent de plusieurs façons.',
      },
      {
        id: 'convert',
        q: 'Comment convertir du Finglish en persan ?',
        a: 'Tapez ou collez votre texte Finglish dans le champ de gauche. Le texte persan apparaît aussitôt à droite. Si un mot ne vous convient pas, cliquez dessus et choisissez une alternative ou modifiez-le directement. Cliquez ensuite sur « Copier » (ou Ctrl+Entrée) et collez le texte où vous voulez.',
      },
      {
        id: 'spelling',
        q: 'Comment Negar connaît-il la bonne graphie ?',
        a: 'Le finglish omet les voyelles brèves et n’a pas d’orthographe fixe : un mot tapé peut donc correspondre à plusieurs mots persans. Negar compare la saisie à un dictionnaire d’environ 27 000 mots et radicaux verbaux persans, vérifie les mots voisins grâce à environ 13 500 paires de mots fréquentes et applique la grammaire persane, comme les terminaisons verbales et l’ezafe. Les autres candidats restent à un clic.',
      },
      {
        id: 'accuracy',
        q: 'Negar est-il plus précis qu’un simple translittérateur finglish ?',
        a: 'Oui. Une translittération lettre par lettre ne peut pas savoir si `s` est س, ص ou ث, ni où un mot a besoin d’un ا. Negar choisit de vrais mots persans d’après son dictionnaire et le contexte, et apprend de vos corrections – plus vous l’utilisez, meilleur il devient.',
      },
      {
        id: 'offline',
        q: 'Negar fonctionne-t-il sans Internet ?',
        a: 'Oui. Après une première ouverture en ligne, tous les fichiers nécessaires sont enregistrés sur votre appareil. Le convertisseur s’ouvre et fonctionne ensuite hors ligne – dans le navigateur comme en application installée. La conversion elle-même n’a jamais besoin du réseau.',
      },
      {
        id: 'windows',
        q: 'Puis-je installer Negar sous Windows ?',
        a: 'Oui. Dans Microsoft Edge ou Google Chrome, cliquez sur « Installer l’app » dans la barre d’outils de Negar ou sur l’icône d’installation de la barre d’adresse. Negar s’exécute alors dans sa propre fenêtre depuis le menu Démarrer ou la barre des tâches.',
      },
      {
        id: 'mobile',
        q: 'Negar fonctionne-t-il sur Android et iPhone ?',
        a: 'Oui. Negar fonctionne dans tout navigateur mobile récent. Sur Android, Chrome propose « Installer l’application » ; sur iPhone et iPad, Safari propose « Sur l’écran d’accueil ». Une fois installé et ouvert en ligne, il fonctionne aussi hors ligne.',
      },
      {
        id: 'corrections',
        q: 'Negar enregistre-t-il mes corrections ?',
        a: 'Oui. Quand vous modifiez un mot, Negar apprend la nouvelle graphie et l’utilise automatiquement la fois suivante – pour toutes les variantes Finglish de ce mot. Les corrections sont stockées dans votre navigateur, sur cet appareil. Dans « Corrections », vous pouvez les rechercher, les supprimer, les exporter et les importer.',
      },
      {
        id: 'privacy',
        q: 'Mon texte est-il envoyé à un serveur externe ?',
        a: 'Non. La conversion se fait entièrement dans votre navigateur. Negar n’utilise aucune API externe, et ni votre texte ni vos corrections ne sont transmis.',
      },
      {
        id: 'zwnj',
        q: 'Qu’est-ce que le ZWNJ (نیم‌فاصله) ?',
        a: 'Le ZWNJ (zero-width non-joiner, antiliant sans chasse), en persan نیم‌فاصله, est un caractère invisible qui sépare les parties d’un mot sans espace complète – comme dans می‌روم ou کتاب‌ها. Negar l’insère automatiquement là où l’orthographe persane l’exige. Dans le champ persan, Maj+Espace en insère un manuellement.',
      },
      {
        id: 'free',
        q: 'Negar est-il gratuit ?',
        a: 'Oui. Negar est gratuit, sans inscription et sans publicité. C’est un logiciel libre sous licence MIT.',
      },
    ],
  },
  footer: {
    avaNegar: 'Ava Negar : transcription vocale en persan',
    madeBy: 'Développé par',
    source: 'Code source sur GitHub',
    license: 'Logiciel libre (MIT)',
    top: 'Retour au convertisseur',
  },
  hub: {
    name: 'Français',
    text: 'Convertir le Finglish (Pinglish) en persan – gratuit, privé et hors ligne.',
    cta: 'Ouvrir en français',
  },
};
