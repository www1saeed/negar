/** UI-Texte & Anleitung in 6 Sprachen. Neue Sprache: Eintrag in LANGS + DICT ergänzen. */

export const APP_NAME = 'Negar';
export const APP_NAME_FA = 'نگار';
export const AUTHOR = { name: 'Saeed Hatami', url: 'https://1saeed.com' };
export const REPO_URL = 'https://github.com/www1saeed/negar';

export type Lang = 'fa' | 'en' | 'de' | 'fr' | 'es' | 'it';

export const LANGS: { code: Lang; label: string; dir: 'rtl' | 'ltr' }[] = [
  { code: 'fa', label: 'فارسی', dir: 'rtl' },
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'de', label: 'Deutsch', dir: 'ltr' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
  { code: 'es', label: 'Español', dir: 'ltr' },
  { code: 'it', label: 'Italiano', dir: 'ltr' },
];

export function detectLang(): Lang {
  const prefs = typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : [];
  for (const p of prefs) {
    const code = p.slice(0, 2).toLowerCase();
    if (LANGS.some((l) => l.code === code)) return code as Lang;
  }
  return 'en';
}

export interface GuideSection {
  title: string;
  items: string[];
}

export interface Dict {
  tagline: string;
  language: string;
  showZwnj: string;
  persianDigits: string;
  astLabel: string;
  fontSize: string;
  corrections: (n: number) => string;
  help: string;
  developedBy: string;
  inputTitle: string;
  clear: string;
  inputPlaceholder: string;
  words: (n: number) => string;
  manual: (n: number) => string;
  copy: string;
  copied: string;
  copyError: string;
  candidatesEmpty: string;
  sourceTitle: string;
  source: { learned: string; lexicon: string; morph: string; rule: string; manual: string };
  latinTitle: string;
  resetTitle: string;
  sc: {
    copy: string;
    clear: string;
    pick: string;
    latin: string;
    reset: string;
    zwnjInsert: string;
    zwnjShow: string;
    corrections: string;
    help: string;
    backticks: string;
  };
  dlg: {
    title: (n: number) => string;
    search: string;
    exportJson: string;
    importJson: string;
    resetAll: string;
    confirmReset: (n: number) => string;
    imported: (n: number) => string;
    importFailed: (msg: string) => string;
    resetDone: string;
    noHits: string;
    empty: string;
    colKey: string;
    colContext: string;
    colPersian: string;
    colChanged: string;
    global: string;
    del: string;
    close: string;
  };
  guideTitle: string;
  guide: GuideSection[];
}

const examples = (arrow = '→') =>
  `\`mirawam\` ${arrow} می‌روم · \`ketabha\` ${arrow} کتاب‌ها · \`rafte ast\` ${arrow} رفته‌است`;

