# Trazo Code

**English** · [Español](README.es.md)

[![Tests](https://github.com/julio004/trazo-code/actions/workflows/test.yml/badge.svg)](https://github.com/julio004/trazo-code/actions/workflows/test.yml)

[![Trazo Code, the open 2D code you can draw by hand](site/img/social.png)](https://trazocode.com)

**[Try it at trazocode.com](https://trazocode.com)** · [Specification](docs/SPECIFICATION.md) · [Comparison with other codes](docs/MARKET.md) · [Contributing](CONTRIBUTING.md)

An open 2D code made of pen strokes. It prints like a QR, is designed to be read when bent or stained, and can be drawn by hand. *Trazo* is Spanish for "stroke".

![The same simulated photos of Trazo and QR, printed and hand-drawn](docs/figuras/comparacion.png)

*Rows: printed Trazo, printed QR, hand-drawn Trazo, hand-drawn QR. Columns: plain, tilted, cylinder, crumpled, cloth, stain.*

**Status: draft 0.1.** It reads printed and hand-drawn codes with real phones, on paper and on skin, in the author's own tries. The figures below are from simulated photos: a measured test with real phones is still missing. The format may change.

The [specification](docs/SPECIFICATION.md) and the [market study](docs/MARKET.md) are in English and Spanish. The site, the app and the lab page are in English, or in Spanish if the browser is; a button switches.

## How it works

Every cell of a grid holds one stroke in one of four directions, `—`, `/`, `|` or `\`, which is two bits. There are no corner markers and no header: each stroke is both data and alignment, so the reader follows the surface from stroke to stroke. A polar code corrects errors and a 24-bit checksum rejects wrong reads.

## App

**[trazocode.com](https://trazocode.com)**

The app in `web/`, in English and Spanish, reads Trazo and QR codes with the camera or from saved images, and creates Trazo codes, with a password if you want one. It installs from the browser and works offline. Images and saved codes never leave the device. Under every code it writes `trazocode.com`, so that whoever finds one knows where to read it; this can be turned off.

- `npm install` and `npm run web` build the site and the app into `dist/`, which works on any static host with HTTPS. `npm run deploy` uploads it to Cloudflare.
- To publish it on your own account, change `name` and remove `routes` in `wrangler.jsonc`. The address written under the codes is `READER` in `web/app.js`; any address with a compatible reader works. If you have several accounts, put `CLOUDFLARE_ACCOUNT_ID=…` in a `.env` file.
- To try it on a phone, `node tools/build-sheet.js https://your-address sheet.png` makes a sheet with a QR that opens your app and a Trazo to read.

## Results

1350 simulated photos per code, with the same printed area, the same damage and the same camera. Each row averages five levels of difficulty, from mild to extreme.

| Test | Trazo | QR |
|---|---|---|
| Bent around a cylinder | 100% | 24% |
| Wavy cloth | 80% | 0% |
| Crumpled paper | 85% | 11% |
| All of it together | 85% | 12% |
| Stained | 96% | 47% |
| Drawn by hand | 41% | 21% |
| Blur | 85% | 66% |
| Tilt | 89% | 75% |
| Very small in the photo | 95% | 87% |
| **Average** | **84%** | **38%** |

How it was measured:

- A QR counts as read if **any** of three readers (ZXing-C++, jsQR, OpenCV) gets it right at **either** of two levels (M or H). Trazo used a single level, H, and its own reader.
- The final photos use a different seed from the one used to tune the reader. The texts and the simulator are the same.
- By hand, with an error of 0.5 mm per stroke end in a 6 cm square: Trazo 87%, QR 20%. At 0.7 mm Trazo drops to 17%, and at 0.9 mm neither is read.
- Small and deformed at once (18 photos per case; bent, crumpled, wavy or stained): at 65 px per side Trazo is read 94% to 100% of the time, and at 55 px 61% to 100%. QR at 65 px: 0% bent, crumpled or wavy, and 56% stained.
- Small drawings hold up worse, because the error of the hand does not shrink. With 0.4 mm of error: 6 cm 100%, 5 cm 89%, 4 cm 50%, 3 cm 0%.
- False reads: none in 800 trap images (grids of random strokes, random strokes that repeat, text and hatching).

The data for each level is in `docs/data/`.

### Tattoos (simulated)

![Simulated tattoos with ink that spreads more and more: Trazo and QR](docs/figuras/tatuaje.png)

*Rows: a 5 cm Trazo of `hola`, a 6 cm Trazo with a link, a 6 cm QR with a link. Columns: each line widened by 0.3, 1, 1.5 and 2 mm in total. Arm held still.*

A forearm, ink that spreads and fades, hair, and an imprecise tattooist; 16 photos per case. I found no published measurements of how many millimetres a line spreads, so a range is tested.

| Spread of each line | Smallest cell | `hola` (level M) | Short link (level M) |
|---|---|---|---|
| Up to 1 mm | 5 mm | 4 cm | 5 cm |
| Up to 1.5 mm | 6 mm | 5 cm | 6 cm |
| Up to 2 mm | 8 mm | 6 cm | 8 cm |

At those sizes Trazo was read 94% to 100% of the time. With the arm still and a very precise tattooist, QR at its best size (4 to 8 cm) and level went from 94–100% with freshly healed ink to 69% or less at 1 mm, and to 6% or less at 1.5 mm. With skin that twists while posing, QR never passed 19%; that condition hurts it a lot, so the fair comparison is the one with the arm still. Neither real skin nor a QR drawn thinner on purpose to compensate was tested. The format is a draft: **do not tattoo it before version 1.0**.

```sh
node bench/tattoo.js --seed 5          # skin that twists a little while posing
node bench/tattoo.js --seed 6 --calm   # arm held still, the best case for QR
```

## Limits

- **No camera reads it out of the box.** You need this app or one that includes the reader. This is QR's big advantage.
- **It holds 140 to 500 characters**, depending on the level. A large QR holds thousands.
- **It is not secret.** You cannot read it at a glance, but anyone with a reader can. To make it secret, use the optional password: `seal(text, password)` and `unseal(hit.sealed, password)`, with AES-256-GCM. It adds about 130 strokes at level M, and it is only as strong as the password.
- **The simulator is not the real world.** Glare, camera compression, failing pens and real hands are missing.

## Use it

```js
// npm install trazo-code
import { encode, toSVG, read } from 'trazo-code';

const symbol = encode('https://example.org', { level: 'H' }); // L, M, H or X
const svg = toSVG(symbol, { label: 'reader.example.org' }); // label: where to read it, optional

const hit = read(imageData); // ImageData from a canvas or the camera
if (hit) console.log(hit.text);
```

### Cover a whole surface

A code can repeat without gaps or frames, like the weave of a fabric. The reader adds up all the copies in the picture, so no copy has to be whole. This makes the tile to repeat:

```js
import { encode, strokes } from 'trazo-code';

const s = encode('https://example.org', { level: 'H' }), mm = 8; // side of a cell
const d = strokes(s).map((l) => `M${l.x1} ${l.y1}L${l.x2} ${l.y2}`).join('');
const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="${s.width * mm}mm" height="${s.height * mm}mm" viewBox="0 0 ${s.width} ${s.height}"><path d="${d}" stroke="#000" stroke-width=".32" stroke-linecap="round"/></svg>`;
```

- Repeat it straight, not in a brick or mirrored layout, and with the same text everywhere.
- Each side of the picture must show at least the code and three more cells. The outline drawn on the picture is one of the copies.
- Simulated photos of cloth with a 12 × 12 code, 1.5 to 3.5 copies across, with up to 700 ms per frame, as in the app: 72 of 72 flat, 48 of 48 with soft waves, 17 of 24 with strong waves, in about 150 ms. Measured on a desktop computer; phones are slower. No real garment has been tested.
- Larger codes take longer, because there are more places where the first stroke can be. Use a short text for live video.

No dependencies, and types for TypeScript are included. The lab page needs a web server, because it uses modules:

```sh
python -m http.server 8000
```

## For AI assistants

`trazo-code-mcp` is an [MCP](https://modelcontextprotocol.io) server that lets Claude and other assistants create and read codes on your computer. In Claude Code:

```sh
claude mcp add trazo-code -- npx -y trazo-code-mcp
```

[Other assistants, and what it can do](mcp/README.md).

## Contents

| Path | What it is |
|---|---|
| `docs/SPECIFICATION.md`, `docs/ESPECIFICACION.md` | The full specification, in English and Spanish |
| `docs/vectores.json`, `docs/vectores-clave.json` | 22 test vectors, and 3 with a password |
| `docs/MARKET.md` | What already exists and how Trazo differs |
| `src/` | Encoder, reader and drawing in JavaScript |
| `python/trazo.py` | A second implementation, written only from the specification. It does not read photos |
| `web/` | Installable app to read and create codes |
| `site/`, `tools/site.js` | Home page of trazocode.com, and the generator of its pages, `llms.txt` and sitemap |
| `index.html`, `app.js`, `lab-es.js` | Lab: draw, deform and compare with QR |
| `mcp/` | The server for AI assistants |
| `bench/` | Simulator, comparison with QR and tattoo test |

```sh
npm install      # only for tests and benchmarks
npm test
npm run check-packages   # installs both npm packages in an empty folder and uses them
node bench/run.js --trials 30 --seed 77
python python/trazo.py   # the password vectors need `cryptography`
```

The comparison also needs Python with `opencv-python`, and uses the Arial font from Windows.

## Contributing

What helps most right now is real photos, above all the ones that fail to read: [send one](https://github.com/julio004/trazo-code/issues/new?template=photo.yml). [CONTRIBUTING.md](CONTRIBUTING.md) explains the rest, and [CHANGELOG.md](CHANGELOG.md) lists the changes.

## License

Code: Apache 2.0, which includes a patent grant from contributors. Specification and documents (`docs/`): [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The published app includes jsQR (Apache 2.0) and the Atkinson Hyperlegible Next font (OFL 1.1). "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
