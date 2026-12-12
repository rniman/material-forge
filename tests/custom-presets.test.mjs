import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { CUSTOM_MATERIAL_PRESETS, CUSTOM_PRESET_VERSION, applyCustomMaterialPreset } from '../src/data/custom-material-presets.js';
import { validateCustomWorkspace } from '../src/settings/custom-material.js';
import { CUSTOM_PROJECT_DEFAULTS, createCustomProject, parseCustomProject, validateCustomProjectSettings, equalCustomProjectSettings } from '../src/settings/custom-project.js';
import { createHistory, historyReducer } from '../src/settings/history.js';
import { generateCustomMaterial } from '../src/core/materials/custom.js';
import { createJobRunner } from '../src/worker/jobs.js';

test('Custom examples define three distinct complete immutable recipes using existing sources', () => {
  assert.equal(CUSTOM_PRESET_VERSION, 'mf-custom-examples-v1');
  assert.deepEqual(CUSTOM_MATERIAL_PRESETS.map(item => item.id), ['stone', 'concrete', 'tile']);
  const heights = new Set(), colors = new Set();
  for (const example of CUSTOM_MATERIAL_PRESETS) {
    assert.deepEqual(validateCustomWorkspace(example.settings), example.settings);
    assert.ok(Object.isFrozen(example) && Object.isFrozen(example.settings.geometry) && Object.isFrozen(example.settings.mapSettings));
    assert.equal(example.settings.geometry.seamless, true);
    assert.ok(example.label && example.description);
    const result = generateCustomMaterial(example.settings.geometry, 96, example.settings.mapSettings);
    heights.add(createHash('sha256').update(result.maps.height).digest('hex'));
    colors.add(createHash('sha256').update(result.maps.baseColor).digest('hex'));
    for (const pixels of Object.values(result.maps)) for (let i = 3; i < pixels.length; i += 4) assert.equal(pixels[i], 255);
  }
  assert.equal(heights.size, 3); assert.equal(colors.size, 3);
});

test('Example application resets stale recipe fields, preserves all output choices and is one undoable action', () => {
  const current = validateCustomProjectSettings({
    geometry: { noiseType: 'dots', filterEnabled: true, filterUseThreshold: true, filterThreshold: 0.99, filterPosterizeSteps: 2, invert: true, seed: -123, gamma: 0.2 },
    mapSettings: { lowColor: '#010203', normalY: 'down', normalStrength: 19, aoRadius: 12 },
    output: { name: '내 작업', resolution: 2048, maps: ['roughness', 'normal'] },
  });
  const before = structuredClone(current);
  for (const preset of CUSTOM_MATERIAL_PRESETS) {
    const next = applyCustomMaterialPreset(current, preset.id);
    assert.deepEqual(next.geometry, preset.settings.geometry);
    assert.deepEqual(next.mapSettings, preset.settings.mapSettings);
    assert.deepEqual(next.output, current.output);
    assert.equal(next.geometry.filterUseThreshold, false); assert.equal(next.geometry.invert, false);
    assert.equal(next.mapSettings.normalY, 'up');
    let state = createHistory(current, validateCustomProjectSettings);
    state = historyReducer(state, { type: 'replace', value: next }, validateCustomProjectSettings, equalCustomProjectSettings);
    assert.equal(state.past.length, 1);
    assert.equal(historyReducer(state, { type: 'replace', value: applyCustomMaterialPreset(state.present, preset.id) }, validateCustomProjectSettings, equalCustomProjectSettings), state);
    state = historyReducer(state, { type: 'undo' }, validateCustomProjectSettings, equalCustomProjectSettings);
    assert.deepEqual(state.present, current);
    state = historyReducer(state, { type: 'redo' }, validateCustomProjectSettings, equalCustomProjectSettings);
    assert.deepEqual(state.present, next);
    const another = applyCustomMaterialPreset(next, 'tile');
    assert.deepEqual(another.geometry, CUSTOM_MATERIAL_PRESETS[2].settings.geometry);
    assert.deepEqual(another.output, current.output);
  }
  assert.deepEqual(current, before);
  assert.throws(() => applyCustomMaterialPreset(current, 'brick'));
});

test('Every example survives project restore and ZIP export without a preset registry or preset id in the file', () => {
  const runner = createJobRunner();
  for (const preset of CUSTOM_MATERIAL_PRESETS) {
    const settings = applyCustomMaterialPreset(CUSTOM_PROJECT_DEFAULTS, preset.id);
    const document = createCustomProject({ ...settings, output: { resolution: 256 } });
    const restored = parseCustomProject(JSON.stringify(document));
    assert.deepEqual(generateCustomMaterial(restored.settings.geometry, 96, restored.settings.mapSettings).maps, generateCustomMaterial(settings.geometry, 96, settings.mapSettings).maps);
    const result = runner.run({ kind: 'custom-material-zip', document: restored }), files = unzipSync(result.bytes);
    const project = JSON.parse(new TextDecoder().decode(files['project.json']));
    const manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']));
    assert.equal(project.geometryVersion, 'nf-v4-stable');
    assert.ok(!Object.hasOwn(project.settings.geometry, 'generatorMode'));
    assert.deepEqual(parseCustomProject(JSON.stringify(project)), document);
    assert.equal(project.material, 'custom'); assert.equal(project.presetId, undefined);
    assert.equal(Object.keys(files).length, 7); assert.equal(manifest.maps.length, 5);
    for (const info of Object.values(manifest.files)) {
      const buffer = Buffer.from(files[info.filename]);
      assert.equal(buffer.readUInt32BE(16), 256); assert.equal(buffer.readUInt32BE(20), 256);
      assert.equal(info.channels, 'RGBA8'); assert.equal(info.alpha, 255);
    }
  }
});