const en: Dict = {
  tagline: 'Pinglish → Persian',
  language: 'Language',
  showZwnj: 'Show ZWNJ (نیم‌فاصله)',
  persianDigits: 'Persian digits',
  astLabel: 'است:',
  fontSize: 'Font size',
  corrections: (n) => `Corrections (${n})`,
  help: 'Guide',
  developedBy: 'Developed by',
  inputTitle: 'Pinglish',
  clear: 'Clear',
  inputPlaceholder: 'e.g. salam, mirawam khune. ketabha ro rafte ast …',
  words: (n) => `${n} words`,
  manual: (n) => `${n} edited`,
  copy: 'Copy',
  copied: '✓ Copied',
  copyError: 'Error',
  candidatesEmpty: 'Put the cursor on a word to see alternatives.',
  sourceTitle: 'Pinglish source',
  source: { learned: 'learned', lexicon: 'lexicon', morph: 'morphology', rule: 'rule', manual: 'edited' },
  latinTitle: 'Keep this word in Latin letters and remember it (Alt+0)',
  resetTitle: 'Back to the automatic suggestion and forget the learned correction (Alt+R)',
  sc: {
    copy: 'copy',
    clear: 'clear',
    pick: 'pick alternative',
    latin: 'keep Latin',
    reset: 'reset word',
    zwnjInsert: 'insert ZWNJ',
    zwnjShow: 'show ZWNJ',
    corrections: 'corrections',
    help: 'guide',
    backticks: '`Text in backticks` stays unchanged',
  },
  dlg: {
    title: (n) => `Saved corrections (${n})`,
    search: 'Search (Pinglish or Persian) …',
    exportJson: 'Export JSON',
    importJson: 'Import JSON',
    resetAll: 'Reset all',
    confirmReset: (n) => `Delete all ${n} saved corrections? This cannot be undone.`,
    imported: (n) => `${n} entries imported.`,
    importFailed: (m) => `Import failed: ${m}`,
    resetDone: 'All corrections deleted.',
    noHits: 'No matches.',
    empty: 'No corrections yet. Edit a word in the Persian field or pick an alternative.',
    colKey: 'Pinglish key',
    colContext: 'Context (previous word)',
    colPersian: 'Persian',
    colChanged: 'Changed',
    global: 'global',
    del: 'Delete',
    close: 'Close',
  },
  guideTitle: 'How to use Negar',
  guide: [
    {
      title: 'Quick start',
      items: [
        'Type Pinglish (Persian in Latin letters) in the left field. The Persian text appears live on the right.',
        `Spaces, hyphens or writing words together all work: ${examples()}.`,
        'Press Copy (Ctrl+Enter) and paste into WhatsApp, e-mail or any other program.',
      ],
    },
    {
      title: 'Writing tips',
      items: [
        'kh → خ · gh/q → ق · sh → ش · ch → چ · zh → ژ · aa → آ/ا · oo/u → و · ee/i → ی · \' → ع',
        'Verbs with mi-/nemi- get a ZWNJ automatically (می‌روم, نمی‌دانم), as do plurals with -ha and perfect forms with ast.',
        'Numbers become Persian digits, and , ; ? become ، ؛ ؟.',
      ],
    },
    {
      title: 'Correcting & learning',
      items: [
        'Edit the Persian text on the right directly – your changes are kept while you keep typing on the left.',
        'Put the cursor on a word: the bar below shows alternatives (س/ص/ث, ز/ذ/ض/ظ …). Pick one with a click or Alt+1…9.',
        'Every correction is remembered permanently and used the next time you type the same word.',
        'ABC / Alt+0 keeps a word in Latin letters (e.g. WhatsApp). ↺ / Alt+R returns to the automatic suggestion.',
      ],
    },
    {
      title: 'ZWNJ (نیم‌فاصله)',
      items: [
        'Shift+Space in the Persian field inserts a ZWNJ.',
        'Alt+N makes ZWNJs visible as “·”. Copying always gives clean Unicode text.',
      ],
    },
    {
      title: 'Your data',
      items: [
        'Everything stays on your computer – no internet connection, no server.',
        'Under “Corrections” you can search, delete, export and import (JSON) your learned words.',
      ],
    },
  ],
};

