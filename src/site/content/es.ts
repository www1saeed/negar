import type { SiteContent } from '../types';

export const es: SiteContent = {
  lang: 'es',
  ogLocale: 'es_ES',
  title: 'Convertir Finglish a persa – sin conexión y gratis | Negar',
  description:
    'Escribe persa con letras latinas y obtén al instante texto persa correcto gracias a un diccionario de 27 000 palabras. Gratis, sin conexión y aprende tus correcciones.',
  skipToTool: 'Ir al convertidor',
  nav: { label: 'Secciones de la página', tool: 'Convertidor', features: 'Funciones', offline: 'Sin conexión', privacy: 'Privacidad', more: 'Más', faq: 'Preguntas' },
  languages: 'Idiomas',
  hero: {
    h1: 'Negar – convertidor de Finglish a persa',
    alt: 'نگار – تبدیل فینگلیش به فارسی',
    lead:
      'Escribe persa como en tus mensajes: con letras latinas, lo que se llama Finglish o Pinglish. Negar lo convierte mientras escribes en escritura persa (farsi) correcta, con semiespacios y puntuación persa.',
    benefits: ['Gratis', 'Diccionario de 27 000 palabras', 'Sin registro', 'Sin API externa', 'Funciona sin conexión', 'Aprende tus correcciones', 'Respeta tu privacidad'],
    cta: 'Empezar a escribir',
    ctaOffline: 'Usar sin conexión',
  },
  tool: {
    heading: 'Convertidor de Finglish a persa',
    loading: 'Cargando el convertidor …',
    noscript:
      'El convertidor en vivo necesita JavaScript. Actívalo en tu navegador: todo se ejecuta localmente en tu dispositivo y no se envía nada a ningún servidor.',
  },
  examples: {
    h2: 'Ejemplos: de Finglish a persa',
    intro: 'Algunas frases tal como las convierte Negar, generadas con el mismo motor que usa el convertidor de arriba:',
    colIn: 'Finglish / Pinglish',
    colOut: 'Persa (farsi)',
  },
  features: {
    h2: 'Lo que Negar hace por ti',
    intro:
      'Negar es más que una transliteración letra por letra. Conoce palabras frecuentes, formas verbales y las reglas ortográficas del persa, y se adapta a tu manera de escribir.',
    items: [
      {
        title: 'Conversión en vivo',
        text: 'El texto persa aparece mientras escribes, sin pulsar ningún botón y sin esperar a un servidor.',
      },
      {
        title: 'Gran diccionario persa',
        text: 'Unas 27 000 palabras y raíces verbales persas deciden la grafía: `daneshgah` se convierte en دانشگاه y `bimarestan` en بیمارستان, en lugar de una conversión letra por letra. Las palabras que no están en el diccionario se siguen escribiendo por reglas.',
      },
      {
        title: 'Entiende el contexto',
        text: 'Negar mira las palabras vecinas: unos 13 500 pares de palabras frecuentes y las reglas de la ezafe eligen la lectura correcta: `daste rast` → دست راست, `raise jomhur` → رئیس جمهور, `nane barbari` → نان بربری.',
      },
      {
        title: 'Cualquier forma de escribir Finglish',
        text: '`mirawam`, `mi rawam`, `mi-rawam` y `miravam` se convierten en می‌روم. Con o sin espacios y guiones, con `kh` o `x`, `gh` o `q`: Negar entiende las variantes habituales.',
      },
      {
        title: 'Ortografía persa correcta',
        text: 'ی y ک persas en lugar de las letras árabes, آ al inicio de palabra, terminaciones posesivas y verbales, ezafe y formas coloquiales como `mibinamet` → می‌بینمت.',
      },
      {
        title: 'Semiespacios (ZWNJ, نیم‌فاصله)',
        text: 'Los verbos con می‌ y نمی‌, los plurales con ‌ها y el pretérito perfecto con ‌است reciben automáticamente un semiespacio. Puedes hacerlos visibles con un clic.',
      },
      {
        title: 'Alternativas para letras ambiguas',
        text: '¿س, ص o ث? ¿ز, ذ, ض o ظ? Coloca el cursor en la palabra y elige la grafía correcta de una lista breve, con un clic o con Alt+1…9.',
      },
      {
        title: 'Aprende tus correcciones',
        text: 'Corrige una palabra una vez y Negar la recuerda, incluso según la palabra anterior. Las correcciones se pueden buscar, borrar y exportar o importar como archivo JSON.',
      },
      {
        title: 'Resultado editable',
        text: 'Edita el texto persa directamente como en cualquier editor. Tus cambios se mantienen mientras sigues escribiendo en Finglish.',
      },
      {
        title: 'Cifras y puntuación persas',
        text: 'Los números pasan a ۰–۹ y la coma, el punto y coma y el signo de interrogación a ، ؛ ؟. Ambas opciones se pueden desactivar.',
      },
      {
        title: 'Teclado persa incluido',
        text: '¿Prefieres escribir directamente en persa? El modo teclado ofrece un teclado persa en pantalla, y tu teclado físico también escribe en persa.',
      },
      {
        title: 'Copiar y usar en cualquier sitio',
        text: 'Un clic (o Ctrl+Intro) copia texto Unicode limpio para WhatsApp, Telegram, correo, Word o redes sociales.',
      },
    ],
  },
  offline: {
    download: 'Descargar el archivo HTML independiente',
    h2: 'Usa Negar en cualquier lugar, incluso sin Internet',
    intro:
      'Negar está pensado para funcionar sin conexión. Todo el motor de conversión se ejecuta en tu navegador: una vez que Negar está en tu dispositivo, funciona en el avión, en el tren o donde se pierda la conexión.',
    stepsHeading: 'Cómo funciona',
    steps: [
      'Abre negar.1irani.com una vez con conexión a Internet.',
      'Espera un momento hasta que aparezca «Listo sin conexión». Todos los archivos quedan guardados en tu dispositivo.',
      'Opcional: instala Negar como aplicación para abrirlo desde la pantalla de inicio, el menú Inicio o el Dock en su propia ventana.',
      'A partir de entonces Negar se abre también sin Internet y la conversión se realiza por completo en tu dispositivo.',
    ],
    platformsHeading: 'Instalar Negar como aplicación',
    platforms: [
      {
        name: 'Windows',
        text: 'En Edge o Chrome, haz clic en «Instalar app» en la barra de herramientas de Negar o en el icono de instalación de la barra de direcciones. Negar aparecerá en el menú Inicio.',
      },
      {
        name: 'macOS',
        text: 'En Chrome o Edge, usa «Instalar app» como en Windows. En Safari (macOS Sonoma o posterior): Archivo → Añadir al Dock.',
      },
      {
        name: 'Android',
        text: 'En Chrome, abre el menú ⋮ y elige «Instalar aplicación» o «Añadir a pantalla de inicio».',
      },
      {
        name: 'iPhone y iPad',
        text: 'En Safari, toca Compartir y elige «Añadir a pantalla de inicio». Abre Negar una vez desde la pantalla de inicio con conexión para que quede listo sin conexión.',
      },
    ],
    note: 'La versión de escritorio independiente consta de un solo archivo HTML. Ábrelo con doble clic en el navegador y usa Negar sin conexión.',
  },
  privacy: {
    h2: 'Privacidad: tu texto se queda en tu dispositivo',
    intro: 'Negar no tiene conversión en el servidor ni cuentas de usuario. Es una decisión deliberada.',
    items: [
      'Todo lo que escribes se convierte localmente en tu navegador. Tu texto nunca se envía a un servidor.',
      'Negar no usa ninguna API externa de conversión o traducción. El sitio web carga Google Tag Manager para la analítica web.',
      'Las correcciones aprendidas y tus ajustes se guardan solo en el almacenamiento local de tu navegador, en este dispositivo.',
      'Tú decides: exporta tus correcciones a un archivo, impórtalas en otro lugar o bórralas cuando quieras.',
    ],
  },
  more: { h2: 'Más sobre Negar', intro: 'Cómo funciona el algoritmo, Negar como extensión del navegador y su precisión y velocidad (páginas en inglés).' },
  faq: {
    h2: 'Preguntas frecuentes',
    items: [
      {
        id: 'what-is-finglish',
        q: '¿Qué es el Finglish (Pinglish)?',
        a: 'El Finglish, también llamado Pinglish, es persa escrito con letras latinas; por ejemplo `salam, chetori?` en lugar de سلام، چطوری؟. Mucha gente lo usa en móviles y ordenadores sin distribución de teclado persa. No hay un estándar fijo, así que una misma palabra suele escribirse de varias formas.',
      },
      {
        id: 'convert',
        q: '¿Cómo convierto Finglish a persa?',
        a: 'Escribe o pega tu texto en Finglish en el campo izquierdo del convertidor. El texto persa aparece al instante a la derecha. Si una palabra no está escrita como quieres, haz clic en ella y elige una alternativa o edítala directamente. Luego pulsa «Copiar» (o Ctrl+Intro) y pega el texto donde lo necesites.',
      },
      {
        id: 'spelling',
        q: '¿Cómo sabe Negar la grafía correcta?',
        a: 'El finglish omite las vocales breves y no tiene una ortografía fija, así que una palabra escrita puede encajar con varias palabras persas. Negar compara lo que escribes con un diccionario de unas 27 000 palabras y raíces verbales persas, comprueba las palabras vecinas con unos 13 500 pares de palabras frecuentes y aplica la gramática persa, como las terminaciones verbales y la ezafe. Las demás opciones quedan a un clic.',
      },
      {
        id: 'accuracy',
        q: '¿Es Negar más preciso que un simple transliterador de finglish?',
        a: 'Sí. Una transliteración letra por letra no puede saber si `s` es س, ص o ث, ni dónde una palabra necesita ا. Negar elige palabras persas reales a partir de su diccionario y del contexto, y aprende de tus correcciones: cuanto más lo usas, mejor funciona.',
      },
      {
        id: 'offline',
        q: '¿Negar funciona sin Internet?',
        a: 'Sí. Después de abrir Negar una vez con conexión, todos los archivos necesarios quedan guardados en tu dispositivo. El convertidor se abre y funciona también sin conexión, tanto en el navegador como instalado como aplicación. La conversión en sí nunca necesita red.',
      },
      {
        id: 'windows',
        q: '¿Puedo instalar Negar en Windows?',
        a: 'Sí. En Microsoft Edge o Google Chrome, haz clic en «Instalar app» en la barra de herramientas de Negar o en el icono de instalación de la barra de direcciones. Negar se ejecutará en su propia ventana desde el menú Inicio o la barra de tareas.',
      },
      {
        id: 'mobile',
        q: '¿Negar funciona en Android y iPhone?',
        a: 'Sí. Negar funciona en cualquier navegador móvil actual. En Android, Chrome ofrece «Instalar aplicación»; en iPhone y iPad, Safari ofrece «Añadir a pantalla de inicio». Una vez instalado y abierto con conexión, funciona también sin ella.',
      },
      {
        id: 'corrections',
        q: '¿Negar guarda mis correcciones?',
        a: 'Sí. Cuando cambias una palabra, Negar aprende la nueva grafía y la usa automáticamente la próxima vez, para todas las variantes en Finglish de esa palabra. Las correcciones se guardan en tu navegador, en este dispositivo. En «Correcciones» puedes buscarlas, borrarlas, exportarlas e importarlas.',
      },
      {
        id: 'privacy',
        q: '¿Se envía mi texto a un servidor externo?',
        a: 'No. La conversión se realiza por completo en tu navegador. Negar no usa ninguna API externa, y ni tu texto ni tus correcciones se transmiten.',
      },
      {
        id: 'zwnj',
        q: '¿Qué es el ZWNJ (نیم‌فاصله)?',
        a: 'El ZWNJ (zero-width non-joiner), en persa نیم‌فاصله, es un carácter invisible que separa partes de una palabra sin un espacio completo, como en می‌روم o کتاب‌ها. Negar lo inserta automáticamente donde la ortografía persa lo exige. En el campo persa, Mayús+Espacio inserta uno a mano.',
      },
      {
        id: 'free',
        q: '¿Negar es gratis?',
        a: 'Sí. Negar es gratuito, no requiere registro y no muestra publicidad. Es software libre con licencia MIT.',
      },
    ],
  },
  footer: {
    avaNegar: 'Ava Negar: transcripción de voz en persa',
    madeBy: 'Desarrollado por',
    source: 'Código fuente en GitHub',
    license: 'Software libre (MIT)',
    top: 'Volver al convertidor',
  },
  hub: {
    name: 'Español',
    text: 'Convierte Finglish (Pinglish) a persa: gratis, privado y sin conexión.',
    cta: 'Abrir en español',
  },
};
