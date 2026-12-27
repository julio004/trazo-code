// Interface languages. The English text is the key, in app/index.html and in t(); this file holds the Spanish one.
// test/i18n.test.js fails if a text has no translation or a translation is no longer used.
export const ES = {
  // app/index.html
  'Trazo Code: read and create codes': 'Trazo Code: leer y crear códigos',
  'Reads Trazo and QR codes with the camera or from a picture, and creates codes to print or draw by hand. Works offline.': 'Lee códigos Trazo y QR con la cámara o desde una imagen, y crea códigos que se imprimen o se dibujan a mano. Funciona sin conexión.',
  'Install': 'Instalar',
  'Update': 'Actualizar',
  'Open camera': 'Abrir cámara',
  'Choose pictures': 'Elegir imágenes',
  'Flashlight': 'Linterna',
  'Close camera': 'Cerrar cámara',
  'Reads Trazo and QR codes. Use the camera, or choose one or more saved pictures.': 'Lee códigos Trazo y QR. Puedes usar la cámara, o elegir una o varias imágenes guardadas.',
  'Pictures are analysed on your device. They are not sent anywhere.': 'Las imágenes se analizan en tu dispositivo. No se envían a ningún sitio.',
  'What is Trazo Code?': '¿Qué es Trazo Code?',
  'Type of content': 'Tipo de contenido',
  'Text or link': 'Texto o enlace',
  'WiFi': 'WiFi',
  'Phone': 'Teléfono',
  'Network name': 'Nombre de la red',
  'Password': 'Contraseña',
  'Number with country code': 'Número con prefijo de país',
  '+1 202 555 0100': '+52 55 5555 0100',
  'Resistance': 'Resistencia',
  'Low': 'Ligera',
  'Medium, print': 'Media, impreso',
  'High, by hand': 'Alta, a mano',
  'Extreme': 'Extrema',
  'Shape': 'Forma',
  'Square': 'Cuadrado',
  'Strip of 6 rows': 'Tira de 6 filas',
  'Strip of 4 rows': 'Tira de 4 filas',
  'Protect with a password': 'Proteger con contraseña',
  'Password to open the code': 'Contraseña para abrir el código',
  'Suggest': 'Sugerir',
  'Write below where to read it': 'Escribir debajo dónde se lee',
  'Whoever finds it goes to': 'Quien lo encuentre entra en',
  'and reads it, without knowing what it is.': 'y lo lee, sin saber qué es.',
  'Share': 'Compartir',
  'Download PNG': 'Descargar PNG',
  'Download SVG': 'Descargar SVG',
  'Copy by hand': 'Copiar a mano',
  'Save': 'Guardar',
  'Saved': 'Guardados',
  'Delete all': 'Borrar todo',
  'What you read, and what you save when creating, appears here. It is only kept on this device.': 'Aquí aparece lo que leas y lo que guardes al crear. Solo se guarda en este dispositivo.',
  'Sections': 'Secciones',
  'Read': 'Leer',
  'Create': 'Crear',
  'Close': 'Cerrar',
  'This code has a password': 'Este código tiene contraseña',
  'Show password': 'Mostrar contraseña',
  'Open': 'Abrir',
  'View the code': 'Ver el código',
  'One stroke per square, centred and without touching its neighbour. Squares of 5 mm or more. When you finish, write': 'Un trazo por casilla, centrado y sin tocar al vecino. Casillas de 5 mm o más. Al terminar, escribe debajo',
  'underneath so that anyone knows where to read it.': 'para que cualquiera sepa dónde leerlo.',
  'Previous row': 'Fila anterior',
  'Next row': 'Fila siguiente',
  'Exit': 'Salir',
  'Delete all the codes saved on this device? They cannot be recovered.': '¿Borrar todos los códigos guardados en este dispositivo? No se pueden recuperar.',
  'Cancel': 'Cancelar',

  // app.js: what a code holds
  'WiFi network': 'Red WiFi',
  'Link': 'Enlace',
  'Call': 'Llamar',
  'Email': 'Correo',
  'Write an email': 'Escribir correo',
  'Location': 'Ubicación',
  'Open map': 'Abrir mapa',
  'Text': 'Texto',
  'Copied': 'Copiado',
  'Could not copy': 'No se pudo copiar',
  'Type the password.': 'Escribe la contraseña.',
  'Opening…': 'Abriendo…',
  'This browser cannot open it. Update it and try again.': 'Este navegador no puede abrirlo. Actualízalo e inténtalo de nuevo.',
  'The password is not correct.': 'La contraseña no es correcta.',
  '{0}. {1} code': '{0}. Código {1}',
  ', {0}': ' de {0}',
  ', opened with a password': ', abierto con contraseña',
  'Open network': 'Red abierta',
  'This link goes to {0}.': 'Este enlace va a {0}.',
  'The connection is not secure.': 'No es una conexión segura.',
  'Open it only if you trust the site.': 'Ábrelo solo si confías en el sitio.',
  'Open link': 'Abrir enlace',
  'Copy password': 'Copiar contraseña',
  'Copy all': 'Copiar todo',
  'Turn into Trazo': 'Convertir en Trazo',
  'Protected, {0} × {1}': 'Protegido, {0} × {1}',
  'Code with a password': 'Código con contraseña',
  '{0}, created {1}': '{0}, creado {1}',
  '{0}, read {1}': '{0}, leído {1}',
  'Delete {0}': 'Borrar {0}',

  // app.js: reading
  'The reader could not start. Close the app and open it again.': 'El lector no pudo arrancar. Cierra la app y vuelve a abrirla.',
  'The camera is blocked. Allow it in the browser settings, or choose a picture.': 'La cámara está bloqueada. Permítela en los ajustes del navegador, o elige una imagen.',
  'This device has no camera. Choose a picture.': 'Este dispositivo no tiene cámara. Elige una imagen.',
  'The camera could not be opened. Close other apps that use it, or choose a picture.': 'No se pudo abrir la cámara. Cierra otras apps que la usen, o elige una imagen.',
  'Frame the code. Move closer until the strokes look separate.': 'Encuadra el código. Acércate hasta que los trazos se vean separados.',
  'Camera closed.': 'Cámara cerrada.',
  'Reading picture {0} of {1}…': 'Leyendo imagen {0} de {1}…',
  'Reading…': 'Leyendo…',
  'It could not be opened. Try a JPG or PNG picture.': 'No se pudo abrir. Prueba con una imagen JPG o PNG.',
  'No code found. Try a closer photo, in focus and without glare.': 'No encontré ningún código. Prueba con una foto más cercana, enfocada y sin reflejos.',
  'Code with a password read.': 'Código con contraseña leído.',
  'Code read and saved.': 'Código leído y guardado.',
  '{0} codes read.': '{0} códigos leídos.',
  'The shared picture did not arrive. Choose it from here.': 'No se pudo recibir la imagen compartida. Elígela desde aquí.',

  // app.js: creating
  'low': 'ligera',
  'medium': 'media',
  'high': 'alta',
  'extreme': 'extrema',
  'It does not fit. Shorten the text, lower the resistance or choose the square shape.': 'No cabe. Acorta el texto, baja la resistencia o elige la forma cuadrada.',
  'It is short and could be guessed: use 12 characters or more.': 'Es corta y se podría adivinar: usa 12 caracteres o más.',
  'Send it some other way. If it is lost, the code cannot be opened.': 'Envíala por otro medio. Si se pierde, el código no se puede abrir.',
  'Type something to create the code.': 'Escribe algo para crear el código.',
  'Type a password or tap Suggest.': 'Escribe una contraseña o toca Sugerir.',
  'Encrypting…': 'Cifrando…',
  '{0} × {1}: {2} strokes, {3} resistance': '{0} × {1}: {2} trazos, resistencia {3}',
  ', with a password': ', con contraseña',
  'This browser cannot encrypt. Update it and try again.': 'Este navegador no puede cifrar. Actualízalo e inténtalo de nuevo.',
  'Code saved': 'Guardado',
  'Could not save': 'No se pudo guardar',
  'Row {0} of {1}': 'Fila {0} de {1}',
  'Finish': 'Terminar',
};