const de: Dict = {
  tagline: 'Pinglish → Persisch',
  language: 'Sprache',
  showZwnj: 'نیم‌فاصله sichtbar',
  persianDigits: 'Persische Ziffern',
  astLabel: 'است:',
  fontSize: 'Schriftgröße',
  corrections: (n) => `Korrekturen (${n})`,
  help: 'Anleitung',
  developedBy: 'Entwickelt von',
  inputTitle: 'Pinglish',
  clear: 'Leeren',
  inputPlaceholder: 'z. B. salam, mirawam khune. ketabha ro rafte ast …',
  words: (n) => `${n} Wörter`,
  manual: (n) => `${n} manuell`,
  copy: 'Kopieren',
  copied: '✓ Kopiert',
  copyError: 'Fehler',
  candidatesEmpty: 'Cursor auf ein Wort setzen, um Alternativen zu sehen.',
  sourceTitle: 'Pinglish-Quelle',
  source: { learned: 'gelernt', lexicon: 'Lexikon', morph: 'Morphologie', rule: 'Regel', manual: 'manuell' },
  latinTitle: 'Wort in lateinischen Buchstaben lassen und merken (Alt+0)',
  resetTitle: 'Auf Auto-Vorschlag zurücksetzen und gelernte Korrektur vergessen (Alt+R)',
  sc: {
    copy: 'kopieren',
    clear: 'leeren',
    pick: 'Alternative wählen',
    latin: 'englisch lassen',
    reset: 'Wort zurücksetzen',
    zwnjInsert: 'نیم‌فاصله einfügen',
    zwnjShow: 'نیم‌فاصله anzeigen',
    corrections: 'Korrekturen',
    help: 'Anleitung',
    backticks: '`Text in Backticks` bleibt unverändert',
  },
  dlg: {
    title: (n) => `Gespeicherte Korrekturen (${n})`,
    search: 'Suchen (Pinglish oder Persisch) …',
    exportJson: 'Export JSON',
    importJson: 'Import JSON',
    resetAll: 'Alles zurücksetzen',
    confirmReset: (n) => `Alle ${n} gespeicherten Korrekturen löschen? Dies lässt sich nicht rückgängig machen.`,
    imported: (n) => `${n} Einträge importiert.`,
    importFailed: (m) => `Import fehlgeschlagen: ${m}`,
    resetDone: 'Alle Korrekturen gelöscht.',
    noHits: 'Keine Treffer.',
    empty: 'Noch keine Korrekturen. Bearbeite ein Wort im persischen Feld oder wähle eine Alternative.',
    colKey: 'Pinglish-Schlüssel',
    colContext: 'Kontext (Vorwort)',
    colPersian: 'Persisch',
    colChanged: 'Geändert',
    global: 'global',
    del: 'Löschen',
    close: 'Schließen',
  },
  guideTitle: 'So funktioniert Negar',
  guide: [
    {
      title: 'Schnellstart',
      items: [
        'Links Pinglish tippen (Persisch in lateinischen Buchstaben) – rechts erscheint sofort der persische Text.',
        `Leerzeichen, Bindestrich oder zusammengeschrieben – alles klappt: ${examples()}.`,
        'Auf „Kopieren“ (Strg+Enter) drücken und in WhatsApp, E-Mail oder ein anderes Programm einfügen.',
      ],
    },
    {
      title: 'Schreibtipps',
      items: [
        'kh → خ · gh/q → ق · sh → ش · ch → چ · zh → ژ · aa → آ/ا · oo/u → و · ee/i → ی · \' → ع',
        'Verben mit mi-/nemi- bekommen automatisch ein نیم‌فاصله (می‌روم, نمی‌دانم), ebenso Plural mit -ha und Perfekt mit ast.',
        'Zahlen werden zu persischen Ziffern, , ; ? zu ، ؛ ؟.',
      ],
    },
    {
      title: 'Korrigieren & Lernen',
      items: [
        'Den persischen Text rechts direkt bearbeiten – deine Änderungen bleiben erhalten, auch wenn du links weitertippst.',
        'Cursor auf ein Wort setzen: Unten erscheinen Alternativen (س/ص/ث, ز/ذ/ض/ظ …). Per Klick oder Alt+1…9 wählen.',
        'Jede Korrektur wird dauerhaft gespeichert und beim nächsten Mal automatisch verwendet.',
        'ABC / Alt+0 lässt ein Wort lateinisch (z. B. WhatsApp). ↺ / Alt+R setzt auf den Auto-Vorschlag zurück.',
      ],
    },
    {
      title: 'Halbleerzeichen (نیم‌فاصله)',
      items: [
        'Shift+Leertaste im persischen Feld fügt ein نیم‌فاصله ein.',
        'Alt+N zeigt نیم‌فاصله als „·“ an. Kopiert wird immer sauberer Unicode-Text.',
      ],
    },
    {
      title: 'Deine Daten',
      items: [
        'Alles bleibt auf deinem Computer – keine Internetverbindung, kein Server.',
        'Unter „Korrekturen“ kannst du gelernte Wörter suchen, löschen, exportieren und importieren (JSON).',
      ],
    },
  ],
};

