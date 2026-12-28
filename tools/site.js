// Writes the pages of the site into dist/: home and documents in English and Spanish, plus what search engines and AI assistants read.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import QRCode from 'qrcode';
import { marked } from 'marked';
import { encode, toSVG } from '../src/trazo.js';
import { FAQ, RESULTS } from '../site/content.js';
import { USES } from '../site/uses.js';

const SITE = 'https://trazocode.com/', REPO = 'https://github.com/julio004/trazo-code';
const INDEXNOW = 'b7d1f0c25e9a4c38a6f27e41d8053b9c'; // public by design: proves to IndexNow that the site is ours
const LANGS = ['en', 'es'];
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const PAGES = {
  home: { path: ['', 'es/'], title: ['Trazo Code: the open 2D code you can draw by hand', 'Trazo Code: el código 2D abierto que se dibuja a mano'],
    about: ['An open source alternative to QR codes, made of pen strokes. Print it or draw it by hand; designed to be read when bent, wrinkled or stained. Free reader and creator, no install.', 'Una alternativa abierta al código QR, hecha de trazos. Se imprime o se dibuja a mano y está pensada para leerse doblada, arrugada o manchada. Lector y creador gratis, sin instalar.'] },
  spec: { path: ['specification/', 'es/especificacion/'], doc: ['SPECIFICATION', 'ESPECIFICACION'], title: ['Trazo Code specification, draft 0.1', 'Especificación de Trazo Code, borrador 0.1'],
    about: ['The full Trazo Code format: geometry, text encoding, polar error correction, placement, reading, drawing by hand and test vectors.', 'El formato completo de Trazo Code: geometría, codificación del texto, corrección de errores polar, colocación, lectura, dibujo a mano y vectores de prueba.'] },
  market: { path: ['comparison/', 'es/comparacion/'], doc: ['MARKET', 'MERCADO'], title: ['Trazo Code compared with QR, DataGlyphs, Claycode and others', 'Trazo Code comparado con QR, DataGlyphs, Claycode y otros'],
    about: ['Which 2D codes can be drawn by hand, survive bending, carry data and correct errors: QR, DataGlyphs, Claycode, Pen code, Artcodes, Meshtag and Trazo Code.', 'Qué códigos 2D se dibujan a mano, aguantan dobleces, llevan datos y corrigen errores: QR, DataGlyphs, Claycode, Pen code, Artcodes, Meshtag y Trazo Code.'] },
  cases: { path: ['use-cases/', 'es/usos/'], title: ['Trazo Code use cases: fabric, bottles, labels, games, tattoos', 'Usos de Trazo Code: ropa, botellas, etiquetas, juegos, tatuajes'],
    about: ['Where a code made of pen strokes helps and where a QR code is better: drawn by hand, on fabric, on bottles, on dirty labels, in games and on skin.', 'Dónde ayuda un código hecho de trazos y dónde conviene un QR: a mano, en tela, en botellas, en etiquetas sucias, en juegos y en la piel.'] },
  ...Object.fromEntries(USES.map((u) => [u.img, { ...u, use: true }])),
};

/** Both languages live side by side in the templates: [[English||Spanish]]. */
export const pick = (html, i) => html.replace(/\[\[([\s\S]*?)\|\|([\s\S]*?)\]\]/g, (_, en, es) => (i ? es : en));

function qr(text) {
  const { size, data } = QRCode.create(text, { errorCorrectionLevel: 'M' }).modules;
  let d = '';
  for (let i = 0; i < data.length; i++) if (data[i]) d += `M${i % size} ${Math.floor(i / size)}h1v1h-1z`;
  return { size, d };
}

