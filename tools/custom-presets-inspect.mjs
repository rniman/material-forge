import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { root } from './build.mjs';
import { CUSTOM_MATERIAL_PRESETS, CUSTOM_PRESET_VERSION, applyCustomMaterialPreset } from '../src/data/custom-material-presets.js';
import { CUSTOM_PROJECT_DEFAULTS, createCustomProject, parseCustomProject } from '../src/settings/custom-project.js';
import { generateCustomMaterial } from '../src/core/materials/custom.js';
import { createJobRunner } from '../src/worker/jobs.js';
import { encodePng } from '../src/output/png-bytes.js';

const folder = path.join(root, 'validation/custom-presets'), rows = [];
const runner = createJobRunner();
for (const preset of CUSTOM_MATERIAL_PRESETS) {
  const directory = path.join(folder, preset.id);
  await fs.mkdir(directory, { recursive: true });
  const settings = applyCustomMaterialPreset(CUSTOM_PROJECT_DEFAULTS, preset.id);
  const document = createCustomProject({ ...settings, output: { ...settings.output, resolution: 256, name: preset.id } });
  const restored = parseCustomProject(JSON.stringify(document));
  const result = generateCustomMaterial(settings.geometry, 256, settings.mapSettings);
  const repeated = generateCustomMaterial(restored.settings.geometry, 256, restored.settings.mapSettings);
  assert.deepEqual(repeated.maps, result.maps);
  const zip = runner.run({ kind: 'custom-material-zip', document });
  const files = unzipSync(zip.bytes), manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']));
  assert.deepEqual(parseCustomProject(new TextDecoder().decode(files['project.json'])), document);
  await fs.writeFile(path.join(directory, 'project.json'), files['project.json']);
  await fs.writeFile(path.join(directory, 'sample.zip'), zip.bytes);
  const hashes = {};
  for (const [map, pixels] of Object.entries(result.maps)) {
    const png = encodePng(pixels, 256);
    assert.deepEqual(png, files[manifest.files[map].filename]);
    await fs.writeFile(path.join(directory, `${map}.png`), png);
    hashes[map] = createHash('sha256').update(pixels).digest('hex');
  }
  const gallery = new Uint8ClampedArray(512 * 512 * 4);
  for (const [index, map] of ['baseColor', 'normal', 'roughness', 'ao'].entries()) {
    const ox = index % 2 * 256, oy = Math.floor(index / 2) * 256;
    for (let y = 0; y < 256; y++) gallery.set(result.maps[map].subarray(y * 1024, (y + 1) * 1024), ((oy + y) * 512 + ox) * 4);
  }
  await fs.writeFile(path.join(directory, 'maps.png'), encodePng(gallery, 512));
  rows.push({ id: preset.id, label: preset.label, description: preset.description, document, rgbaSha256: hashes, zipBytes: zip.bytes.length, restoredMapsMatch: true, zipPngsMatch: true });
}
await fs.writeFile(path.join(folder, 'report.json'), JSON.stringify({ presetVersion: CUSTOM_PRESET_VERSION, node: process.version, size: 256,
  method: 'Generate full recipes, restore JSON, compare all five maps and encoded ZIP PNGs. Gallery is Base Color/Normal/Roughness/AO. Not browser/GPU testing.', presets: rows }, null, 2) + '\n');
console.log('Verified stone/concrete/tile recipes, project restore and five-map ZIP; wrote validation/custom-presets/.');