const fa: Dict = {
  tagline: 'پینگلیش ← فارسی',
  language: 'زبان',
  showZwnj: 'نمایش نیم‌فاصله',
  persianDigits: 'اعداد فارسی',
  astLabel: 'است:',
  fontSize: 'اندازهٔ قلم',
  corrections: (n) => `اصلاحیه‌ها (${n.toLocaleString('fa-IR')})`,
  help: 'راهنما',
  developedBy: 'توسعه‌دهنده:',
  inputTitle: 'پینگلیش',
  clear: 'پاک کردن',
  inputPlaceholder: 'مثلاً: salam, mirawam khune. ketabha ro rafte ast …',
  words: (n) => `${n.toLocaleString('fa-IR')} واژه`,
  manual: (n) => `${n.toLocaleString('fa-IR')} ویرایش دستی`,
  copy: 'کپی',
  copied: '✓ کپی شد',
  copyError: 'خطا',
  candidatesEmpty: 'برای دیدن گزینه‌های دیگر، مکان‌نما را روی یک واژه بگذارید.',
  sourceTitle: 'متن پینگلیش',
  source: { learned: 'آموخته', lexicon: 'واژه‌نامه', morph: 'ساخت‌واژه', rule: 'قاعده', manual: 'دستی' },
  latinTitle: 'این واژه با حروف لاتین بماند و به خاطر سپرده شود (Alt+0)',
  resetTitle: 'بازگشت به پیشنهاد خودکار و فراموش کردن اصلاحیه (Alt+R)',
  sc: {
    copy: 'کپی',
    clear: 'پاک کردن',
    pick: 'انتخاب گزینه',
    latin: 'لاتین بماند',
    reset: 'بازگرداندن واژه',
    zwnjInsert: 'درج نیم‌فاصله',
    zwnjShow: 'نمایش نیم‌فاصله',
    corrections: 'اصلاحیه‌ها',
    help: 'راهنما',
    backticks: 'متنِ میان `بک‌تیک` بدون تغییر می‌ماند',
  },
  dlg: {
    title: (n) => `اصلاحیه‌های ذخیره‌شده (${n.toLocaleString('fa-IR')})`,
    search: 'جست‌وجو (پینگلیش یا فارسی) …',
    exportJson: 'برون‌بری JSON',
    importJson: 'درون‌ریزی JSON',
    resetAll: 'حذف همه',
    confirmReset: (n) => `همهٔ ${n.toLocaleString('fa-IR')} اصلاحیه حذف شوند؟ این کار برگشت‌پذیر نیست.`,
    imported: (n) => `${n.toLocaleString('fa-IR')} مورد درون‌ریزی شد.`,
    importFailed: (m) => `درون‌ریزی ناموفق بود: ${m}`,
    resetDone: 'همهٔ اصلاحیه‌ها حذف شدند.',
    noHits: 'موردی یافت نشد.',
    empty: 'هنوز اصلاحیه‌ای نیست. یک واژه را در بخش فارسی ویرایش کنید یا گزینهٔ دیگری برگزینید.',
    colKey: 'کلید پینگلیش',
    colContext: 'بافت (واژهٔ پیشین)',
    colPersian: 'فارسی',
    colChanged: 'تاریخ تغییر',
    global: 'همه‌جا',
    del: 'حذف',
    close: 'بستن',
  },
  guideTitle: 'راهنمای نگار',
  guide: [
    {
      title: 'شروع سریع',
      items: [
        'در بخش چپ پینگلیش (فارسی با حروف لاتین) بنویسید؛ متن فارسی همزمان در سمت راست نمایش داده می‌شود.',
        `با فاصله، خط تیره یا سرهم – همه درست کار می‌کند: ${examples('←')}.`,
        'دکمهٔ «کپی» (Ctrl+Enter) را بزنید و متن را در واتس‌اپ، ایمیل یا هر برنامهٔ دیگری بچسبانید.',
      ],
    },
    {
      title: 'نکته‌های نوشتن',
      items: [
        'kh ← خ · gh/q ← ق · sh ← ش · ch ← چ · zh ← ژ · aa ← آ/ا · oo/u ← و · ee/i ← ی · \' ← ع',
        'فعل‌های دارای mi-/nemi- خودکار نیم‌فاصله می‌گیرند (می‌روم، نمی‌دانم)؛ همچنین جمع با -ha و ماضی نقلی با ast.',
        'عددها به رقم فارسی و , ; ? به ، ؛ ؟ تبدیل می‌شوند.',
      ],
    },
    {
      title: 'ویرایش و یادگیری',
      items: [
        'متن فارسی را مستقیم در سمت راست ویرایش کنید – تغییرات شما حتی با ادامهٔ تایپ در سمت چپ حفظ می‌شوند.',
        'مکان‌نما را روی یک واژه بگذارید تا گزینه‌های دیگر (س/ص/ث، ز/ذ/ض/ظ …) نمایش داده شوند؛ با کلیک یا Alt+1…9 انتخاب کنید.',
        'هر اصلاحیه برای همیشه ذخیره می‌شود و دفعهٔ بعد خودکار به کار می‌رود.',
        'ABC / Alt+0 واژه را لاتین نگه می‌دارد (مثلاً WhatsApp). ↺ / Alt+R به پیشنهاد خودکار برمی‌گرداند.',
      ],
    },
    {
      title: 'نیم‌فاصله',
      items: [
        'Shift+Space در بخش فارسی نیم‌فاصله درج می‌کند.',
        'Alt+N نیم‌فاصله‌ها را با «·» نمایش می‌دهد؛ کپی همیشه متن یونی‌کد تمیز می‌دهد.',
      ],
    },
    {
      title: 'داده‌های شما',
      items: [
        'همه‌چیز روی رایانهٔ خودتان می‌ماند – بدون اینترنت و بدون سرور.',
        'در «اصلاحیه‌ها» می‌توانید واژه‌های آموخته را جست‌وجو، حذف، برون‌بری و درون‌ریزی (JSON) کنید.',
      ],
    },
  ],
};

