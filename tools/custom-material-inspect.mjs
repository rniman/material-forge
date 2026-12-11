import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { unzipSync } from 'fflate';
import { root } from './build.mjs';
import { createCustomProject, parseCustomProject } from '../src/settings/custom-project.js';
import { generateCustomMaterial } from '../src/core/materials/custom.js';
import { BRICK_MAPS } from '../src/settings/brick-workspace.js';
import { createJobRunner } from '../src/worker/jobs.js';
import { encodePng } from '../src/output/png-bytes.js';

const folder = path.join(root, 'validation/custom-material');
await fs.mkdir(folder, { recursive: true });
const document = createCustomProject({
  geometry: { noiseType: 'stripes', scale: 5, patternAngle: 35, useBlend: true, blend2Type: 'worley', blend2Scale: 12, blendMode: 'multiply', blendOpacity: 0.65, seed: -73, filterEnabled: true, filterBlurAmt: 1 },
  mapSettings: { lowColor: '#333a48', highColor: '#b9a589', roughness: 0.72, roughnessVariation: 0.35, roughnessHeightInfluence: -0.15 },
  output: { name: 'custom-sample', resolution: 256 },
});
const runner = createJobRunner(), progress = [];
const result = runner.run({ kind: 'custom-material-zip', document }, status => progress.push(status));
const files = unzipSync(result.bytes), restored = parseCustomProject(new TextDecoder().decode(files['project.json']));
assert.deepEqual(restored, document);
const expected = generateCustomMaterial(restored.settings.geometry, 256, restored.settings.mapSettings);
const manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']));
await fs.writeFile(path.join(folder, 'sample.zip'), result.bytes);
await fs.writeFile(path.join(folder, 'project.json'), files['project.json']);
await fs.writeFile(path.join(folder, 'manifest.json'), files['manifest.json']);
const maps = [];
for (const map of BRICK_MAPS) {
  const bytes = files[manifest.files[map].filename], buffer = Buffer.from(bytes), chunks = [];
  assert.equal(buffer.readUInt32BE(16), 256); assert.equal(buffer.readUInt32BE(20), 256);
  assert.equal(buffer[24], 8); assert.equal(buffer[25], 6);
  for (let offset = 8; offset < buffer.length;) {
    const length = buffer.readUInt32BE(offset);
    if (buffer.toString('ascii', offset + 4, offset + 8) === 'IDAT') chunks.push(buffer.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  const rows = inflateSync(Buffer.concat(chunks)), pixels = new Uint8ClampedArray(256 * 256 * 4);
  for (let y = 0; y < 256; y++) { const offset = y * 1025; assert.equal(rows[offset], 0); pixels.set(rows.subarray(offset + 1, offset + 1025), y * 1024); }
  assert.deepEqual(pixels, expected.maps[map]);
  for (let offset = 3; offset < pixels.length; offset += 4) assert.equal(pixels[offset], 255);
  assert.deepEqual(runner.run({ kind: 'custom-material-png', document: restored, map }).bytes, bytes);
  await fs.writeFile(path.join(folder, `${map}.png`), bytes);
  maps.push({ map, size: 256, rgbaSha256: createHash('sha256').update(pixels).digest('hex'), restoredPixelsMatch: true, singleMatchesZip: true });
}
const gallery = new Uint8ClampedArray(512 * 512 * 4);
for (let offset = 0; offset < gallery.length; offset += 4) gallery.set([25, 30, 39, 255], offset);
// Top: Base Color / Normal. Bottom: Roughness / AO. Height has its own PNG.
for (const [index, map] of ['baseColor', 'normal', 'roughness', 'ao'].entries()) {
  const ox = index % 2 * 256, oy = Math.floor(index / 2) * 256;
  for (let y = 0; y < 256; y++) gallery.set(expected.maps[map].subarray(y * 1024, (y + 1) * 1024), ((oy + y) * 512 + ox) * 4);
}
await fs.writeFile(path.join(folder, 'maps.png'), encodePng(gallery, 512));
const report = { generatedAt: new Date().toISOString(), node: process.version, document, maps, progress,
  zip: { bytes: result.bytes.length, sha256: createHash('sha256').update(result.bytes).digest('hex'), entries: Object.keys(files) },
  method: 'Generate ZIP, restore JSON and compare five independently decoded PNGs against the core. Compare single PNG bytes. Not a browser/GPU/download test.' };
await fs.writeFile(path.join(folder, 'report.json'), JSON.stringify(report, null, 2) + '\n');
console.log('Verified custom project restore, five PNGs and full ZIP; wrote validation/custom-material/.');