const KEY = 'trazo.idioma';
function choose() {
  try { const l = localStorage.getItem(KEY); if (l === 'es' || l === 'en') return l; } catch { /* storage is blocked */ }
  return navigator.language?.slice(0, 2) === 'es' ? 'es' : 'en'; // English, unless the browser itself is in Spanish
}
export const lang = typeof document === 'undefined' ? 'en' : choose();
/** Full tag for dates, keeping the person's region when it speaks this language. */
export const locale = typeof document === 'undefined' ? 'en' : navigator.languages?.find((l) => l.startsWith(lang)) ?? lang;

export const translator = (dict) => (text, ...values) => (lang === 'es' ? dict[text] ?? text : text).replace(/\{(\d)\}/g, (_, i) => values[i]);
export const t = translator(ES);

/** Translate what the page says. Runs once, before anything else is written on the page. */
export function translatePage(dict = ES) {
  document.documentElement.lang = lang;
  if (lang === 'en') return;
  const swap = (s) => { const k = s.trim(); return k in dict ? s.replace(k, () => dict[k]) : s; };
  document.title = swap(document.title);
  for (const [query, name] of [['meta[name=description]', 'content'], ['[aria-label]', 'aria-label'], ['[placeholder]', 'placeholder']]) {
    for (const e of document.querySelectorAll(query)) e.setAttribute(name, swap(e.getAttribute(name)));
  }
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) walk.currentNode.data = swap(walk.currentNode.data);
  const manifest = document.querySelector('link[rel=manifest]');
  if (manifest) manifest.href = '../manifest.es.webmanifest';
}

export function switchLanguage() {
  try { localStorage.setItem(KEY, lang === 'es' ? 'en' : 'es'); } catch { return; }
  location.reload();
}