function shell(key, i, body, data) {
  const page = PAGES[key], base = '../'.repeat(page.path[i].split('/').length - 1), other = 1 - i;
  const to = (k) => base + PAGES[k].path[i], home = to('home') || './';
  const swap = `${base}${page.path[other]}${key === 'home' && other === 0 ? '?en' : ''}` || './';
  const ld = JSON.stringify({ '@context': 'https://schema.org', '@graph': data }).replace(/</g, '\\u003c');
  return pick(`<!DOCTYPE html>
<html lang="${LANGS[i]}">
<head>
<meta charset="utf-8">
<title>${esc(page.title[i])}</title>
<meta name="description" content="${esc(page.about[i])}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#2438c9">
<link rel="canonical" href="${SITE}${page.path[i]}">
${LANGS.map((l, n) => `<link rel="alternate" hreflang="${l}" href="${SITE}${page.path[n]}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${SITE}${page.path[0]}">
<meta property="og:type" content="${page.doc || page.use ? 'article' : 'website'}">
<meta property="og:site_name" content="Trazo Code">
<meta property="og:title" content="${esc(page.title[i])}">
<meta property="og:description" content="${esc(page.about[i])}">
<meta property="og:url" content="${SITE}${page.path[i]}">
<meta property="og:locale" content="[[en_US||es_MX]]">
<meta property="og:image" content="${SITE}img/social.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="[[A Trazo Code drawn on squared paper||Un Trazo Code dibujado en papel cuadriculado]]">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${base}icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${base}icons/apple-180.png">
<link rel="preload" href="${base}fonts/atkinson.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}site.css">
${key === 'home' && i === 0 ? '<script src="start.js"></script>\n' : ''}<script type="application/ld+json">${ld}</script>
<script type="module" src="${base}site.js"></script>
</head>
<body class="${page.use ? 'use' : key}">
<a class="skip" href="#main">[[Skip to content||Ir al contenido]]</a>
<header class="bar">
  <a class="brand" href="${home}"><img src="${base}icons/icon.svg" width="34" height="34" alt="">Trazo Code</a>
  <nav aria-label="[[Main||Principal]]">
    <a class="wide" href="${key === 'home' ? '' : home}#how">[[How it works||Cómo funciona]]</a>
    <a class="wide" href="${to('cases')}">[[Use cases||Usos]]</a>
    <a class="wide" href="${to('spec')}">[[Specification||Especificación]]</a>
    <a class="wide" href="${to('market')}">[[Compare||Comparar]]</a>
    <a href="${REPO}">GitHub</a>
    <a href="${swap}" data-lang="${LANGS[other]}" hreflang="${LANGS[other]}" lang="${LANGS[other]}">[[Español||English]]</a>
    <a class="wide app" href="${base}app/">[[Open the app||Abrir la app]]</a>
  </nav>
</header>
<main id="main">
${body.replaceAll('{{base}}', base).replaceAll('{{repo}}', REPO)}
</main>
<footer>
  <div class="cols">
    <div><b>Trazo Code</b><p>[[An independent open source project. Nobody pays to use it, and nobody needs permission.||Un proyecto independiente de código abierto. Nadie paga por usarlo ni necesita permiso.]]</p></div>
    <ul><li><a href="${base}app/?camera">[[Read a code||Leer un código]]</a></li><li><a href="${base}app/#crear">[[Create a code||Crear un código]]</a></li><li><a href="${key === 'home' ? '' : home}#faq">[[Questions||Preguntas]]</a></li></ul>
    <ul><li><a href="${to('cases')}">[[Use cases||Casos de uso]]</a></li><li><a href="${to('spec')}">[[Specification||Especificación]]</a></li><li><a href="${to('market')}">[[Comparison||Comparación]]</a></li><li><a href="${REPO}/blob/main/CHANGELOG.md">[[Changes||Cambios]]</a></li></ul>
    <ul><li><a href="${REPO}">GitHub</a></li><li><a href="${REPO}/blob/main/CONTRIBUTING.md">[[Contribute||Colaborar]]</a></li><li><a href="${REPO}/issues">[[Report a problem||Avisar de un problema]]</a></li></ul>
  </div>
  <p class="legal">[[Code: Apache 2.0. Specification and documents: CC BY 4.0. "QR Code" is a registered trademark of DENSO WAVE INCORPORATED; this project is not related to it.||Código: Apache 2.0. Especificación y documentos: CC BY 4.0. "QR Code" es una marca registrada de DENSO WAVE INCORPORATED; este proyecto no tiene relación con ella.]]</p>
</footer>
</body>
</html>
`, i);
}

function home(i, handDrawn) {
  const bar = (v, who) => `<span class="track"><svg viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true"><rect class="${who}" width="${v}" height="1"/></svg><i>${v}%</i></span>`;
  const test = qr('https://trazocode.com'), open = qr(`${SITE}app/?camera`);
  const hola = encode('hola', { level: 'M' });
  const fill = {
    count: hola.width * hola.height,
    hand: handDrawn(hola, i ? 'La palabra hola escrita en Trazo Code' : 'The word hola written in Trazo Code'),
    bars: RESULTS.map(([en, es, t, q]) => `<div class="pair"><span>${i ? es : en}</span>${bar(t, 'kt')}${bar(q, 'kq')}</div>`).join(''),
    faq: FAQ.map((f) => `<details><summary>${esc(f[i][0])}</summary><p>${esc(f[i][1])}</p></details>`).join(''),
    qrSize: test.size, qrPath: test.d,
    phoneQR: `<svg viewBox="-3 -3 ${open.size + 6} ${open.size + 6}" role="img" aria-label="QR: trazocode.com"><path d="${open.d}" shape-rendering="crispEdges"/></svg>`,
    phoneTrazo: toSVG(encode(i ? '¡Funciona! Acabas de leer trazos.' : 'It works! You just read pen strokes.', { level: 'H' }), { label: 'trazocode.com', ink: '#10183f' }).replace('<svg ', '<svg role="img" aria-label="Trazo Code" '),
  };
  const id = `${SITE}#project`, text = PAGES.home;
  const data = [
    { '@type': 'WebSite', '@id': `${SITE}#site`, name: 'Trazo Code', url: SITE, inLanguage: LANGS, description: text.about[i] },
    { '@type': 'SoftwareApplication', '@id': id, name: 'Trazo Code', url: `${SITE}app/`, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any (web browser)', softwareVersion: '0.1.0', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, license: 'https://www.apache.org/licenses/LICENSE-2.0', sameAs: [REPO], image: `${SITE}img/social.png`, description: text.about[i], inLanguage: LANGS },
    { '@type': 'SoftwareSourceCode', name: 'trazo-code', codeRepository: REPO, programmingLanguage: ['JavaScript', 'Python'], license: 'https://www.apache.org/licenses/LICENSE-2.0', targetProduct: { '@id': id } },
    { '@type': 'FAQPage', inLanguage: LANGS[i], mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f[i][0], acceptedAnswer: { '@type': 'Answer', text: f[i][1] } })) },
  ];
  return shell('home', i, pick(read('site/home.html'), i).replace(/\{\{(\w+)\}\}/g, (all, k) => fill[k] ?? all), data);
}

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
function article(key, i) {
  const page = PAGES[key], files = Object.values(PAGES).filter((p) => p.doc), heads = [];
  const md = read(`docs/${page.doc[i]}.md`).replace(/^(\*\*English\*\*|\[English\]).*\n/m, '');
  const html = marked.parse(md, { async: false })
    .replace(/<h2>(.*?)<\/h2>/g, (_, t) => { const s = slug(t.replace(/<[^>]+>|&\w+;/g, '')); heads.push([s, t]); return `<h2 id="${s}">${t}</h2>`; })
    .replace(/<table>/g, '<div class="scroll" tabindex="0"><table>').replace(/<\/table>/g, '</table></div>')
    .replace(/<pre>/g, '<pre tabindex="0">')
    .replace(/href="(?!https?:|#)([^"]+)"/g, (_, f) => {
      for (const p of files) for (const n of [0, 1]) if (f === `${p.doc[n]}.md`) return `href="{{base}}${p.path[n]}"`;
      return `href="${new URL(f, `${REPO}/blob/main/docs/`)}"`;
    });
  const toc = `<nav class="toc" aria-label="[[On this page||En esta página]]"><b>[[On this page||En esta página]]</b><ul>${heads.map(([s, t]) => `<li><a href="#${s}">${t}</a></li>`).join('')}</ul><p><a href="${REPO}/blob/main/docs/${page.doc[i]}.md">[[Source on GitHub||Fuente en GitHub]]</a></p></nav>`;
  const url = SITE + page.path[i];
  return shell(key, i, pick(`<div class="band read">${toc}<article>${html}</article></div>`, i), [
    { '@type': 'TechArticle', headline: page.title[i], description: page.about[i], url, inLanguage: LANGS[i], isAccessibleForFree: true, license: 'https://creativecommons.org/licenses/by/4.0/', image: `${SITE}img/social.png`, author: { '@type': 'Organization', name: 'Trazo Code', url: SITE }, about: { '@id': `${SITE}#project` } },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Trazo Code', item: SITE + PAGES.home.path[i] }, { '@type': 'ListItem', position: 2, name: page.title[i], item: url }] },
  ]);
}

