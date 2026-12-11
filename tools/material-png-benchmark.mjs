// Run one sample per fresh Node process. Capture peak RSS before decoding the PNG.
import { createHash } from 'node:crypto';
import { createBrickProject } from '../src/settings/brick-project.js';
import { createJobRunner } from '../src/worker/jobs.js';
import { decodeRgbaPng } from './inspect-png.mjs';

const map = process.argv[2] ?? 'height';
const document = createBrickProject({ geometry: { seed: 42, columns: 4, rows: 12 }, output: { resolution: 2048 } });
const runner = createJobRunner();
const start = performance.now();
const { bytes } = runner.run({ kind: 'material-png', map, document });
const ms = performance.now() - start;
const peakMiB = process.resourceUsage().maxRSS / 1024;
const { size, pixels } = decodeRgbaPng(bytes);
console.log(JSON.stringify({ map, size, ms, peakMiB, rgbaSha256: createHash('sha256').update(pixels).digest('hex') }));
