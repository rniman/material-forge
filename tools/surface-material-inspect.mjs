import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { root } from './build.mjs';
import { SURFACE_TYPES, createSurfaceProject, parseSurfaceProject } from '../src/settings/surface-material.js';
import { generateSurfaceMaterial } from '../src/core/materials/surface.js';
import { createJobRunner } from '../src/worker/jobs.js';
import { encodePng } from '../src/output/png-bytes.js';
import { decodeRgbaPng } from './inspect-png.mjs';

const folder = path.join(root, 'validation/dedicated-materials'), runner = createJobRunner(), reports = [];
const gallery = new Uint8ClampedArray(1024 * 1024 * 4);
for (let i = 0; i < gallery.length; i += 4) gallery.set([25, 30, 39, 255], i);
await fs.mkdir(folder, { recursive: true });
for (const [row, material] of SURFACE_TYPES.entries()) {
  const dir = path.join(folder, material); await fs.mkdir(dir, { recursive: true });
  const document = createSurfaceProject(material, { output: { resolution: 256 } });
  const result = runner.run({ kind: `${material}-material-zip`, document });
  const files = unzipSync(result.bytes), restored = parseSurfaceProject(material, new TextDecoder().decode(files['project.json']));
  assert.deepEqual(restored, document);
  const expected = generateSurfaceMaterial(material, document.settings.geometry, 256, document.settings.mapSettings);
  const manifest = JSON.parse(new TextDecoder().decode(files['manifest.json'])), maps = [];
  await fs.writeFile(path.join(dir, 'sample.zip'), result.bytes);
  await fs.writeFile(path.join(dir, 'project.json'), files['project.json']);
  for (const [map, pixels] of Object.entries(expected.maps)) {
    const bytes = files[manifest.files[map].filename], decoded = decodeRgbaPng(bytes);
    assert.deepEqual(decoded.pixels, pixels);
    assert.deepEqual(runner.run({ kind: `${material}-material-png`, document, map }).bytes, bytes);
    await fs.writeFile(path.join(dir, `${map}.png`), bytes);
    maps.push({ map, rgbaSha256: createHash('sha256').update(pixels).digest('hex'), restoredPixelsMatch: true, singleMatchesZip: true });
  }
  for (const [column, map] of ['baseColor', 'height', 'normal', 'roughness'].entries()) for (let y = 0; y < 256; y++) {
    gallery.set(expected.maps[map].subarray(y * 1024, (y + 1) * 1024), ((row * 256 + y) * 1024 + column * 256) * 4);
  }
  const report = { material, document, maps, manifest, method: 'Node core/JSON restore, independently decoded ZIP PNGs and single-PNG byte equality. Not browser/GPU.' };
  await fs.writeFile(path.join(dir, 'report.json'), JSON.stringify(report, null, 2) + '\n'); reports.push(report);
  console.log(`${material}: five PNGs, JSON restore and ZIP verified`);
}
await fs.writeFile(path.join(folder, 'maps.png'), encodePng(gallery, 1024));
await fs.writeFile(path.join(folder, 'report.json'), JSON.stringify({ date: new Date().toISOString(), reports, gallery: 'Rows Stone/Concrete/Tile; columns Base Color/Height/Normal/Roughness; AO saved separately. Last row blank.', browserGpuVerified: false }, null, 2) + '\n');