const crumbs = (i, ...keys) => ({ '@type': 'BreadcrumbList', itemListElement: ['home', ...keys].map((k, n) => ({ '@type': 'ListItem', position: n + 1, name: k === 'home' ? 'Trazo Code' : k === 'cases' ? ['Use cases', 'Casos de uso'][i] : PAGES[k].name[i], item: SITE + PAGES[k].path[i] })) });

function useCase(key, i, handDrawn) {
  const page = PAGES[key], url = SITE + page.path[i], text = page.example[i], symbol = encode(text, { level: page.level });
  const label = esc(['Trazo Code that says: ', 'Trazo Code que dice: '][i] + text);
  const code = page.pen ? handDrawn(symbol, label) : toSVG(symbol, { label: 'trazocode.com', ink: '#10183f' }).replace('<svg ', `<svg role="img" aria-label="${label}" `);
  const html = marked.parse(page.body[i], { async: false })
    .replaceAll('href="~/', 'href="{{base}}').replaceAll('%7B%7Brepo%7D%7D', '{{repo}}')
    .replace(/<table>/g, '<div class="scroll" tabindex="0"><table>').replace(/<\/table>/g, '</table></div>');
  const others = USES.map((u) => `<li><a href="{{base}}${u.path[i]}"${u.img === key ? ' aria-current="page"' : ''}>${esc(u.name[i])}</a></li>`).join('');
  return shell(key, i, pick(`<div class="band read"><nav class="toc" aria-label="[[Use cases||Casos de uso]]"><b><a href="{{base}}${PAGES.cases.path[i]}">[[Use cases||Casos de uso]]</a></b><ul>${others}</ul></nav><article>
<h1>${esc(page.name[i])}</h1>
<p class="lead">${esc(page.lead[i])}</p>
<div class="pics"><figure><img src="{{base}}img/${page.img}.webp" width="640" height="640" alt="${esc(page.alt[i])}"><figcaption>[[Simulated photo.||Foto simulada.]]</figcaption></figure>
<figure class="try">${code}<figcaption>[[Try it: open <b>trazocode.com</b> on your phone and point it here.||Pruébalo: abre <b>trazocode.com</b> en tu celular y apunta aquí.]]</figcaption></figure></div>
${html}
<div class="acts"><a class="go" href="{{base}}app/#crear">[[Create a code||Crear un código]]</a><a class="alt" href="{{base}}app/?camera">[[Read a code||Leer un código]]</a></div>
</article></div>`, i), [
    { '@type': 'Article', headline: page.title[i], description: page.about[i], url, inLanguage: LANGS[i], isAccessibleForFree: true, image: `${SITE}img/${page.img}.webp`, author: { '@type': 'Organization', name: 'Trazo Code', url: SITE }, about: { '@id': `${SITE}#project` } },
    crumbs(i, 'cases', key),
  ]);
}