const fr: Dict = {
  tagline: 'Pinglish → persan',
  language: 'Langue',
  showZwnj: 'Afficher le ZWNJ (نیم‌فاصله)',
  persianDigits: 'Chiffres persans',
  astLabel: 'است :',
  fontSize: 'Taille du texte',
  corrections: (n) => `Corrections (${n})`,
  help: 'Guide',
  developedBy: 'Développé par',
  inputTitle: 'Pinglish',
  clear: 'Effacer',
  inputPlaceholder: 'p. ex. salam, mirawam khune. ketabha ro rafte ast …',
  words: (n) => `${n} mots`,
  manual: (n) => `${n} modifiés`,
  copy: 'Copier',
  copied: '✓ Copié',
  copyError: 'Erreur',
  candidatesEmpty: 'Placez le curseur sur un mot pour voir les alternatives.',
  sourceTitle: 'Source pinglish',
  source: { learned: 'appris', lexicon: 'lexique', morph: 'morphologie', rule: 'règle', manual: 'modifié' },
  latinTitle: 'Garder ce mot en lettres latines et le mémoriser (Alt+0)',
  resetTitle: 'Revenir à la suggestion automatique et oublier la correction (Alt+R)',
  sc: {
    copy: 'copier',
    clear: 'effacer',
    pick: 'choisir une alternative',
    latin: 'garder en latin',
    reset: 'réinitialiser le mot',
    zwnjInsert: 'insérer un ZWNJ',
    zwnjShow: 'afficher les ZWNJ',
    corrections: 'corrections',
    help: 'guide',
    backticks: 'Le `texte entre backticks` reste inchangé',
  },
  dlg: {
    title: (n) => `Corrections enregistrées (${n})`,
    search: 'Rechercher (pinglish ou persan) …',
    exportJson: 'Exporter JSON',
    importJson: 'Importer JSON',
    resetAll: 'Tout supprimer',
    confirmReset: (n) => `Supprimer les ${n} corrections enregistrées ? Action irréversible.`,
    imported: (n) => `${n} entrées importées.`,
    importFailed: (m) => `Échec de l’import : ${m}`,
    resetDone: 'Toutes les corrections ont été supprimées.',
    noHits: 'Aucun résultat.',
    empty: 'Aucune correction pour l’instant. Modifiez un mot dans le champ persan ou choisissez une alternative.',
    colKey: 'Clé pinglish',
    colContext: 'Contexte (mot précédent)',
    colPersian: 'Persan',
    colChanged: 'Modifié',
    global: 'global',
    del: 'Supprimer',
    close: 'Fermer',
  },
  guideTitle: 'Utiliser Negar',
  guide: [
    {
      title: 'Démarrage rapide',
      items: [
        'Tapez du pinglish (persan en lettres latines) à gauche : le texte persan apparaît en direct à droite.',
        `Espaces, traits d’union ou mots attachés, tout fonctionne : ${examples()}.`,
        'Cliquez sur « Copier » (Ctrl+Entrée) et collez dans WhatsApp, un e-mail ou tout autre programme.',
      ],
    },
    {
      title: 'Conseils d’écriture',
      items: [
        'kh → خ · gh/q → ق · sh → ش · ch → چ · zh → ژ · aa → آ/ا · oo/u → و · ee/i → ی · \' → ع',
        'Les verbes en mi-/nemi- reçoivent automatiquement un ZWNJ (می‌روم, نمی‌دانم), tout comme les pluriels en -ha et le parfait avec ast.',
        'Les nombres deviennent des chiffres persans, et , ; ? deviennent ، ؛ ؟.',
      ],
    },
    {
      title: 'Corriger et apprendre',
      items: [
        'Modifiez directement le texte persan à droite – vos changements sont conservés même si vous continuez à taper à gauche.',
        'Placez le curseur sur un mot : la barre du bas propose des alternatives (س/ص/ث, ز/ذ/ض/ظ …). Choisissez d’un clic ou avec Alt+1…9.',
        'Chaque correction est mémorisée définitivement et réutilisée automatiquement.',
        'ABC / Alt+0 garde un mot en latin (p. ex. WhatsApp). ↺ / Alt+R revient à la suggestion automatique.',
      ],
    },
    {
      title: 'ZWNJ (نیم‌فاصله)',
      items: [
        'Maj+Espace dans le champ persan insère un ZWNJ.',
        'Alt+N affiche les ZWNJ sous forme de « · ». La copie donne toujours un texte Unicode propre.',
      ],
    },
    {
      title: 'Vos données',
      items: [
        'Tout reste sur votre ordinateur – sans connexion Internet ni serveur.',
        'Dans « Corrections », vous pouvez rechercher, supprimer, exporter et importer (JSON) les mots appris.',
      ],
    },
  ],
};

