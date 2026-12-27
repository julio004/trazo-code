// Page for the picture shown when the site is shared. After `npm run web`: node tools/build-social.js, then
// msedge --headless --window-size=1200,630 --screenshot=site/img/social.png dist/social.html
import { writeFileSync } from 'node:fs';
import { encode } from '../src/trazo.js';
import { handDrawn } from '../dist/hand.js';

writeFileSync(new URL('../dist/social.html', import.meta.url), `<!DOCTYPE html><meta charset="utf-8"><style>
@font-face{font-family:Atkinson;src:url(fonts/atkinson.woff2);font-weight:200 800}
body{margin:0;width:1200px;height:630px;overflow:hidden;background:#2438c9;color:#fff;font:34px/1.3 Atkinson;display:grid;grid-template-columns:610px 590px}
div{padding:0 40px 0 64px;align-self:center}h1{margin:0 0 26px;font-size:92px;line-height:.96;font-weight:800;letter-spacing:-.02em}p{margin:0}
b{display:inline-block;margin-top:34px;background:#ffe14d;color:#10183f;padding:8px 20px;border-radius:10px}
section{background:#fff;margin-top:48px;border-radius:14px 0 0 0;box-shadow:-18px 18px 0 #15228a;overflow:hidden}svg{display:block;width:590px;height:582px;overflow:visible}</style>
<div><h1>Trazo Code</h1><p>The open 2D code<br>you can draw by hand</p><b>trazocode.com</b></div><section>${handDrawn(encode('hola', { level: 'M' }), '')}</section>`);