function useCases(i) {
  const page = PAGES.cases, cards = USES.map((u) => `<li><a href="{{base}}${u.path[i]}"><img src="{{base}}img/${u.img}.webp" width="640" height="640" loading="lazy" alt=""><b>${esc(u.name[i])}</b></a><p>${esc(u.lead[i])}</p></li>`).join('');
  return shell('cases', i, pick(`<section class="band"><h1>[[Use cases||Casos de uso]]</h1>
<p class="intro">[[A code made of strokes helps where a QR code has trouble: drawn with a pen, bent, wrinkled or dirty. If the surface is flat and strangers must scan it with their camera app, use a QR code.||Un código hecho de trazos ayuda donde al QR le cuesta: dibujado con bolígrafo, doblado, arrugado o sucio. Si la superficie es plana y debe escanearlo gente desconocida con la cámara, usa un QR.]]</p>
<ul class="cards">${cards}</ul>
<p class="small">[[The pictures are simulated, and so are the figures on these pages. Trazo Code is a draft: the format may change until version 1.0.||Las fotos son simuladas, y también las cifras de estas páginas. Trazo Code es un borrador: el formato puede cambiar hasta la versión 1.0.]]</p></section>`, i), [
    { '@type': 'CollectionPage', name: page.title[i], description: page.about[i], url: SITE + page.path[i], inLanguage: LANGS[i], about: { '@id': `${SITE}#project` }, mainEntity: { '@type': 'ItemList', itemListElement: USES.map((u, n) => ({ '@type': 'ListItem', position: n + 1, name: u.name[i], url: SITE + u.path[i] })) } },
    crumbs(i, 'cases'),
  ]);
}

