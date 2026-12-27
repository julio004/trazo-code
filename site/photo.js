// Takes one simulated photo off the main thread, with the same camera as the benchmarks.
import { rgba, rng, shoot } from './camera.js';

const papers = {};
self.onmessage = ({ data: m }) => {
  if (m.paper) { papers[m.name] = m.paper; return; }
  const { data, width, height } = rgba(shoot(papers[m.name], rng(m.seed), m.options));
  self.postMessage({ id: m.id, data, width, height }, [data.buffer]);
};