const es: Dict = {
  tagline: 'Pinglish → persa',
  language: 'Idioma',
  showZwnj: 'Mostrar ZWNJ (نیم‌فاصله)',
  persianDigits: 'Cifras persas',
  astLabel: 'است:',
  fontSize: 'Tamaño de letra',
  corrections: (n) => `Correcciones (${n})`,
  help: 'Guía',
  developedBy: 'Desarrollado por',
  inputTitle: 'Pinglish',
  clear: 'Borrar',
  inputPlaceholder: 'p. ej. salam, mirawam khune. ketabha ro rafte ast …',
  words: (n) => `${n} palabras`,
  manual: (n) => `${n} editadas`,
  copy: 'Copiar',
  copied: '✓ Copiado',
  copyError: 'Error',
  candidatesEmpty: 'Coloca el cursor sobre una palabra para ver alternativas.',
  sourceTitle: 'Fuente en pinglish',
  source: { learned: 'aprendido', lexicon: 'léxico', morph: 'morfología', rule: 'regla', manual: 'editado' },
  latinTitle: 'Mantener la palabra en letras latinas y recordarlo (Alt+0)',
  resetTitle: 'Volver a la sugerencia automática y olvidar la corrección (Alt+R)',
  sc: {
    copy: 'copiar',
    clear: 'borrar',
    pick: 'elegir alternativa',
    latin: 'mantener en latín',
    reset: 'restablecer palabra',
    zwnjInsert: 'insertar ZWNJ',
    zwnjShow: 'mostrar ZWNJ',
    corrections: 'correcciones',
    help: 'guía',
    backticks: 'El `texto entre backticks` no se modifica',
  },
  dlg: {
    title: (n) => `Correcciones guardadas (${n})`,
    search: 'Buscar (pinglish o persa) …',
    exportJson: 'Exportar JSON',
    importJson: 'Importar JSON',
    resetAll: 'Borrar todo',
    confirmReset: (n) => `¿Eliminar las ${n} correcciones guardadas? No se puede deshacer.`,
    imported: (n) => `${n} entradas importadas.`,
    importFailed: (m) => `Error al importar: ${m}`,
    resetDone: 'Todas las correcciones eliminadas.',
    noHits: 'Sin resultados.',
    empty: 'Aún no hay correcciones. Edita una palabra en el campo persa o elige una alternativa.',
    colKey: 'Clave pinglish',
    colContext: 'Contexto (palabra anterior)',
    colPersian: 'Persa',
    colChanged: 'Modificado',
    global: 'global',
    del: 'Eliminar',
    close: 'Cerrar',
  },
  guideTitle: 'Cómo usar Negar',
  guide: [
    {
      title: 'Inicio rápido',
      items: [
        'Escribe pinglish (persa con letras latinas) a la izquierda: el texto persa aparece al instante a la derecha.',
        `Con espacios, guiones o todo junto, todo funciona: ${examples()}.`,
        'Pulsa «Copiar» (Ctrl+Intro) y pega en WhatsApp, un correo o cualquier otro programa.',
      ],
    },
    {
      title: 'Consejos de escritura',
      items: [
        'kh → خ · gh/q → ق · sh → ش · ch → چ · zh → ژ · aa → آ/ا · oo/u → و · ee/i → ی · \' → ع',
        'Los verbos con mi-/nemi- reciben automáticamente un ZWNJ (می‌روم, نمی‌دانم), igual que los plurales con -ha y el perfecto con ast.',
        'Los números pasan a cifras persas y , ; ? a ، ؛ ؟.',
      ],
    },
    {
      title: 'Corregir y aprender',
      items: [
        'Edita directamente el texto persa a la derecha: tus cambios se conservan aunque sigas escribiendo a la izquierda.',
        'Coloca el cursor sobre una palabra: abajo aparecen alternativas (س/ص/ث, ز/ذ/ض/ظ …). Elige con un clic o Alt+1…9.',
        'Cada corrección se guarda para siempre y se usa automáticamente la próxima vez.',
        'ABC / Alt+0 mantiene una palabra en latín (p. ej. WhatsApp). ↺ / Alt+R vuelve a la sugerencia automática.',
      ],
    },
    {
      title: 'ZWNJ (نیم‌فاصله)',
      items: [
        'Mayús+Espacio en el campo persa inserta un ZWNJ.',
        'Alt+N muestra los ZWNJ como «·». Al copiar siempre obtienes texto Unicode limpio.',
      ],
    },
    {
      title: 'Tus datos',
      items: [
        'Todo se queda en tu ordenador: sin conexión a Internet ni servidor.',
        'En «Correcciones» puedes buscar, eliminar, exportar e importar (JSON) las palabras aprendidas.',
      ],
    },
  ],
};

