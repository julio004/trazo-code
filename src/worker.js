// Runs the reader off the main thread. Message in: { id, data, width, height, maxTime }. Out: { id, hit, ms }.
import { read } from './detect.js';

self.onmessage = ({ data: m }) => {
  const t = performance.now();
  const hit = read({ data: m.data, width: m.width, height: m.height }, { maxTime: m.maxTime });
  self.postMessage({ id: m.id, hit, ms: performance.now() - t });
};
