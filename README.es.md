# Trazo Code

[English](README.md) · **Español**

[![Trazo Code, el código 2D abierto que se dibuja a mano](site/img/social.png)](https://trazocode.com/es/)

**[Pruébalo en trazocode.com](https://trazocode.com/es/)** · [Especificación](docs/ESPECIFICACION.md) · [Comparación con otros códigos](docs/MERCADO.md) · [Colaborar](CONTRIBUTING.md)

Un código visual 2D abierto, hecho de trazos de lápiz. Se imprime como un QR, se lee doblado o manchado, y se puede dibujar a mano.

![Las mismas fotos simuladas de Trazo y QR, impresos y a mano](docs/figuras/comparacion.png)

*Filas: Trazo impreso, QR impreso, Trazo a mano, QR a mano. Columnas: normal, inclinado, cilindro, arrugado, tela, mancha.*

**Estado: borrador 0.1.** Lee códigos impresos y dibujados a mano con teléfonos reales, en papel y en la piel, en las pruebas del autor. Las cifras de abajo son de fotos simuladas: falta una prueba medida con teléfonos reales. El formato puede cambiar.

## App

**[trazocode.com](https://trazocode.com)**

La app de `web/`, en español e inglés, lee códigos Trazo y QR con la cámara o desde imágenes guardadas, y crea códigos Trazo, con contraseña si se quiere. Se instala desde el navegador y funciona sin conexión. Las imágenes y los códigos guardados no salen del dispositivo. Debajo de cada código escribe `trazocode.com`, para que quien lo encuentre sepa dónde leerlo; se puede quitar.

- `npm install` y `npm run web` arman el sitio y la app en `dist/`, que sirve en cualquier alojamiento estático con HTTPS. `npm run deploy` lo sube a Cloudflare.
- Para publicarla en tu cuenta, cambia `name` y quita `routes` en `wrangler.jsonc`. La dirección que se escribe bajo los códigos es `READER`, en `web/app.js`; sirve cualquiera que tenga un lector compatible. Si tienes varias cuentas, pon `CLOUDFLARE_ACCOUNT_ID=…` en un archivo `.env`.
- Para probarla con un celular: `node tools/build-sheet.js https://tu-direccion hoja.png` crea una hoja con un QR que abre tu app y un Trazo para leer.

## Resultados

1350 fotos simuladas por cada código, con la misma área impresa, el mismo daño y la misma cámara. Cada fila promedia cinco grados de dificultad, de leve a extrema.

| Prueba | Trazo | QR |
|---|---|---|
| Curvado en un cilindro | 100 % | 24 % |
| Tela ondulada | 80 % | 0 % |
| Papel arrugado | 85 % | 11 % |
| Todo junto | 85 % | 12 % |
| Mancha encima | 96 % | 47 % |
| Dibujado a mano | 41 % | 21 % |
| Desenfoque | 85 % | 66 % |
| Inclinación | 89 % | 75 % |
| Muy pequeño en la foto | 95 % | 87 % |
| **Media** | **84 %** | **38 %** |

Cómo se midió:

- El QR cuenta como leído si acierta **cualquiera** de tres lectores (ZXing-C++, jsQR, OpenCV) en **cualquiera** de dos niveles (M o H). Trazo usó un solo nivel, H, y su lector.
- Las fotos finales usan una semilla distinta de la que sirvió para ajustar el lector. Los textos y el simulador son los mismos.
- A mano, con un error de 0,5 mm por punta en un cuadrado de 6 cm: Trazo 87 %, QR 20 %. Con 0,7 mm Trazo baja a 17 %, y con 0,9 mm ninguno se lee.
- Pequeño y deformado a la vez (18 fotos por caso, curvado, arrugado, ondulado o manchado): con 65 px por lado Trazo se lee entre el 94 % y el 100 % de las veces, y con 55 px entre el 61 % y el 100 %. El QR a 65 px: 0 % curvado, arrugado u ondulado y 56 % manchado.
- Dibujado pequeño aguanta peor, porque el error de la mano no se encoge. Con 0,4 mm de error: 6 cm 100 %, 5 cm 89 %, 4 cm 50 %, 3 cm 0 %.
- Lecturas falsas: ninguna en 800 imágenes trampa (mallas de trazos al azar, trazos al azar que se repiten, texto y rayados).

Los datos por grado están en `docs/data/`.

### Tatuajes (simulado)

![Tatuajes simulados con tinta cada vez más ensanchada: Trazo y QR](docs/figuras/tatuaje.png)

*Filas: Trazo `hola` de 5 cm, Trazo con enlace de 6 cm, QR con enlace de 6 cm. Columnas: cada línea ensanchada 0,3, 1, 1,5 y 2 mm en total. Brazo quieto.*

Antebrazo, tinta que se ensancha y pierde contraste, vello e imprecisión del tatuador; 16 fotos por caso. No encontré mediciones publicadas de cuánto se ensancha una línea en milímetros, así que se prueba un rango.

| Ensanchamiento de cada línea | Casilla mínima | `hola` (nivel M) | Enlace corto (nivel M) |
|---|---|---|---|
| Hasta 1 mm | 5 mm | 4 cm | 5 cm |
| Hasta 1,5 mm | 6 mm | 5 cm | 6 cm |
| Hasta 2 mm | 8 mm | 6 cm | 8 cm |

A esos tamaños Trazo se leyó entre el 94 % y el 100 % de las veces. Con el brazo quieto y un tatuador muy preciso, el QR en su mejor tamaño (de 4 a 8 cm) y nivel pasó de 94–100 % con tinta recién curada a 69 % o menos con 1 mm, y a 6 % o menos con 1,5 mm. Con la piel que se tuerce al posar, el QR no pasó del 19 %; esa condición lo perjudica mucho, así que la comparación justa es la del brazo quieto. No se probó un QR dibujado más fino a propósito para compensar, ni piel real. El formato es un borrador: **no lo tatúes hasta la versión 1.0**.

```sh
node bench/tattoo.js --seed 5          # piel que se tuerce un poco al posar
node bench/tattoo.js --seed 6 --calm   # brazo quieto, mejor caso para QR
```

## Límites

- **Ninguna cámara lo lee de fábrica.** Hace falta esta app o una que incluya el lector. Es la gran ventaja del QR.
- **Caben de 140 a 500 caracteres** según el nivel. Un QR grande admite miles.
- **No es secreto.** No se lee a simple vista, pero cualquiera con un lector puede leerlo. Para que sea secreto, usa la contraseña opcional: `seal(texto, contraseña)` y `unseal(leido.sealed, contraseña)`, con AES-256-GCM. Añade unos 130 trazos en nivel M, y resiste solo lo que resista la contraseña.
- **El simulador no es el mundo real.** Faltan reflejos, compresión de cámara, bolígrafos que fallan y manos de verdad.

## Usarlo

```js
// npm install trazo-code
import { encode, toSVG, read } from 'trazo-code';

const symbol = encode('https://example.org', { level: 'H' }); // L, M, H o X
const svg = toSVG(symbol, { label: 'lector.example.org' }); // label: dónde se lee, opcional

const hit = read(imageData); // ImageData de un canvas o de la cámara
if (hit) console.log(hit.text);
```

### Cubrir una superficie entera

Un código puede repetirse sin huecos ni marcos, como la trama de una tela. El lector suma todas las copias que salen en la foto, así que ninguna tiene que verse entera. Esto crea la pieza que se repite:

```js
import { encode, strokes } from 'trazo-code';

const s = encode('https://example.org', { level: 'H' }), mm = 8; // lado de una celda
const d = strokes(s).map((l) => `M${l.x1} ${l.y1}L${l.x2} ${l.y2}`).join('');
const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="${s.width * mm}mm" height="${s.height * mm}mm" viewBox="0 0 ${s.width} ${s.height}"><path d="${d}" stroke="#000" stroke-width=".32" stroke-linecap="round"/></svg>`;
```

- Repítela en línea recta, no en ladrillo ni en espejo, y con el mismo texto en todas partes.
- Cada lado de la foto debe mostrar al menos el código y tres celdas más. El contorno que se dibuja sobre la foto es el de una de las copias.
- Fotos simuladas de tela con un código de 12 × 12, de 1.5 a 3.5 copias a lo ancho, con hasta 700 ms por cuadro, como en la app: 72 de 72 plana, 48 de 48 con ondas suaves, 17 de 24 con ondas fuertes, en unos 150 ms. Medido en una computadora de escritorio; los teléfonos son más lentos. No se ha probado ninguna prenda real.
- Los códigos más grandes tardan más, porque hay más lugares donde puede estar el primer trazo. Para video en vivo, usa un texto corto.

Sin dependencias, y con tipos para TypeScript. El sitio, la app y el laboratorio salen en inglés, o en español si el navegador está en español; un botón cambia el idioma. El laboratorio necesita un servidor web, porque usa módulos:

```sh
python -m http.server 8000
```

## Para asistentes de IA

`trazo-code-mcp` es un servidor [MCP](https://modelcontextprotocol.io) con el que Claude y otros asistentes crean y leen códigos en tu computadora. En Claude Code:

```sh
claude mcp add trazo-code -- npx -y trazo-code-mcp
```

[Otros asistentes, y qué puede hacer](mcp/README.md) (en inglés).

## Contenido

| Ruta | Qué es |
|---|---|
| `docs/ESPECIFICACION.md`, `docs/SPECIFICATION.md` | El estándar completo, en español e inglés |
| `docs/vectores.json`, `docs/vectores-clave.json` | 22 vectores de prueba, y 3 con contraseña |
| `docs/MERCADO.md` | Qué existe ya y en qué se distingue Trazo |
| `src/` | Codificador, lector y dibujo en JavaScript |
| `python/trazo.py` | Segunda implementación, escrita solo a partir de la especificación. No lee fotos |
| `web/` | App instalable para leer y crear |
| `site/`, `tools/site.js` | Portada de trazocode.com, y el generador de sus páginas, `llms.txt` y mapa del sitio |
| `index.html`, `app.js`, `lab-es.js` | Laboratorio: dibujar, deformar y comparar con QR |
| `mcp/` | El servidor para asistentes de IA |
| `bench/` | Simulador, comparación con QR y prueba de tatuajes |

```sh
npm install      # solo para pruebas y comparación
npm test
node bench/run.js --trials 30 --seed 77
python python/trazo.py   # los vectores con contraseña necesitan `cryptography`
```

La comparación necesita además Python con `opencv-python`, y toma la fuente Arial de Windows.

## Colaborar

Lo que más ayuda ahora son fotos reales, sobre todo las que no se lean: [envía una](https://github.com/julio004/trazo-code/issues/new?template=photo.yml). [CONTRIBUTING.md](CONTRIBUTING.md) (en inglés) explica el resto, y [CHANGELOG.md](CHANGELOG.md) lista los cambios.

## Licencia

Código: Apache 2.0, que incluye concesión de patentes de quienes contribuyan. Especificación y documentos (`docs/`): [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es). La app publicada incluye jsQR (Apache 2.0) y la fuente Atkinson Hyperlegible Next (OFL 1.1). "QR Code" es marca registrada de DENSO WAVE INCORPORATED.
