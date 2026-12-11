import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { createBrickSampler, generateBrickFields } from '../src/core/materials/brick.js';
import { encodePng } from '../src/output/png-bytes.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const folder = path.join(root, 'validation/m4-brick');
await fs.mkdir(folder, { recursive: true });
const digest = values => createHash('sha256').update(new Uint8Array(values.buffer, values.byteOffset, values.byteLength)).digest('hex');
const referenceStart = performance.now();
const reference = generateBrickFields({}, 256);
const referenceMs = performance.now() - referenceStart;
const { settings, seeds, generatorVersion } = reference;
const seams = [];
for (const columns of [1, 3, 8, 32]) for (const rows of [2, 6, 64]) for (const seed of [0, 42, 4294967295]) {
  const { sample } = createBrickSampler({ columns, rows, seed, damage: 0.8 });
  let maxPeriodError = 0, maxBoundaryDifference = 0, maxBoundarySlopeDifference = 0;
  for (let probe = 0; probe < 33; probe++) for (const axis of [0, 1]) {
    const t = (probe + 0.371) / 33;
    const at = coordinate => axis ? sample(t, coordinate) : sample(coordinate, t);
    for (const coordinate of [-0.371, -1e-7, 0, 1e-7, 0.137, 0.793]) {
      const a = at(coordinate), b = at(coordinate + 1);
      for (const key of Object.keys(a)) maxPeriodError = Math.max(maxPeriodError, Math.abs(a[key] - b[key]));
    }
    const epsilon = 1e-7, left = at(-epsilon), center = at(0), right = at(epsilon);
    // IDs and per-brick colors are categorical; only continuous fields have seam slopes.
    for (const key of ['brickMask', 'mortarMask', 'damageMask', 'height', 'surfaceNoise']) {
      maxBoundaryDifference = Math.max(maxBoundaryDifference, Math.abs(left[key] - right[key]));
      maxBoundarySlopeDifference = Math.max(maxBoundarySlopeDifference, Math.abs((right[key] - 2 * center[key] + left[key]) / epsilon));
    }
  }
  assert.equal(maxPeriodError, 0);
  assert.ok(maxBoundaryDifference < 0.001);
  assert.ok(maxBoundarySlopeDifference < 2);
  seams.push({ columns, rows, seed, maxPeriodError, maxBoundaryDifference, maxBoundarySlopeDifference });
}

const resolutions = [];
for (const size of [256, 512, 1024, 2048]) {
  const start = performance.now();
  const result = size === 256 ? reference : generateBrickFields(settings, size);
  const ms = size === 256 ? referenceMs : performance.now() - start;
  let maxSameUVError = 0;
  for (const key of Object.keys(reference.fields)) for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const actual = result.fields[key][y * size / 256 * size + x * size / 256];
    maxSameUVError = Math.max(maxSameUVError, Math.abs(actual - reference.fields[key][y * 256 + x]));
  }
  assert.equal(maxSameUVError, 0);
  const hashes = Object.fromEntries(Object.entries(result.fields).map(([key, values]) => [key, digest(values)]));
  const bytes = Object.values(result.fields).reduce((sum, values) => sum + values.byteLength, 0);
  resolutions.push({ size, generationMs: ms, fieldBytes: bytes, maxSameUVError, hashes });
  console.log(`${size}px: ${maxSameUVError} same-UV error, ${(bytes / 1024 / 1024).toFixed(2)} MiB fields, ${ms.toFixed(1)}ms`);
}

// Four 256px quadrants, opaque grayscale; image labels are documented in M4_BRICK_CORE.md.
function mosaic(quadrants) {
  const size = 512, pixels = new Uint8ClampedArray(size * size * 4);
  for (let tile = 0; tile < 4; tile++) for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const offset = (((tile >> 1) * 256 + y) * size + (tile % 2) * 256 + x) * 4;
    const value = Math.round(quadrants[tile][y * 256 + x] * 255);
    pixels[offset] = pixels[offset + 1] = pixels[offset + 2] = value;
    pixels[offset + 3] = 255;
  }
  return encodePng(pixels, size);
}
const fields = reference.fields;
await fs.writeFile(path.join(folder, 'fields.png'), mosaic([fields.height, fields.brickMask, fields.damageMask, fields.surfaceNoise]));
await fs.writeFile(path.join(folder, 'tiled-height.png'), mosaic(Array(4).fill(fields.height)));
const comparisonSeeds = [0, 42, 73, 4294967295];
const heights = comparisonSeeds.map(seed => generateBrickFields({ seed }, 256).fields.height);
await fs.writeFile(path.join(folder, 'seed-comparison.png'), mosaic(heights));
const report = {
  generatedAt: new Date().toISOString(),
  environment: { node: process.version, os: `${os.platform()} ${os.release()}`, cpu: os.cpus()[0].model },
  generatorVersion, settings, seeds,
  method: 'Node CPU core only; 36 seam settings, 33 off-grid probes per axis, shifted UV and both seam neighborhoods. Default seven fields at 256/512/1024/2048, compared at the same 256-grid UVs. No browser, Worker, derived maps or shader validation. Timings are single runs, not a benchmark. 256px timing includes cold sampler creation.',
  seams, resolutions, comparisonSeeds,
};
await fs.writeFile(path.join(folder, 'report.json'), JSON.stringify(report, null, 2) + '\n');
console.log('Wrote brick masks, seed comparison, 2x2 height tile and report.');