function notFound() {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Page not found - Trazo Code</title><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="icon" href="/icons/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/site.css"></head>
<body><header class="bar"><a class="brand" href="/"><img src="/icons/icon.svg" width="34" height="34" alt="">Trazo Code</a></header>
<main class="hero lost"><div class="words"><h1>This page does not exist</h1><p class="lead">The address may have changed. If you found a code, you can still read it here.</p><p class="lead" lang="es">Esta página no existe. Si encontraste un código, aquí puedes leerlo.</p><div class="acts"><a class="go" href="/app/?camera">Read a code / Leer un código</a><a class="alt" href="/">Home / Inicio</a></div></div></main></body></html>
`;
}

function llms() {
  const url = (k, i = 0) => SITE + PAGES[k].path[i];
  return `# Trazo Code

> Trazo Code is an open source 2D code, like a QR code, made of pen strokes. Every cell of a grid holds one stroke in one of four directions, which stands for two bits. It can be printed or drawn by hand, and it is designed to be read when bent, wrinkled or stained. Status: draft 0.1; the format may still change.

- Reader and creator: ${SITE}app/ (web app, free, no install, works offline, in English and Spanish)
- Phone camera apps do not read it on their own. Open trazocode.com, which is written under every code, and tap "Read a code".
- Capacity: about 140 to 500 characters, depending on the error correction level.
- Error correction: polar code with list decoding, and a 24-bit checksum. No finder patterns and no header.
- Optional password: AES-256-GCM.
- License: Apache 2.0 for the code, CC BY 4.0 for the specification. Free for commercial use.
- Evidence so far: its author has read printed and hand-drawn codes with real phones, on paper and on skin; there is no measured test with real phones yet. The figures are from simulated photos: over 1350 simulated photos per code, Trazo Code was read 84% of the time and QR 38%, with the same area, damage and camera.
- QR is the better choice when every phone must read the code with no help, or for thousands of characters.

## Documents

- [Specification](${url('spec')}): the complete format, enough to write a compatible encoder and reader
- [Comparison with other codes](${url('market')}): QR, DataGlyphs, Claycode, Pen code, Artcodes, Meshtag and others
- [Everything in one text file](${SITE}llms-full.txt): README, specification and comparison

## Use cases

${USES.map((u) => `- [${u.name[0]}](${SITE}${u.path[0]}): ${u.about[0]}`).join('\n')}

## Use it from code or from an AI assistant

- JavaScript: \`npm install trazo-code\`, then \`import { encode, toSVG, read } from 'trazo-code'\`. \`toSVG(encode('text', { level: 'H' }), { label: 'trazocode.com' })\` returns an SVG string; \`read(imageData)\` returns \`{ text, ... }\` or null.
- AI assistants (MCP server): \`npx -y trazo-code-mcp\`. Tools: \`create_trazo_code\` and \`read_trazo_code\`. In Claude Code: \`claude mcp add trazo-code -- npx -y trazo-code-mcp\`
- [Source on GitHub](${REPO}): JavaScript library without dependencies, Python version, app and benchmarks
- [Test vectors](https://raw.githubusercontent.com/julio004/trazo-code/main/docs/vectores.json)

## Questions

${FAQ.map(([en]) => `- ${en[0]} ${en[1]}`).join('\n')}

## Español

- [Inicio](${url('home', 1)})
- [Especificación](${url('spec', 1)})
- [Comparación con otros códigos](${url('market', 1)})
- [Casos de uso](${url('cases', 1)})
`;
}

/** Date of the last change, for the sitemap. */
function changed() {
  try { return execFileSync('git', ['log', '-1', '--format=%cs'], { encoding: 'utf8' }).trim(); } catch { return ''; }
}

export async function writeSite(out) {
  const { handDrawn } = await import(pathToFileURL(join(out, 'hand.js')));
  const put = (f, s) => { mkdirSync(dirname(join(out, f)), { recursive: true }); writeFileSync(join(out, f), s); };
  const write = (k, p, i) => (p.doc ? article(k, i) : p.use ? useCase(k, i, handDrawn) : k === 'cases' ? useCases(i) : home(i, handDrawn));
  for (const i of [0, 1]) for (const [k, p] of Object.entries(PAGES)) put(`${p.path[i]}index.html`, write(k, p, i));
  put('404.html', notFound());
  put('llms.txt', llms());
  put('llms-full.txt', [read('README.md'), read('docs/SPECIFICATION.md'), read('docs/MARKET.md')].join('\n\n---\n\n'));
  put('robots.txt', `# Everyone is welcome, AI assistants included. Summary for them: ${SITE}llms.txt\nUser-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
  const day = changed(), when = day && `<lastmod>${day}</lastmod>`;
  const links = (p) => [...LANGS, 'x-default'].map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${SITE}${p.path[l === 'es' ? 1 : 0]}"/>`).join('');
  put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${Object.values(PAGES).flatMap((p) => p.path.map((u) => `<url><loc>${SITE}${u}</loc>${when}${links(p)}</url>`)).join('\n')}\n<url><loc>${SITE}app/</loc>${when}</url>\n</urlset>\n`);
  put(`${INDEXNOW}.txt`, INDEXNOW);
}
