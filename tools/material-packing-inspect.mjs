import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { root } from './build.mjs';
import { decodeRgbaPng } from './inspect-png.mjs';
import { createBrickProject } from '../src/settings/brick-project.js';
import { createCustomProject } from '../src/settings/custom-project.js';
import { createSurfaceProject } from '../src/settings/surface-material.js';
import { MATERIAL_PACK_PRESETS, MATERIAL_OUTPUT_MAPS } from '../src/settings/material-packing.js';
import { packedPreviewPixels } from '../src/core/materials/packing.js';
import { encodePng } from '../src/output/png-bytes.js';
import { createJobRunner } from '../src/worker/jobs.js';

const folder = path.join(root, 'validation/material-packing'), runner = createJobRunner(), reports = [];
await fs.mkdir(folder, { recursive: true });
const custom = { version: 1, channels: { r: { source: 'height', invert: true }, g: { source: 'normalG', invert: true }, b: { source: 'const1', invert: true }, a: { source: 'roughness', invert: true } } };
const configs = [...MATERIAL_PACK_PRESETS.map(preset => ({ id: preset.id, packing: preset.settings })), { id: 'custom', packing: custom }];
for (const type of ['brick', 'stone', 'concrete', 'tile', 'custom']) {
  const dir = path.join(folder, type); await fs.mkdir(dir, { recursive: true });
  const create = settings => type === 'brick' ? createBrickProject(settings) : type === 'custom' ? createCustomProject(settings) : createSurfaceProject(type, settings);
  const kind = action => `${type === 'brick' ? '' : `${type}-`}material-${action}`;
  const document = create({ mapSettings: { normalY: 'down' }, output: { resolution: 256, maps: MATERIAL_OUTPUT_MAPS, packing: custom } });
  const archive = runner.run({ kind: kind('zip'), document }), files = unzipSync(archive.bytes), manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']));
  assert.equal(Object.keys(files).length, 8);
  await fs.writeFile(path.join(dir, 'sample.zip'), archive.bytes);
  await fs.writeFile(path.join(dir, 'project.json'), files['project.json']);
  await fs.writeFile(path.join(dir, 'manifest.json'), files['manifest.json']);
  for (const [map, info] of Object.entries(manifest.files)) await fs.writeFile(path.join(dir, `${map}.png`), files[info.filename]);
  const cases = [], gallery = new Uint8ClampedArray(1024 * 1024 * 4);
  for (let i = 0; i < gallery.length; i += 4) gallery.set([25, 30, 39, 255], i);
  for (const [row, config] of configs.entries()) {
    const sample = create({ ...document.settings, output: { ...document.settings.output, packing: config.packing } });
    const png = runner.run({ kind: kind('png'), document: sample, map: 'packed' }), { pixels } = decodeRgbaPng(png.bytes);
    await fs.writeFile(path.join(dir, `${config.id}-packed.png`), png.bytes);
    if (config.id === 'custom') assert.deepEqual(png.bytes, files[manifest.files.packed.filename]);
    for (const [column, channel] of ['rgb', 'r', 'g', 'a'].entries()) {
      const view = packedPreviewPixels(pixels, channel);
      for (let y = 0; y < 256; y++) gallery.set(view.subarray(y * 1024, (y + 1) * 1024), ((row * 256 + y) * 1024 + column * 256) * 4);
    }
    cases.push({ id: config.id, packing: config.packing, filename: `${config.id}-packed.png`, rgbaSha256: createHash('sha256').update(pixels).digest('hex') });
  }
  await fs.writeFile(path.join(dir, 'inspection.png'), encodePng(gallery, 1024));
  reports.push({ material: type, document, cases, normalY: 'image-down', zipEntries: Object.keys(files) });
  console.log(`${type}: ORM/HDRP/custom packed PNGs and six-map ZIP generated`);
}
await fs.writeFile(path.join(folder, 'report.json'), JSON.stringify({ date: new Date().toISOString(), reports, inspection: 'Rows ORM/HDRP/Custom; columns RGB/R/G/A. Alpha ignored in RGB and forced opaque in inspection only. Last row blank.', browserGpuVerified: false }, null, 2) + '\n');
