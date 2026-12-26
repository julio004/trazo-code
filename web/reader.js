// Reads one image off the main thread.
// In: { id, data (RGBA), width, height, maxTime, formats }. Out: { id, hits: [{ text, format, size, corners }] }.
import { read } from './trazo/detect.js';
import './vendor/jsqr.js'; // defines self.jsQR

let native = null; // the system QR reader is better than jsQR where it exists (Android, ChromeOS, macOS)
const ready = (async () => {
  try {
    if ((await self.BarcodeDetector?.getSupportedFormats())?.includes('qr_code')) native = new self.BarcodeDetector({ formats: ['qr_code'] });
  } catch { native = null; }
})();

async function readQR(data, width, height) {
  if (native) {
    try {
      const [q] = await native.detect(new ImageData(data, width, height));
      if (q?.rawValue) return { text: q.rawValue, format: 'QR', corners: q.cornerPoints };
      return null;
    } catch { native = null; }
  }
  const q = self.jsQR(data, width, height);
  if (!q?.data) return null;
  const l = q.location;
  return { text: q.data, format: 'QR', corners: [l.topLeftCorner, l.topRightCorner, l.bottomRightCorner, l.bottomLeftCorner] };
}

self.onmessage = async ({ data: m }) => {
  await ready;
  const hits = [];
  try {
    if (m.formats.includes('QR')) { const q = await readQR(m.data, m.width, m.height); if (q) hits.push(q); }
    if (m.formats.includes('Trazo')) {
      const t = read(m, { maxTime: m.maxTime });
      if (t) hits.push({ text: t.text, sealed: t.sealed, level: t.level, width: t.width, height: t.height, format: 'Trazo', size: `${t.width} × ${t.height}`, corners: t.corners });
    }
  } finally {
    self.postMessage({ id: m.id, hits });
  }
};
