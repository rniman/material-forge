import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { generateBrickMaterial } from '../src/core/materials/brick-maps.js';
import { encodePng } from '../src/output/png-bytes.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const folder = path.join(root, 'validation/m4-brick-maps');
await fs.mkdir(folder, { recursive: true });
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const start = performance.now();
const reference = generateBrickMaterial({}, 256);
const referenceMs = performance.now() - start;
const resolutions = [];
for (const size of [256, 512, 1024, 2048]) {
  const started = performance.now();
  const result = size === 256 ? reference : generateBrickMaterial(reference.settings, size, reference.mapSettings);
  const ms = size === 256 ? referenceMs : performance.now() - started;
  const maps = {};
  for (const [key, pixels] of Object.entries(result.maps)) {
    let maxSameUVByteError = 0;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) for (let channel = 0; channel < 4; channel++) {
      const index = (y * size / 256 * size + x * size / 256) * 4 + channel;
      maxSameUVByteError = Math.max(maxSameUVByteError, Math.abs(pixels[index] - reference.maps[key][(y * 256 + x) * 4 + channel]));
    }
    assert.equal(maxSameUVByteError, 0, `${size}/${key}`);
    for (let index = 3; index < pixels.length; index += 4) assert.equal(pixels[index], 255, `${key} alpha`);
    maps[key] = { rgbaSha256: hash(pixels), bytes: pixels.byteLength, maxSameUVByteError };
  }
  const retainedBytes = [...Object.values(result.fields), ...Object.values(result.maps)].reduce((sum, values) => sum + values.byteLength, 0);
  resolutions.push({ size, generationMs: ms, retainedBytes, maps });
  console.log(`${size}px five maps: ${ms.toFixed(1)}ms, ${(retainedBytes / 1024 / 1024).toFixed(2)} MiB retained, same-UV byte error 0`);
}

const draft = generateBrickMaterial(reference.settings, 96, reference.mapSettings);
const draftComparison = {};
for (const key of Object.keys(reference.maps)) {
  let maxByteError = 0, totalByteError = 0;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) for (let channel = 0; channel < 3; channel++) {
    const difference = Math.abs(draft.maps[key][(y * 3 * 96 + x * 3) * 4 + channel] - reference.maps[key][(y * 8 * 256 + x * 8) * 4 + channel]);
    maxByteError = Math.max(maxByteError, difference); totalByteError += difference;
  }
  if (['baseColor', 'height', 'roughness'].includes(key)) assert.equal(maxByteError, 0);
  draftComparison[key] = { maxByteError, meanByteError: totalByteError / (32 * 32 * 3) };
}

// Independent zlib decoder checks opaque RGBA PNG rows (our encoder writes filter 0).
function verifyPng(bytes, expected, size) {
  const data = Buffer.from(bytes), chunks = [];
  assert.deepEqual([...data.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(data.readUInt32BE(16), size); assert.equal(data.readUInt32BE(20), size);
  assert.equal(data[24], 8); assert.equal(data[25], 6);
  for (let offset = 8; offset < data.length;) {
    const length = data.readUInt32BE(offset), kind = data.toString('ascii', offset + 4, offset + 8);
    if (kind === 'IDAT') chunks.push(data.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  const rows = inflateSync(Buffer.concat(chunks));
  assert.equal(rows.length, size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    const start = y * (size * 4 + 1);
    assert.equal(rows[start], 0);
    assert.deepEqual(new Uint8ClampedArray(rows.subarray(start + 1, start + 1 + size * 4)), expected.subarray(y * size * 4, (y + 1) * size * 4));
  }
}
const pngs = [];
for (const [key, pixels] of Object.entries(reference.maps)) {
  const bytes = encodePng(pixels, 256);
  verifyPng(bytes, pixels, 256);
  const filename = `${key}.png`;
  await fs.writeFile(path.join(folder, filename), bytes);
  pngs.push({ filename, size: 256, bytes: bytes.length, decodedPixelsMatch: true });
}

function mosaic(quadrants) {
  const size = 512, pixels = new Uint8ClampedArray(size * size * 4);
  for (let tile = 0; tile < 4; tile++) for (let y = 0; y < 256; y++) {
    const destination = (((tile >> 1) * 256 + y) * size + (tile % 2) * 256) * 4;
    pixels.set(quadrants[tile].subarray(y * 256 * 4, (y + 1) * 256 * 4), destination);
  }
  return encodePng(pixels, size);
}
await fs.writeFile(path.join(folder, 'maps.png'), mosaic(['baseColor', 'normal', 'roughness', 'ao'].map(key => reference.maps[key])));
for (const key of ['baseColor', 'normal', 'ao']) await fs.writeFile(path.join(folder, `tiled-${key}.png`), mosaic(Array(4).fill(reference.maps[key])));

const report = {
  generatedAt: new Date().toISOString(),
  environment: { node: process.version, os: `${os.platform()} ${os.release()}`, cpu: os.cpus()[0].model },
  generatorVersion: reference.generatorVersion, geometryVersion: reference.geometryVersion,
  settings: reference.settings, mapSettings: reference.mapSettings, seeds: reference.seeds, mapInfo: reference.mapInfo, metallic: reference.metallic,
  method: 'Node CPU five-map generation at 256/512/1024/2048; compare all maps at identical 256-grid UVs. Separate 96/256 draft comparison at shared 32-grid UVs. Single-run timing includes geometry, Normal and AO. Retained bytes exclude temporary AO and encoding buffers. Five 256px RGBA PNGs independently decoded with node:zlib. No browser, Worker, ZIP, shader or 3D validation.',
  resolutions, draftComparison, pngs,
};
await fs.writeFile(path.join(folder, 'report.json'), JSON.stringify(report, null, 2) + '\n');
console.log('Wrote five PNGs, independent PNG checks, map gallery, tiled views and report.');
