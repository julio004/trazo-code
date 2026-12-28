// Use cases: one page each, in Markdown, [English, Spanish]. Links that start with ~/ are pages of this site.
// Counts and percentages come from the encoder and from docs/data/, so they cannot go out of date.
import { readFileSync } from 'node:fs';
import QRCode from 'qrcode';
import { encode } from '../src/trazo.js';
import { RESULTS } from './content.js';

const LINK = 'https://trazocode.com';
const count = (text, level, height) => { const s = encode(text, { level, height }); return s.width * s.height; };
const qr = QRCode.create(LINK, { errorCorrectionLevel: 'M' }).modules.size;
const average = (name) => { const r = RESULTS.find(([en]) => en === name); return { trazo: `${r[2]}%`, qr: `${r[3]}%` }; };
const bench = (file, key) => {
  const { trials, scenarios } = JSON.parse(readFileSync(new URL(`../docs/data/bench-${file}.json`, import.meta.url), 'utf8')), { x, results } = scenarios[key];
  const share = (n) => `${Math.round((100 * n) / trials)}%`;
  return x.map((v, i) => ({ v, trazo: share(results[i].trazo), qr: share(results[i].qr) }));
};
const table = (head, rows) => [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n');

const bend = bench('a', 'bend'), stain = bench('b', 'stain'), hand = bench('c', 'hand'), small = bench('small', 'smallHand');
const cloth = average('Wavy cloth'), crumpled = average('Crumpled paper'), drawn = average('Drawn by hand');
/** Width of the code against the diameter of the cylinder, for a code that turns `v` degrees to each side. */
const wide = (v) => `${Math.round((100 * v * Math.PI) / 180)}%`;

export const USES = [
  {
    path: ['use-cases/draw-a-code-by-hand/', 'es/usos/dibujar-a-mano/'], img: 'hand', example: ['hello', 'hola'], level: 'M', pen: true,
    name: ['Draw a code by hand', 'Dibujar un código a mano'],
    title: ['Can you draw a QR code by hand? Yes, and an easier way', '¿Se puede dibujar un código QR a mano? Sí, y hay algo más fácil'],
    about: ['How to draw a QR code by hand on squared paper, why it often fails, and how to draw a Trazo Code instead: one pen stroke per square.', 'Cómo dibujar un código QR a mano en papel cuadriculado, por qué suele fallar, y cómo hacerlo con Trazo Code: un trazo de bolígrafo por casilla.'],
    alt: ['Simulated photo of a hand-drawn Trazo Code', 'Foto simulada de un Trazo Code dibujado a mano'],
    lead: ['You can draw a working QR code with a pen, but you have to fill in hundreds of small squares. A Trazo Code asks for one short stroke per square.', 'Un código QR dibujado con bolígrafo puede funcionar, pero hay que rellenar cientos de cuadritos. Un Trazo Code pide un trazo corto por casilla.'],
    body: [`
## How to draw a QR code by hand

1. Use the shortest link you can. The smallest QR code, 21 × 21 squares, holds up to 17 characters of a normal link, at the lowest level of error correction.
2. Create it with any QR generator and keep it on screen as a model.
3. On squared paper, draw the three big corner squares first. Each one is 7 squares wide.
4. Fill in the rest row by row, with dark ink and no gaps.
5. Leave 4 empty squares all around, and test it with your phone before you use it.

It is slow because every square counts: the QR code for \`${LINK}\` has ${qr} × ${qr} = ${qr * qr} squares, and about half of them must be filled in.

## How to draw a Trazo Code

The same link takes ${count(LINK, 'H')} strokes at the level recommended for drawing. A word such as \`hello\` takes ${count('hello', 'M')} at the medium level.

1. [Create the code](~/app/#crear) and choose the resistance **High, by hand**.
2. Tap **Copy by hand**. The app shows one row at a time.
3. Use squared paper with squares of 5 mm or more.
4. Make one stroke in the centre of each square: flat, rising, falling or upright. Do not touch the next one.
5. Write \`trazocode.com\` underneath, so that anyone knows where to read it.

There is nothing to fill in, and a forgotten or crooked stroke does not stop it from being read.

## How steady must your hand be?

These are simulated drawings, 6 cm wide, with a link or a short text. The error is how far the end of each stroke or the corner of each square lands from its place.

${table(['Error of the hand', 'Trazo read', 'QR read'], hand.slice(0, 4).map((r) => [`${r.v} mm`, r.trazo, r.qr]))}

Over all five levels of the test, Trazo was read ${drawn.trazo} of the time and QR ${drawn.qr}. So a careful drawing works far better than a fast one, with either code.

Size matters too. With an error of 0.4 mm, a Trazo ${small[0].v / 10} cm wide was read ${small[0].trazo} of the time, one of ${small[2].v / 10} cm ${small[2].trazo}, and one of ${small[3].v / 10} cm ${small[3].trazo}. If it fails, draw it bigger.

## Where it is useful

- Moving boxes, jars and folders, when there is no printer at hand.
- Whiteboards and notebooks, to leave a link next to your notes.
- Signs made on the spot, at a market or on a trail.

## When to use a QR code instead

Use a QR code if you can print it and it will lie flat, or if people must read it with the camera app of their phone. A Trazo Code needs the free reader at trazocode.com. It opens in the browser and there is nothing to install.
`, `
## Cómo dibujar un código QR a mano

1. Usa el enlace más corto que puedas. El QR más pequeño, de 21 × 21 cuadritos, guarda hasta 17 caracteres de un enlace normal, con el nivel más bajo de corrección de errores.
2. Créalo con cualquier generador de QR y déjalo en pantalla como modelo.
3. En papel cuadriculado, dibuja primero los tres cuadros grandes de las esquinas. Cada uno mide 7 cuadritos de lado.
4. Rellena el resto fila por fila, con tinta oscura y sin huecos.
5. Deja 4 cuadritos vacíos alrededor y pruébalo con tu celular antes de usarlo.

Es lento porque cada cuadrito cuenta: el QR de \`${LINK}\` tiene ${qr} × ${qr} = ${qr * qr} cuadritos, y hay que rellenar más o menos la mitad.

## Cómo dibujar un Trazo Code

El mismo enlace pide ${count(LINK, 'H')} trazos en el nivel recomendado para dibujar. Una palabra como \`hola\` pide ${count('hola', 'M')} en el nivel medio.

1. [Crea el código](~/app/#crear) y elige la resistencia **Alta, a mano**.
2. Toca **Copiar a mano**. La app enseña una fila a la vez.
3. Usa papel cuadriculado con casillas de 5 mm o más.
4. Haz un trazo en el centro de cada casilla: acostado, subiendo, bajando o de pie. No toques el de al lado.
5. Escribe \`trazocode.com\` debajo, para que cualquiera sepa dónde leerlo.

No hay nada que rellenar, y un trazo olvidado o chueco no impide leerlo.

## ¿Qué tan firme debe ser la mano?

Son dibujos simulados de 6 cm de lado, con un enlace o un texto corto. El error es cuánto se aparta de su sitio la punta de cada trazo o la esquina de cada cuadrito.

${table(['Error de la mano', 'Trazo leído', 'QR leído'], hand.slice(0, 4).map((r) => [`${r.v} mm`, r.trazo, r.qr]))}

En los cinco grados de la prueba, Trazo se leyó el ${drawn.trazo} de las veces y el QR el ${drawn.qr}. Es decir: con cualquiera de los dos, un dibujo cuidadoso funciona mucho mejor que uno rápido.

El tamaño también importa. Con un error de 0.4 mm, un Trazo de ${small[0].v / 10} cm se leyó el ${small[0].trazo} de las veces, uno de ${small[2].v / 10} cm el ${small[2].trazo} y uno de ${small[3].v / 10} cm el ${small[3].trazo}. Si falla, dibújalo más grande.

## Dónde sirve

- Cajas de mudanza, frascos y carpetas, cuando no hay impresora a la mano.
- Pizarras y cuadernos, para dejar un enlace junto a tus notas.
- Letreros hechos en el momento, en un mercado o en un sendero.

## Cuándo conviene más un QR

Usa un QR si puedes imprimirlo y va a quedar plano, o si la gente debe leerlo con la cámara de su celular. Un Trazo Code necesita el lector gratuito de trazocode.com. Se abre en el navegador y no hay que instalar nada.
`],
  },
  {
    path: ['use-cases/fabric-and-clothing/', 'es/usos/tela-y-ropa/'], img: 'cloth', example: ['Wash cold, dry flat', 'Lavar en frío'], level: 'H',
    name: ['Fabric and clothing', 'Ropa y tela'],
    title: ['QR codes on fabric and shirts: what fails and what helps', 'Código QR en tela y ropa: qué falla y qué ayuda'],
    about: ['Why a QR code on a shirt or a bag stops scanning when the fabric folds, how to place it well, and when a code made of strokes reads better.', 'Por qué un código QR en una playera o una bolsa deja de leerse cuando la tela se dobla, cómo colocarlo bien y cuándo conviene un código de trazos.'],
    alt: ['Simulated photo of a Trazo Code on wavy cloth', 'Foto simulada de un Trazo Code en tela con ondas'],
    lead: ['A QR code on a shirt works while the fabric is flat. Trazo Code is designed for the moment when it is not.', 'Un código QR en una playera funciona mientras la tela está plana. Trazo Code está pensado para cuando no lo está.'],
    body: [`
## Why a QR code on fabric fails

A QR reader finds three corner squares and assumes that everything between them is almost flat. When cloth hangs, folds or stretches, the squares in the middle are no longer where the reader looks for them. Error correction repairs some missing squares, but not a whole area that has moved.

## How to place a QR code on clothing

- Choose a spot that stays flat: the upper chest, a hang tag or a sewn label.
- Keep it small enough to fit between folds, but not tiny.
- Use dark ink on light cloth, and leave an empty margin around it.
- Keep the link short, so that the code has fewer and larger squares.
- Test it while someone wears the garment, not on a table.

## What changes with Trazo Code

There are no corners to find. Every stroke shows the reader where the next one is, so it can follow a wave in the cloth. In our simulated photos of wavy cloth, averaged over five levels from mild to extreme, Trazo was read ${cloth.trazo} of the time and QR ${cloth.qr}. Even the mildest waves in that test are clear waves. On smooth cloth a QR code usually reads well.

## How to put one on a garment

1. [Create the code](~/app/#crear) with the resistance **High, by hand**, which also suits soft surfaces.
2. Download the SVG file. It keeps its sharp edges at any size, so it suits screen printing, transfers and cutting machines.
3. Print it large. The strokes must look separate in the photo.
4. Keep the line that says \`trazocode.com\`. Without it, few people will know how to read it.
5. Make one sample, wear it and read it with several phones before you order more.

## Ideas

- Care instructions that fit inside the code and need no website.
- Bags, flags and banners, which move all the time.
- Team or event shirts with a short message.
- Name tags on uniforms or costumes. Do not put private data in them: anyone with a reader can read a code that has no password.

## What we do not know yet

We have not tested washing, stretch fabrics or embroidery, and the figures above are simulated, not taken from real garments. The format is still a draft and may change, so avoid large orders until version 1.0. If you make a sample, [send us a photo]({{repo}}/issues/new?template=photo.yml), above all if it fails.

## When to use a QR code instead

For a shop, a brand or a campaign, where strangers must scan it with their camera app, use a QR code on a flat label. Trazo Code suits people who already know where to read it, or who will follow the address written below.
`, `
## Por qué falla un QR en tela

Un lector de QR busca tres cuadros en las esquinas y supone que todo lo que hay entre ellos está casi plano. Cuando la tela cuelga, se dobla o se estira, los cuadritos del centro ya no están donde el lector los busca. La corrección de errores repara algunos cuadritos perdidos, pero no una zona entera que se movió.

## Cómo colocar un QR en la ropa

- Elige un lugar que quede plano: la parte alta del pecho, una etiqueta colgante o una etiqueta cosida.
- Que quepa entre los pliegues, pero sin ser diminuto.
- Usa tinta oscura sobre tela clara y deja un margen vacío alrededor.
- Usa un enlace corto, para que el código tenga menos cuadritos y más grandes.
- Pruébalo con la prenda puesta, no sobre una mesa.

## Qué cambia con Trazo Code

No hay esquinas que buscar. Cada trazo le indica al lector dónde está el siguiente, y así puede seguir una onda de la tela. En nuestras fotos simuladas de tela con ondas, promediando cinco grados de leve a extremo, Trazo se leyó el ${cloth.trazo} de las veces y el QR el ${cloth.qr}. Hasta las ondas más leves de esa prueba son ondas claras. En tela lisa, un QR suele leerse bien.

## Cómo ponerlo en una prenda

1. [Crea el código](~/app/#crear) con la resistencia **Alta, a mano**, que también conviene en superficies blandas.
2. Descarga el archivo SVG. Conserva los bordes nítidos a cualquier tamaño, así que sirve para serigrafía, transfer y máquinas de corte.
3. Imprímelo grande. Los trazos deben verse separados en la foto.
4. Conserva la línea que dice \`trazocode.com\`. Sin ella, poca gente sabrá cómo leerlo.
5. Haz una muestra, póntela y léela con varios celulares antes de pedir más.

## Ideas

- Instrucciones de lavado que caben dentro del código y no necesitan una página web.
- Bolsas, banderas y mantas, que se mueven todo el tiempo.
- Playeras de un equipo o un evento con un mensaje corto.
- Nombres en uniformes o disfraces. No pongas datos privados: cualquiera con un lector puede leer un código sin contraseña.

## Lo que todavía no sabemos

No hemos probado el lavado, las telas elásticas ni el bordado, y las cifras de arriba son simuladas, no de prendas reales. El formato todavía es un borrador y puede cambiar, así que evita pedidos grandes hasta la versión 1.0. Si haces una muestra, [mándanos una foto]({{repo}}/issues/new?template=photo.yml), sobre todo si falla.

## Cuándo conviene más un QR

Para una tienda, una marca o una campaña, donde personas desconocidas deben escanearlo con la cámara, usa un QR en una etiqueta plana. Trazo Code sirve para quien ya sabe dónde leerlo o seguirá la dirección escrita debajo.
`],
  },
  {
    path: ['use-cases/damaged-or-dirty-labels/', 'es/usos/etiquetas-danadas/'], img: 'stain', example: ['Shelf 4, box 12', 'Estante 4, caja 12'], level: 'H',
    name: ['Damaged or dirty labels', 'Etiquetas dañadas o sucias'],
    title: ['QR code not scanning? Causes, fixes and damaged labels', '¿El código QR no se lee? Causas, arreglos y etiquetas dañadas'],
    about: ['What to check when a QR code does not scan, how much damage it can take, and a code without corners for labels that get dirty or wrinkled.', 'Qué revisar cuando un código QR no se lee, cuánto daño aguanta, y un código sin esquinas para etiquetas que se ensucian o se arrugan.'],
    alt: ['Simulated photo of a crumpled Trazo Code with a dark stain', 'Foto simulada de un Trazo Code arrugado con una mancha oscura'],
    lead: ['First, how to rescue the QR code in front of you. Then, how to make labels that survive stains and wrinkles.', 'Primero, cómo rescatar el QR que tienes delante. Después, cómo hacer etiquetas que aguanten manchas y arrugas.'],
    body: [`
## Why a QR code does not scan

Try these in order:

1. **Clean the camera lens**, and the code too if you can.
2. **Move back, then closer.** Most phones cannot focus on something that is almost touching them.
3. **Avoid glare.** Tilt the phone or make some shade with your hand.
4. **Flatten the surface.** A wrinkle moves the squares away from where the reader expects them.
5. **Look at the three corner squares.** If one is covered or torn, many readers do not even see the code. Sometimes it is enough to redraw it with a dark pen.
6. **Check the margin.** Text or a dark edge right next to the code confuses the reader.
7. **Take a photo and try another reader.** Ours [reads QR codes too](~/app/?camera), also from saved pictures.

If it scans but the page does not open, the code is fine and the link is not. Many QR generators use a link of their own, which stops working when the plan ends.

## How much damage can a QR code take?

A QR code has four levels of error correction, which recover about 7%, 15%, 25% or 30% of its data. That is the theory for scattered damage. A stain on a corner can stop it with much less.

This is what happened in our simulated photos, with a dark stain of growing size:

${table(['Area covered', 'Trazo read', 'QR read'], stain.map((r) => [`${r.v}%`, r.trazo, r.qr]))}

On crumpled paper, averaged over five levels, Trazo was read ${crumpled.trazo} of the time and QR ${crumpled.qr}. A QR counted as read if any of three readers got it, at either of two levels.

## Why Trazo Code holds up

It has no corners, so there is no spot that ruins it when covered. Strokes under the stain are rebuilt from the others, and a 24-bit checksum rejects wrong readings instead of guessing.

It can also be repaired with a pen. Each mark is one stroke, so you can go over a faded label by hand.

## How to make a label that lasts

1. [Create the code](~/app/#crear) with the content inside: a shelf, a batch or a part number. Then it does not depend on any link.
2. Choose the resistance **High, by hand**, or **Extreme** for very bad conditions. More resistance means more strokes, so leave more room.
3. Print it as large as the label allows, in black on white.
4. Write the same data next to it in plain letters, in case nobody has a reader.

It suits workshops, warehouses, gardens and kitchens, where labels get wet, greasy or scratched.

## When to use a QR code instead

If your scanners or your software already read QR codes, keep them, print them at level H and replace them when they wear out. Trazo Code is a draft: its figures come from simulated photos, and industrial scanners do not read it.
`, `
## Por qué no se lee un código QR

Prueba en este orden:

1. **Limpia la lente de la cámara**, y también el código si puedes.
2. **Aléjate y luego acércate.** Casi ningún celular enfoca algo que está casi tocándolo.
3. **Evita los reflejos.** Inclina el celular o haz sombra con la mano.
4. **Aplana la superficie.** Una arruga mueve los cuadritos de donde el lector los espera.
5. **Mira los tres cuadros de las esquinas.** Si uno está tapado o roto, muchos lectores ni siquiera ven el código. A veces basta con repasarlo con un bolígrafo oscuro.
6. **Revisa el margen.** Un texto o un borde oscuro pegado al código confunde al lector.
7. **Toma una foto y prueba otro lector.** El nuestro [también lee códigos QR](~/app/?camera), incluso desde imágenes guardadas.

Si se lee pero la página no abre, el código está bien y el enlace no. Muchos generadores de QR usan un enlace propio, que deja de funcionar cuando termina el plan.

## ¿Cuánto daño aguanta un QR?

Un QR tiene cuatro niveles de corrección de errores, que recuperan cerca del 7%, 15%, 25% o 30% de sus datos. Esa es la teoría para daños repartidos. Una mancha en una esquina puede inutilizarlo con mucho menos.

Esto pasó en nuestras fotos simuladas, con una mancha oscura cada vez más grande:

${table(['Área tapada', 'Trazo leído', 'QR leído'], stain.map((r) => [`${r.v}%`, r.trazo, r.qr]))}

En papel arrugado, promediando cinco grados, Trazo se leyó el ${crumpled.trazo} de las veces y el QR el ${crumpled.qr}. El QR contó como leído si lo lograba cualquiera de tres lectores, en cualquiera de dos niveles.

## Por qué aguanta Trazo Code

No tiene esquinas, así que no hay un punto que lo arruine si se tapa. Los trazos que quedan bajo la mancha se reconstruyen con los demás, y una suma de control de 24 bits rechaza las lecturas equivocadas en vez de adivinar.

También se repara con un bolígrafo. Cada marca es un trazo, así que puedes repasar a mano una etiqueta gastada.

## Cómo hacer una etiqueta que dure

1. [Crea el código](~/app/#crear) con el contenido adentro: un estante, un lote o un número de pieza. Así no depende de ningún enlace.
2. Elige la resistencia **Alta, a mano**, o **Extrema** para condiciones muy malas. Más resistencia son más trazos, así que deja más espacio.
3. Imprímelo tan grande como permita la etiqueta, en negro sobre blanco.
4. Escribe al lado los mismos datos con letras normales, por si nadie tiene un lector.

Sirve en talleres, bodegas, jardines y cocinas, donde las etiquetas se mojan, se engrasan o se rayan.

## Cuándo conviene más un QR

Si tus escáneres o tu sistema ya leen QR, consérvalos, imprímelos en nivel H y cámbialos cuando se gasten. Trazo Code es un borrador: sus cifras salen de fotos simuladas y los escáneres industriales no lo leen.
`],
  },
  {
    path: ['use-cases/scavenger-hunts-and-secret-messages/', 'es/usos/busqueda-del-tesoro/'], img: 'clue', example: ['red chair', 'silla roja'], level: 'H', pen: true,
    name: ['Scavenger hunts and secret messages', 'Búsqueda del tesoro y mensajes secretos'],
    title: ['Scavenger hunt codes and secret messages to draw by hand', 'Búsqueda del tesoro con códigos secretos hechos a mano'],
    about: ['Make scavenger hunt clues that look like a secret code: draw them with a pen, hide them and read them with a phone. No printer, no account.', 'Haz pistas para una búsqueda del tesoro que parecen un código secreto: se dibujan con bolígrafo, se esconden y se leen con el celular. Sin impresora.'],
    alt: ['Simulated photo of a hand-drawn Trazo Code on crumpled paper', 'Foto simulada de un Trazo Code dibujado a mano en papel arrugado'],
    lead: ['A sheet full of pen strokes that nobody understands, until someone points a phone at it. It makes a good clue, and children can draw it themselves.', 'Una hoja llena de rayitas que nadie entiende, hasta que alguien le apunta con el celular. Es una buena pista, y los niños pueden dibujarla.'],
    body: [`
## How to make a scavenger hunt with codes

1. Choose 5 to 8 hiding places and write one short clue for each. \`red chair\` takes ${count('red chair', 'H')} strokes at the high level; a long sentence takes many more.
2. [Create each code](~/app/#crear) with the resistance **High, by hand**.
3. Print them, or tap **Copy by hand** and draw them on squared paper. The app guides you row by row.
4. Number the back of each sheet, so that you do not mix them up.
5. Hide each clue in the place that the one before it gives away, and hand over the first.
6. Players open trazocode.com on a phone and tap **Read a code**.

Read every clue yourself before you hide it. If one fails, draw it again bigger, with more space between strokes.

## Why not use a QR code?

You can, and any phone camera will read it. Trazo adds a few things to the game:

- **It looks like a secret alphabet.** People know at once what a QR code is. A page of strokes makes them wonder.
- **Players can write their own.** One team can draw clues for the other with only a pen.
- **It puts up with a pocket.** In our simulated photos of crumpled paper, Trazo was read ${crumpled.trazo} of the time and QR ${crumpled.qr}.
- **The clue is inside the code.** There is no page to publish and no link to keep alive.

## Secret messages with a password

On its own, a code is not secret: anyone with a reader can read it. To hide a message for real, turn on **Protect with a password** when you create it. The content is then encrypted with AES-256-GCM, and the reader asks for the password before it shows anything.

In a game, the password can be the answer to a riddle. For something that really matters, use a long password that nobody can guess and send it some other way. A lost password cannot be recovered. A password also makes the code larger, by about 130 strokes at the medium level, so it is better to print those.

## In the classroom

- Hide the answers to a worksheet, so that each student checks their own.
- Draw a word on squared paper, swap sheets and read each other's.
- Explain bits: each stroke has four possible directions, so it is worth two bits. The [specification](~/specification/) covers the rest.

Codes are read on the device. There are no accounts, and pictures are not sent anywhere.

## Good to know

Reading needs a phone with a browser and a camera, and a connection the first time. Once the app is installed from the browser, it also works offline, which helps in a park or on a trail. Take the clues home when you finish.
`, `
## Cómo hacer una búsqueda del tesoro con códigos

1. Elige de 5 a 8 escondites y escribe una pista corta para cada uno. \`silla roja\` pide ${count('silla roja', 'H')} trazos en el nivel alto; una frase larga pide muchos más.
2. [Crea cada código](~/app/#crear) con la resistencia **Alta, a mano**.
3. Imprímelos, o toca **Copiar a mano** y dibújalos en papel cuadriculado. La app te guía fila por fila.
4. Numera cada hoja por detrás, para no confundirlas.
5. Esconde cada pista en el lugar que revela la anterior, y entrega la primera.
6. Quienes juegan abren trazocode.com en un celular y tocan **Leer un código**.

Lee todas las pistas antes de esconderlas. Si una falla, dibújala otra vez más grande y con más espacio entre los trazos.

## ¿Por qué no usar un QR?

Puedes hacerlo, y lo leerá cualquier cámara de celular. Trazo le agrega algo al juego:

- **Parece un alfabeto secreto.** Todo el mundo reconoce un QR. Una hoja de rayitas da curiosidad.
- **Quienes juegan pueden escribir los suyos.** Un equipo puede dibujar pistas para el otro con solo un bolígrafo.
- **Aguanta el bolsillo.** En nuestras fotos simuladas de papel arrugado, Trazo se leyó el ${crumpled.trazo} de las veces y el QR el ${crumpled.qr}.
- **La pista está dentro del código.** No hay que publicar una página ni mantener vivo un enlace.

## Mensajes secretos con contraseña

Por sí solo, un código no es secreto: cualquiera con un lector puede leerlo. Para esconder de verdad un mensaje, activa **Proteger con contraseña** al crearlo. El contenido se cifra con AES-256-GCM, y el lector pide la contraseña antes de mostrar nada.

En un juego, la contraseña puede ser la respuesta de una adivinanza. Para algo que importe de verdad, usa una contraseña larga que nadie pueda adivinar y envíala por otro medio. Si se pierde, no se puede recuperar. La contraseña también agranda el código, unos 130 trazos en el nivel medio, así que esos conviene imprimirlos.

## En el salón de clases

- Esconde las respuestas de un ejercicio, para que cada estudiante revise las suyas.
- Dibujen una palabra en papel cuadriculado, intercambien hojas y lean la del otro.
- Explica qué es un bit: cada trazo tiene cuatro direcciones posibles, así que vale dos bits. La [especificación](~/es/especificacion/) cuenta el resto.

Los códigos se leen en el dispositivo. No hay cuentas y las imágenes no se envían a ningún sitio.

## Conviene saber

Para leer hace falta un celular con navegador y cámara, y conexión la primera vez. Con la app instalada desde el navegador también funciona sin conexión, algo útil en un parque o un sendero. Al terminar, llévense las pistas a casa.
`],
  },
  {
    path: ['use-cases/bottles-pipes-and-cables/', 'es/usos/botellas-tubos-y-cables/'], img: 'bottle', example: ['Line 3: cold water', 'Línea 3: agua fría'], level: 'H',
    name: ['Bottles, pipes and cables', 'Botellas, tubos y cables'],
    title: ['QR codes on bottles and curved surfaces: how big can they be?', 'Código QR en botellas y superficies curvas: qué tamaño usar'],
    about: ['How wide a QR code can be on a bottle, a pipe or a cable before it stops scanning, and how a code made of strokes reads around the curve.', 'Qué ancho puede tener un código QR en una botella, un tubo o un cable antes de dejar de leerse, y cómo un código de trazos se lee en la curva.'],
    alt: ['Simulated photo of a Trazo Code bent around a cylinder', 'Foto simulada de un Trazo Code doblado en un cilindro'],
    lead: ['On something round, a QR code has to be narrow. In our simulated photos it was reliable up to about half the diameter; Trazo Code kept reading far beyond that.', 'Sobre algo redondo, un QR tiene que ser angosto. En nuestras fotos simuladas fue fiable hasta cerca de la mitad del diámetro; Trazo Code se siguió leyendo mucho más allá.'],
    body: [`
## How wide can a QR code be on a curved surface?

The sides of the code turn away from the camera and look squeezed. What matters is the width of the code compared with the diameter of the object. These are simulated photos of a code around a cylinder:

${table(['Width of the code, as a share of the diameter', 'Trazo read', 'QR read'], bend.map((r) => [wide(r.v), r.trazo, r.qr]))}

Above 100% the code is wider than the object looks from the front, because it wraps around the sides.

A wine bottle is about 7.5 cm wide. By this table, a QR code should stay under 4 cm. A Trazo Code of 8 cm would still read, if all of it can be seen from the front.

## How to place a QR code on a bottle or a pipe

- Keep it narrower than half the diameter.
- Use a short link, so that the squares are larger.
- Leave an empty margin around it, and avoid shiny labels.
- On something thin, such as a cable, use a flat flag label that sticks out.

## Why Trazo Code follows the curve

A QR reader works out the whole surface from three corners, as if it were flat. The Trazo reader moves from stroke to stroke and corrects the direction at every step, so it does not need to know the shape in advance.

## How to make a label for something round

1. [Create the code](~/app/#crear) with the resistance **High, by hand**, which also suits curved surfaces.
2. If there is little room across, choose a **strip**: 4 or 6 rows, much longer than it is tall. Place its long side along the pipe or cable. \`LINE 3\` fits in a strip of ${count('LINE 3', 'M', 4)} strokes.
3. Print it so that the whole code can be seen from one side. No reader can see the back.
4. Read it with your phone before you print the rest.

## Ideas

- Pipes and hoses: what they carry and where they go.
- Homemade jars and bottles: the contents and the date.
- Posts, tubes and tool handles: an inventory number.

## What we do not know yet

The figures are simulated, with a matt surface. Glare on glass and metal is not included, and neither are strips on thin cables. Do not use it for safety markings, which must follow the rules for your workplace and be readable with no phone.

## When to use a QR code instead

If the public must scan it, as on a product in a shop, a small QR code on the flattest part is still the best choice, because every phone reads it.
`, `
## ¿Qué ancho puede tener un QR en una superficie curva?

Los lados del código se alejan de la cámara y se ven apretados. Lo que importa es el ancho del código comparado con el diámetro del objeto. Son fotos simuladas de un código alrededor de un cilindro:

${table(['Ancho del código, como parte del diámetro', 'Trazo leído', 'QR leído'], bend.map((r) => [wide(r.v), r.trazo, r.qr]))}

Por encima del 100% el código es más ancho que el objeto visto de frente, porque da la vuelta por los lados.

Una botella de vino mide unos 7.5 cm de ancho. Según esta tabla, un QR debería quedar por debajo de 4 cm. Un Trazo Code de 8 cm se seguiría leyendo, si se ve entero de frente.

## Cómo poner un QR en una botella o un tubo

- Que sea más angosto que la mitad del diámetro.
- Usa un enlace corto, para que los cuadritos sean más grandes.
- Deja un margen vacío alrededor y evita las etiquetas brillantes.
- En algo delgado, como un cable, usa una etiqueta plana de bandera que sobresalga.

## Por qué Trazo Code sigue la curva

Un lector de QR deduce toda la superficie con tres esquinas, como si fuera plana. El lector de Trazo avanza de trazo en trazo y corrige la dirección en cada paso, así que no necesita conocer la forma de antemano.

## Cómo hacer una etiqueta para algo redondo

1. [Crea el código](~/app/#crear) con la resistencia **Alta, a mano**, que también conviene en superficies curvas.
2. Si hay poco espacio a lo ancho, elige una **tira**: 4 o 6 filas, mucho más larga que alta. Pon el lado largo a lo largo del tubo o del cable. \`LINEA 3\` cabe en una tira de ${count('LINEA 3', 'M', 4)} trazos.
3. Imprímelo de modo que se vea entero desde un lado. Ningún lector ve la parte de atrás.
4. Léelo con tu celular antes de imprimir los demás.

## Ideas

- Tubos y mangueras: qué llevan y a dónde van.
- Frascos y botellas caseras: el contenido y la fecha.
- Postes, tubos y mangos de herramientas: un número de inventario.

## Lo que todavía no sabemos

Las cifras son simuladas, con una superficie mate. No incluyen los reflejos del vidrio y el metal, ni tiras en cables delgados. No lo uses para señales de seguridad: deben cumplir las normas de tu lugar de trabajo y entenderse sin celular.

## Cuándo conviene más un QR

Si debe escanearlo el público, como en un producto de tienda, un QR pequeño en la parte más plana sigue siendo la mejor opción, porque lo leen todos los celulares.
`],
  },
  {
    path: ['use-cases/tattoos/', 'es/usos/tatuajes/'], img: 'tattoo', example: ['hello', 'hola'], level: 'M',
    name: ['Code tattoos', 'Tatuajes con código'],
    title: ['Do QR code tattoos work? What to know before you ink one', '¿Funcionan los tatuajes de código QR? Antes de hacerte uno'],
    about: ['Why a QR code tattoo may stop scanning as the ink spreads, how large a code should be on skin, and why to wait before inking a Trazo Code.', 'Por qué un tatuaje de código QR puede dejar de leerse cuando la tinta se ensancha, qué tamaño necesita y por qué esperar antes de tatuarte un Trazo Code.'],
    alt: ['Simulated photo of a healed Trazo Code tattoo on a forearm', 'Foto simulada de un tatuaje de Trazo Code ya curado en un antebrazo'],
    lead: ['A QR code tattoo can work when it is new. The hard part is that it keeps working after the ink spreads. And please do not ink a Trazo Code yet: the format may still change.', 'Un tatuaje de código QR puede funcionar cuando es nuevo. Lo difícil es que siga funcionando cuando la tinta se ensancha. Y por favor no te tatúes todavía un Trazo Code: el formato aún puede cambiar.'],
    body: [`
## Why a QR code tattoo stops scanning

- **Ink spreads under the skin.** Each line gets wider over the years. In a QR code, the light squares between dark ones close up, and the code turns into a blot.
- **Skin bends and twists.** A forearm is a cylinder that also moves.
- **The link can die.** Most QR codes only hold a web address. If the page goes away, the tattoo leads nowhere.

## What we simulated

We drew codes on a simulated forearm, with ink that spreads and fades, hair and a slightly imprecise tattooist, and took 16 photos of each case. We found no published measurements of how many millimetres a line spreads, so we tried a range.

With the arm still and a very precise tattooist, the best QR code, 4 to 8 cm wide, was read 94% to 100% of the time when freshly healed. With lines 1 mm wider it dropped to 69% or less, and with 1.5 mm to 6% or less. A QR code drawn thinner on purpose, to leave room for the ink, was not tested and may do better.

At the sizes below, Trazo was read 94% to 100% of the time:

${table(['Each line gets wider by', 'Smallest square', 'A word like `hello`', 'A short link'], [['Up to 1 mm', '5 mm', '4 cm', '5 cm'], ['Up to 1.5 mm', '6 mm', '5 cm', '6 cm'], ['Up to 2 mm', '8 mm', '6 cm', '8 cm']])}

Strokes hold up better because there is empty skin around each one. They can get much wider before they touch.

## Do not ink a Trazo Code yet

Trazo Code is a draft. Until version 1.0, the format may change, and a code made today might not be readable later. A tattoo cannot be updated. These figures are also simulated: its author has read codes on skin with real phones, but nobody has measured healed tattoos.

## What you can do today

1. [Create a code](~/app/#crear) with a word, a name or a date. Text inside the code does not depend on any website.
2. Draw it on your skin with a pen or marker made for skin, or use a temporary tattoo.
3. Read it with the arm relaxed, bent and turned, in good and bad light.
4. [Send us a photo]({{repo}}/issues/new?template=photo.yml), whether or not it was read. Issues are public, so leave out faces and private codes. Real photos on skin are what the project needs to reach version 1.0.

## If you still want a QR code tattoo

- Put text in it, or a link that you control and will keep.
- Use the shortest content you can, so that the squares are larger.
- Make it large, on a flat area that moves little.
- Ask your tattoo artist how that spot ages, and to see healed work with fine detail.
- Think of it as a drawing that you will like even if it stops scanning.
`, `
## Por qué deja de leerse un tatuaje de QR

- **La tinta se ensancha bajo la piel.** Cada línea se hace más ancha con los años. En un QR, los cuadritos claros entre los oscuros se cierran, y el código se vuelve una mancha.
- **La piel se dobla y se tuerce.** Un antebrazo es un cilindro que además se mueve.
- **El enlace puede morir.** Casi todos los QR solo guardan una dirección web. Si la página desaparece, el tatuaje no lleva a ninguna parte.

## Qué simulamos

Dibujamos códigos en un antebrazo simulado, con tinta que se ensancha y pierde contraste, vello y un tatuador algo impreciso, y tomamos 16 fotos de cada caso. No encontramos mediciones publicadas de cuántos milímetros se ensancha una línea, así que probamos un rango.

Con el brazo quieto y un tatuador muy preciso, el mejor QR, de 4 a 8 cm, se leyó entre el 94% y el 100% de las veces recién curado. Con líneas 1 mm más anchas bajó al 69% o menos, y con 1.5 mm al 6% o menos. Un QR dibujado más fino a propósito, para dejarle lugar a la tinta, no se probó y puede dar mejor resultado.

En los tamaños de abajo, Trazo se leyó entre el 94% y el 100% de las veces:

${table(['Cada línea se ensancha', 'Casilla mínima', 'Una palabra como `hola`', 'Un enlace corto'], [['Hasta 1 mm', '5 mm', '4 cm', '5 cm'], ['Hasta 1.5 mm', '6 mm', '5 cm', '6 cm'], ['Hasta 2 mm', '8 mm', '6 cm', '8 cm']])}

Los trazos aguantan mejor porque hay piel vacía alrededor de cada uno. Pueden ensancharse mucho más antes de tocarse.

## Todavía no te tatúes un Trazo Code

Trazo Code es un borrador. Hasta la versión 1.0 el formato puede cambiar, y un código hecho hoy podría no leerse después. Un tatuaje no se puede actualizar. Además, estas cifras son simuladas: su autor ha leído códigos en la piel con celulares reales, pero nadie ha medido tatuajes ya curados.

## Qué puedes hacer hoy

1. [Crea un código](~/app/#crear) con una palabra, un nombre o una fecha. El texto dentro del código no depende de ninguna página web.
2. Dibújalo en tu piel con un bolígrafo o marcador hecho para piel, o usa un tatuaje temporal.
3. Léelo con el brazo relajado, doblado y girado, con buena y mala luz.
4. [Mándanos una foto]({{repo}}/issues/new?template=photo.yml), se haya leído o no. Los reportes son públicos, así que no muestres caras ni códigos privados. El proyecto necesita fotos reales en piel para llegar a la versión 1.0.

## Si de todos modos quieres un tatuaje de QR

- Pon un texto, o un enlace que controles y vayas a conservar.
- Usa el contenido más corto que puedas, para que los cuadritos sean más grandes.
- Hazlo grande, en una zona plana que se mueva poco.
- Pregúntale a tu tatuador cómo envejece esa zona, y pídele ver trabajos ya curados con detalle fino.
- Piénsalo como un dibujo que te va a gustar aunque deje de leerse.
`],
  },
];