const it: Dict = {
  tagline: 'Pinglish → persiano',
  language: 'Lingua',
  showZwnj: 'Mostra ZWNJ (نیم‌فاصله)',
  persianDigits: 'Cifre persiane',
  astLabel: 'است:',
  fontSize: 'Dimensione testo',
  corrections: (n) => `Correzioni (${n})`,
  help: 'Guida',
  developedBy: 'Sviluppato da',
  inputTitle: 'Pinglish',
  clear: 'Cancella',
  inputPlaceholder: 'es. salam, mirawam khune. ketabha ro rafte ast …',
  words: (n) => `${n} parole`,
  manual: (n) => `${n} modificate`,
  copy: 'Copia',
  copied: '✓ Copiato',
  copyError: 'Errore',
  candidatesEmpty: 'Metti il cursore su una parola per vedere le alternative.',
  sourceTitle: 'Sorgente pinglish',
  source: { learned: 'appreso', lexicon: 'lessico', morph: 'morfologia', rule: 'regola', manual: 'modificato' },
  latinTitle: 'Lascia la parola in lettere latine e ricordalo (Alt+0)',
  resetTitle: 'Torna al suggerimento automatico e dimentica la correzione (Alt+R)',
  sc: {
    copy: 'copia',
    clear: 'cancella',
    pick: 'scegli alternativa',
    latin: 'lascia in latino',
    reset: 'ripristina parola',
    zwnjInsert: 'inserisci ZWNJ',
    zwnjShow: 'mostra ZWNJ',
    corrections: 'correzioni',
    help: 'guida',
    backticks: 'Il `testo tra backtick` resta invariato',
  },
  dlg: {
    title: (n) => `Correzioni salvate (${n})`,
    search: 'Cerca (pinglish o persiano) …',
    exportJson: 'Esporta JSON',
    importJson: 'Importa JSON',
    resetAll: 'Elimina tutto',
    confirmReset: (n) => `Eliminare tutte le ${n} correzioni salvate? L’operazione è irreversibile.`,
    imported: (n) => `${n} voci importate.`,
    importFailed: (m) => `Importazione non riuscita: ${m}`,
    resetDone: 'Tutte le correzioni eliminate.',
    noHits: 'Nessun risultato.',
    empty: 'Ancora nessuna correzione. Modifica una parola nel campo persiano o scegli un’alternativa.',
    colKey: 'Chiave pinglish',
    colContext: 'Contesto (parola precedente)',
    colPersian: 'Persiano',
    colChanged: 'Modificato',
    global: 'globale',
    del: 'Elimina',
    close: 'Chiudi',
  },
  guideTitle: 'Come usare Negar',
  guide: [
    {
      title: 'Avvio rapido',
      items: [
        'Scrivi in pinglish (persiano in lettere latine) a sinistra: il testo persiano appare subito a destra.',
        `Con spazi, trattini o tutto attaccato, funziona sempre: ${examples()}.`,
        'Premi «Copia» (Ctrl+Invio) e incolla in WhatsApp, in un’e-mail o in qualsiasi altro programma.',
      ],
    },
    {
      title: 'Consigli di scrittura',
      items: [
        'kh → خ · gh/q → ق · sh → ش · ch → چ · zh → ژ · aa → آ/ا · oo/u → و · ee/i → ی · \' → ع',
        'I verbi con mi-/nemi- ricevono automaticamente uno ZWNJ (می‌روم, نمی‌دانم), così come i plurali in -ha e il passato prossimo con ast.',
        'I numeri diventano cifre persiane e , ; ? diventano ، ؛ ؟.',
      ],
    },
    {
      title: 'Correggere e imparare',
      items: [
        'Modifica direttamente il testo persiano a destra: le modifiche restano anche se continui a scrivere a sinistra.',
        'Metti il cursore su una parola: sotto compaiono le alternative (س/ص/ث, ز/ذ/ض/ظ …). Scegli con un clic o Alt+1…9.',
        'Ogni correzione viene salvata per sempre e riutilizzata automaticamente.',
        'ABC / Alt+0 lascia una parola in latino (es. WhatsApp). ↺ / Alt+R torna al suggerimento automatico.',
      ],
    },
    {
      title: 'ZWNJ (نیم‌فاصله)',
      items: [
        'Maiusc+Spazio nel campo persiano inserisce uno ZWNJ.',
        'Alt+N mostra gli ZWNJ come «·». La copia produce sempre testo Unicode pulito.',
      ],
    },
    {
      title: 'I tuoi dati',
      items: [
        'Tutto resta sul tuo computer: nessuna connessione Internet, nessun server.',
        'In «Correzioni» puoi cercare, eliminare, esportare e importare (JSON) le parole apprese.',
      ],
    },
  ],
};

export const DICT: Record<Lang, Dict> = { fa, en, de, fr, es, it };
