import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { unzipSync } from 'fflate';
import { createBrickProject, parseBrickProject } from '../src/settings/brick-project.js';
import { BRICK_MAPS } from '../src/settings/brick-workspace.js';
import { generateBrickMaterial } from '../src/core/materials/brick-maps.js';
import { createJobRunner } from '../src/worker/jobs.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const folder = path.join(root, 'validation/m4-output');
await fs.mkdir(folder, { recursive: true });
const document = createBrickProject({ geometry: { seed: 73, damage: 0.7 }, mapSettings: { normalY: 'down' }, output: { resolution: 256, name: 'brick-sample' } });
const runner = createJobRunner(), statuses = [];
const result = runner.run({ kind: 'material-zip', document }, status => statuses.push(status));
await fs.writeFile(path.join(folder, 'sample.zip'), result.bytes);
const files = unzipSync(result.bytes), decoder = new TextDecoder();
const restored = parseBrickProject(decoder.decode(files['project.json']));
assert.deepEqual(restored, document);
const expected = generateBrickMaterial(restored.settings.geometry, 256, restored.settings.mapSettings).maps;
const manifest = JSON.parse(decoder.decode(files['manifest.json']));
await fs.writeFile(path.join(folder, 'project.json'), files['project.json']);
await fs.writeFile(path.join(folder, 'manifest.json'), files['manifest.json']);
function decodePng(encoded, size) {
  const data = Buffer.from(encoded), chunks = [];
  assert.deepEqual([...data.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(data.readUInt32BE(16), size); assert.equal(data.readUInt32BE(20), size);
  assert.equal(data[24], 8); assert.equal(data[25], 6);
  for (let offset = 8; offset < data.length;) {
    const length = data.readUInt32BE(offset);
    if (data.toString('ascii', offset + 4, offset + 8) === 'IDAT') chunks.push(data.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  const rows = inflateSync(Buffer.concat(chunks)), pixels = new Uint8ClampedArray(size * size * 4);
  assert.equal(rows.length, size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    const offset = y * (size * 4 + 1); assert.equal(rows[offset], 0);
    pixels.set(rows.subarray(offset + 1, offset + 1 + size * 4), y * size * 4);
  }
  for (let offset = 3; offset < pixels.length; offset += 4) assert.equal(pixels[offset], 255);
  return pixels;
}
const pngs = [];
for (const map of BRICK_MAPS) {
  const encoded = files[manifest.files[map].filename], pixels = decodePng(encoded, 256);
  assert.deepEqual(pixels, expected[map]);
  const single = runner.run({ kind: 'material-png', document: restored, map });
  assert.deepEqual(single.bytes, encoded);
  await fs.writeFile(path.join(folder, `${map}.png`), encoded);
  pngs.push({ map, filename: manifest.files[map].filename, size: 256, rgbaSha256: createHash('sha256').update(pixels).digest('hex'), singleMatchesZip: true, restoredPixelsMatch: true });
}
const report = {
  generatedAt: new Date().toISOString(), environment: { node: process.version, os: `${os.platform()} ${os.release()}` },
  method: 'Node job runner, full five-map ZIP and single PNG at 256px. Restore project.json, generate core maps again and independently decode PNG with node:zlib. Not a browser download or engine test.',
  document, zip: { filename: result.filename, bytes: result.bytes.length, sha256: createHash('sha256').update(result.bytes).digest('hex'), entries: Object.keys(files) },
  statuses, pngs,
};
if (process.argv.includes('--high-resolution')) {
  const baseline = JSON.parse(await fs.readFile(path.join(root, 'validation/m4-brick-maps/report.json'), 'utf8'));
  const reference = baseline.resolutions.find(row => row.size === 2048);
  const document = createBrickProject({ geometry: baseline.settings, mapSettings: baseline.mapSettings, output: { resolution: 2048 } });
  assert.equal(document.generatorVersion, baseline.generatorVersion);
  assert.equal(document.geometryVersion, baseline.geometryVersion);
  const start = performance.now(), output = runner.run({ kind: 'material-zip', document });
  const ms = performance.now() - start, files = unzipSync(output.bytes);
  assert.equal(Object.keys(files).length, 7);
  assert.deepEqual(parseBrickProject(decoder.decode(files['project.json'])), document);
  const manifest = JSON.parse(decoder.decode(files['manifest.json'])), maps = [];
  for (const map of BRICK_MAPS) {
    const pixels = decodePng(files[manifest.files[map].filename], 2048);
    const rgbaSha256 = createHash('sha256').update(pixels).digest('hex');
    assert.equal(rgbaSha256, reference.maps[map].rgbaSha256);
    maps.push({ map, rgbaSha256, matchesPreviousCoreReference: true });
  }
  report.highResolution = { size: 2048, generationAndZipMs: ms, bytes: output.bytes.length, zipSha256: createHash('sha256').update(output.bytes).digest('hex'), maps,
    method: 'One full 2048px five-map ZIP, independent PNG decoding, compare RGBA hashes to the existing version-matched core report. No large archive/image retained.' };
  console.log('Verified full 2048px ZIP: five maps match previous core reference.');
}
await fs.writeFile(path.join(folder, 'report.json'), JSON.stringify(report, null, 2) + '\n');
console.log('Verified project restore, five single PNGs and full ZIP. Wrote validation/m4-output/.');
