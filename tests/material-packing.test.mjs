import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { Worker as NodeWorker } from 'node:worker_threads';
import { unzipSync } from 'fflate';
import { build } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildArtifact, root } from '../tools/build.mjs';
import { decodeRgbaPng } from '../tools/inspect-png.mjs';
import { MATERIAL_PACK_DEFAULTS, MATERIAL_PACK_PRESETS, PACKING_CHANNELS, validateMaterialPacking, packingPresetId, MATERIAL_PACK_SOURCES, MATERIAL_OUTPUT_MAPS } from '../src/settings/material-packing.js';
import { materialOutputDependencies, packMaterialMaps, packedPreviewPixels } from '../src/core/materials/packing.js';
import { createBrickProject, parseBrickProject, validateBrickProjectSettings, equalBrickProjectSettings } from '../src/settings/brick-project.js';
import { createCustomProject, parseCustomProject, validateCustomProjectSettings, equalCustomProjectSettings } from '../src/settings/custom-project.js';
import { createSurfaceProject, parseSurfaceProject, validateSurfaceProjectSettings, equalSurfaceSettings } from '../src/settings/surface-material.js';
import { generateBrickMaterial } from '../src/core/materials/brick-maps.js';
import { generateCustomMaterial } from '../src/core/materials/custom.js';
import { generateSurfaceMaterial } from '../src/core/materials/surface.js';
import { createJobRunner } from '../src/worker/jobs.js';
import { WorkerClient } from '../src/worker/client.js';
import { BrickFileSession } from '../src/output/brick-file-session.js';
import { CUSTOM_FILE_OPTIONS } from '../src/output/custom-project-file.js';
import { SURFACE_FILE_OPTIONS } from '../src/output/surface-project-file.js';
import { createHistory, historyReducer } from '../src/settings/history.js';

const types = ['brick', 'stone', 'concrete', 'tile', 'custom'];
const create = (type, settings = {}) => type === 'brick' ? createBrickProject(settings) : type === 'custom' ? createCustomProject(settings) : createSurfaceProject(type, settings);
const parse = (type, document) => type === 'brick' ? parseBrickProject(document) : type === 'custom' ? parseCustomProject(document) : parseSurfaceProject(type, document);
const generate = (type, settings, size) => type === 'brick' ? generateBrickMaterial(settings.geometry, size, settings.mapSettings) : type === 'custom' ? generateCustomMaterial(settings.geometry, size, settings.mapSettings) : generateSurfaceMaterial(type, settings.geometry, size, settings.mapSettings);
const kind = (type, action) => `${type === 'brick' ? '' : `${type}-`}material-${action}`;
const json = bytes => JSON.parse(new TextDecoder().decode(bytes));
const customPacking = () => ({ version: 1, channels: { r: { source: 'height', invert: true }, g: { source: 'normalG', invert: false }, b: { source: 'const1', invert: true }, a: { source: 'roughness', invert: true } } });
const validateFor = type => type === 'brick' ? validateBrickProjectSettings : type === 'custom' ? validateCustomProjectSettings : settings => validateSurfaceProjectSettings(type, settings);
const equalFor = type => type === 'brick' ? equalBrickProjectSettings : type === 'custom' ? equalCustomProjectSettings : equalSurfaceSettings;

test('Single-map generation skips unrelated maps and packed constants need no geometry', () => {
  const normalPacking = structuredClone(customPacking());
  normalPacking.channels.r.source = 'normalR';
  normalPacking.channels.a.source = 'normalB';
  assert.deepEqual(materialOutputDependencies(['packed', 'normal'], normalPacking), ['normal']);
  assert.deepEqual(materialOutputDependencies(['packed'], MATERIAL_PACK_DEFAULTS), ['ao', 'roughness']);
  const constants = structuredClone(MATERIAL_PACK_DEFAULTS);
  constants.channels.r = { source: 'metallic', invert: true };
  constants.channels.g = { source: 'const1', invert: true };
  assert.deepEqual(materialOutputDependencies(['packed'], constants), []);
  const runner = createJobRunner();
  for (const type of types) {
    const document = create(type, { output: { resolution: 256, packing: constants } });
    const png = runner.run({ kind: kind(type, 'png'), document, map: 'packed' });
    const pixels = decodeRgbaPng(png.bytes).pixels;
    assert.ok(pixels.every((value, i) => value === [255, 0, 0, 255][i % 4]));
  }
  for (const type of types) {
    const material = type === 'brick' ? generateBrickMaterial : type === 'custom' ? generateCustomMaterial : generateSurfaceMaterial.bind(null, type);
    const full = material({}, 32);
    for (const map of Object.keys(full.maps)) {
      const one = material({}, 32, {}, [map]);
      assert.deepEqual(Object.keys(one.maps), [map]);
      assert.deepEqual(one.maps[map], full.maps[map]);
      if (type === 'brick' && ['height', 'normal', 'ao'].includes(map)) assert.deepEqual(Object.keys(one.fields), ['height']);
    }
  }
  const neutral = generateBrickMaterial({}, 32, { normalStrength: 0, aoIntensity: 0 }, ['normal', 'ao']);
  assert.deepEqual(neutral.fields, {});
  assert.deepEqual([...neutral.maps.normal.subarray(0, 4)], [127, 127, 255, 255]);
  assert.ok(neutral.maps.ao.every(value => value === 255));
});

test('Packing schema validates complete versioned channels, rejects malformed values and detaches input', () => {
  assert.deepEqual(validateMaterialPacking(), MATERIAL_PACK_DEFAULTS);
  const input = structuredClone(customPacking()), clean = validateMaterialPacking(input);
  input.channels.a.source = 'height'; assert.equal(clean.channels.a.source, 'roughness');
  assert.ok(Object.isFrozen(clean.channels.a));
  for (const value of [null, [], 1, { ...customPacking(), version: 2 }, { ...customPacking(), extra: 0 }, { version: 1, channels: {} }, { ...customPacking(), channels: null }]) assert.throws(() => validateMaterialPacking(value));
  for (const key of PACKING_CHANNELS) for (const entry of [null, [], { source: 'baseColor', invert: false }, { source: 'roughness', invert: 0 }, { source: 'ao' }, { source: 'ao', invert: false, extra: 1 }]) {
    assert.throws(() => validateMaterialPacking({ ...customPacking(), channels: { ...customPacking().channels, [key]: entry } }));
  }
  assert.throws(() => validateMaterialPacking({ ...customPacking(), channels: { ...customPacking().channels, x: { source: 'ao', invert: false } } }));
  for (const preset of MATERIAL_PACK_PRESETS) assert.equal(packingPresetId(preset.settings), preset.id);
  assert.equal(packingPresetId(clean), 'custom');
  // Array.some skips holes: creation must not produce a document that cannot restore.
  for (const type of types) for (const maps of [new Array(1), ['ao', , 'packed'], [undefined], ['ao', null]]) {
    assert.throws(() => create(type, { output: { maps } }), /ZIP 맵 선택/);
  }
});

test('Packing copies exact source bytes and every constant/component/inversion including alpha without mutating inputs', () => {
  const maps = {};
  for (const [index, map] of ['height', 'normal', 'roughness', 'ao'].entries()) maps[map] = new Uint8ClampedArray(Array.from({ length: 16 }, (_, i) => (i * 17 + index * 31) % 256));
  const before = structuredClone(maps);
  for (const { value: source } of MATERIAL_PACK_SOURCES) for (const invert of [false, true]) {
    const packing = { version: 1, channels: Object.fromEntries(PACKING_CHANNELS.map(key => [key, { source, invert }])) };
    const pixels = packMaterialMaps(maps, 2, packing);
    for (let i = 0; i < 4; i++) {
      const normalIndex = { normalR: 0, normalG: 1, normalB: 2 }[source];
      const value = source === 'const1' ? 255 : ['metallic', 'const0'].includes(source) ? 0 : normalIndex !== undefined ? maps.normal[i * 4 + normalIndex] : maps[source][i * 4];
      for (let channel = 0; channel < 4; channel++) assert.equal(pixels[i * 4 + channel], invert ? 255 - value : value);
    }
  }
  assert.deepEqual(maps, before);
  for (const size of [0, 1.5, 2049]) assert.throws(() => packMaterialMaps(maps, size));
  assert.throws(() => packMaterialMaps({ ...maps, ao: new Uint8Array(3) }, 2));
  const orm = packMaterialMaps(maps, 2), hdrp = packMaterialMaps(maps, 2, MATERIAL_PACK_PRESETS[1].settings);
  for (let i = 0; i < 4; i++) {
    assert.deepEqual([...orm.slice(i * 4, i * 4 + 4)], [maps.ao[i * 4], maps.roughness[i * 4], 0, 255]);
    assert.deepEqual([...hdrp.slice(i * 4, i * 4 + 4)], [0, maps.ao[i * 4], 0, 255 - maps.roughness[i * 4]]);
  }
});

test('Packed RGB and RGBA inspection ignores alpha transparency while retaining raw data and inspecting A as grayscale', () => {
  const raw = new Uint8ClampedArray([1, 9, 127, 0, 0, 255, 1, 127, 10, 90, 255, 255]);
  const before = raw.slice();
  for (const channel of ['rgb', ...PACKING_CHANNELS]) {
    const result = packedPreviewPixels(raw, channel);
    for (let offset = 0; offset < raw.length; offset += 4) {
      assert.equal(result[offset + 3], 255);
      for (let i = 0; i < 3; i++) assert.equal(result[offset + i], raw[offset + (channel === 'rgb' ? i : PACKING_CHANNELS.indexOf(channel))]);
    }
  }
  assert.deepEqual(raw, before);
  assert.throws(() => packedPreviewPixels(raw, 'rgba')); assert.throws(() => packedPreviewPixels(new Uint8Array(3)));
});

test('All material v2 documents restore packing with Undo/Redo and read old v1 files without changing generator maps', async () => {
  for (const type of types) {
    const document = create(type, { output: { packing: customPacking(), maps: ['packed'] } });
    assert.equal(document.formatVersion, 2); assert.deepEqual(parse(type, JSON.stringify(document)), document);
    const legacy = structuredClone(create(type)); legacy.formatVersion = 1; delete legacy.settings.output.packing;
    const restored = parse(type, JSON.stringify(legacy)); assert.equal(restored.formatVersion, 2);
    assert.deepEqual(restored.settings.output.packing, MATERIAL_PACK_DEFAULTS); assert.deepEqual(generate(type, restored.settings, 96).maps, generate(type, legacy.settings, 96).maps);
    assert.throws(() => parse(type, JSON.stringify({ ...document, formatVersion: 1 })));
    assert.throws(() => parse(type, JSON.stringify({ ...document, formatVersion: 3 })));
    assert.throws(() => create(type, { output: { packing: null } })); assert.throws(() => create(type, { output: { packing: undefined } }));
    const validate = validateFor(type), equal = equalFor(type); let history = createHistory(create(type).settings, validate);
    const before = history.present;
    history = historyReducer(history, { type: 'patch', value: { output: { ...before.output, packing: customPacking() } } }, validate, equal);
    assert.equal(history.past.length, 1); const changed = history.present;
    history = historyReducer(history, { type: 'undo' }, validate, equal); assert.deepEqual(history.present, before);
    history = historyReducer(history, { type: 'redo' }, validate, equal); assert.deepEqual(history.present, changed);
    assert.equal(historyReducer(history, { type: 'patch', value: structuredClone(changed) }, validate, equal), history);
  }
  for (const [type, filename] of [['brick', 'validation/m4-output/project.json'], ['custom', 'validation/custom-material/project.json'], ['stone', 'validation/dedicated-materials/stone/project.json']]) {
    const text = await fs.readFile(path.join(root, filename), 'utf8'), original = JSON.parse(text), restored = parse(type, text);
    assert.deepEqual(generate(type, original.settings, 96).maps, generate(type, restored.settings, 96).maps);
  }
});

test('All five types export exact ORM/HDRP/custom packed PNGs and ZIP manifests with variable alpha and normal conventions', () => {
  const runner = createJobRunner();
  for (const type of types) for (const packing of [...MATERIAL_PACK_PRESETS.map(preset => preset.settings), customPacking()]) {
    const document = create(type, { mapSettings: { normalY: 'down' }, output: { resolution: 256, packing, maps: ['packed'] } });
    const expected = generate(type, document.settings, 256), pixels = packMaterialMaps(expected.maps, 256, packing);
    const png = runner.run({ kind: kind(type, 'png'), document, map: 'packed' });
    assert.deepEqual(decodeRgbaPng(png.bytes).pixels, pixels); assert.match(png.filename, /_packed_256x256_s/);
    const files = unzipSync(runner.run({ kind: kind(type, 'zip'), document }).bytes), manifest = json(files['manifest.json']);
    assert.equal(Object.keys(files).length, 3); assert.deepEqual(parse(type, new TextDecoder().decode(files['project.json'])), document);
    assert.deepEqual(files[manifest.files.packed.filename], png.bytes);
    assert.equal(manifest.formatVersion, 2); assert.equal(manifest.files.packed.colorSpace, 'linear'); assert.equal(manifest.files.packed.alpha, 'data');
    for (const channel of PACKING_CHANNELS) {
      assert.equal(manifest.files.packed.channelLayout[channel].source, packing.channels[channel].source);
      assert.equal(manifest.files.packed.channelLayout[channel].invert, packing.channels[channel].invert);
    }
    if (packing.channels.g.source === 'normalG') assert.equal(manifest.files.packed.channelLayout.g.sourceNormalAxes.positiveY, 'image-down');
    const all = create(type, { ...document.settings, output: { ...document.settings.output, maps: MATERIAL_OUTPUT_MAPS } });
    const full = unzipSync(runner.run({ kind: kind(type, 'zip'), document: all }).bytes), meta = json(full['manifest.json']);
    assert.equal(Object.keys(full).length, 8);
    for (const map of Object.keys(expected.maps)) assert.deepEqual(decodeRgbaPng(full[meta.files[map].filename]).pixels, expected.maps[map]);
  }
});

test('Packed-only PNG and ZIP preserve RGBA and stable UV values at 256/512/1024/2048 without preview alpha substitution', () => {
  const runner = createJobRunner(), packing = customPacking();
  const base = create('tile', { mapSettings: { aoIntensity: 0, normalStrength: 0 }, output: { packing, maps: ['packed'] } });
  const reference = packMaterialMaps(generate('tile', base.settings, 256).maps, 256, packing);
  for (const resolution of [256, 512, 1024, 2048]) {
    const document = create('tile', { ...base.settings, output: { ...base.settings.output, resolution } });
    const png = runner.run({ kind: 'tile-material-png', document, map: 'packed' }), decoded = decodeRgbaPng(png.bytes);
    const files = unzipSync(runner.run({ kind: 'tile-material-zip', document }).bytes), manifest = json(files['manifest.json']);
    assert.equal(decoded.size, resolution); assert.deepEqual(png.bytes, files[manifest.files.packed.filename]);
    assert.ok(decoded.pixels.some((value, index) => index % 4 === 3 && value !== 255));
    for (let y = 0; y < 256; y += 17) for (let x = 0; x < 256; x += 13) {
      const large = ((y * resolution / 256) * resolution + x * resolution / 256) * 4, small = (y * 256 + x) * 4;
      assert.deepEqual(decoded.pixels.slice(large, large + 4), reference.slice(small, small + 4));
    }
  }
});

test('Packed file sessions snapshot channels, accept packed PNG, reject malformed restore and retry original settings', async () => {
  for (const type of types) {
    let settings = create(type, { output: { resolution: 256, maps: ['packed'], packing: customPacking() } }).settings, fail = true, downloads = 0, jobs = [];
    const session = new BrickFileSession({ ...(type === 'custom' ? CUSTOM_FILE_OPTIONS : SURFACE_FILE_OPTIONS[type]), getSettings: () => settings, onRestore: value => { settings = value; }, onState() {},
      client: { request: async job => { jobs.push(job); if (fail) throw Error('test'); return createJobRunner().run(job); }, dispose() {} }, download() { downloads++; } });
    try {
      await session.export(kind(type, 'png'), 'packed'); assert.equal(session.state.canRetry, true);
      settings = create(type, { output: { resolution: 256, packing: MATERIAL_PACK_DEFAULTS } }).settings;
      fail = false; await session.retry(); assert.equal(downloads, 1); assert.equal(jobs[0], jobs[1]); assert.deepEqual(jobs[1].document.settings.output.packing, customPacking());
      const original = settings, broken = structuredClone(create(type)); broken.settings.output.packing.channels.a.invert = 'no';
      await session.open({ size: 0, text: async () => JSON.stringify(broken) }); assert.equal(settings, original); assert.match(session.state.notice, /열기 실패/);
    } finally { session.dispose(); }
  }
});

test('Bundled material Workers transfer packed PNGs/ZIPs for every generator and remain usable after cancellation', async () => {
  const { workerSource } = await buildArtifact();
  const client = new WorkerClient(() => {
    const worker = new NodeWorker(`const {parentPort}=require('node:worker_threads');globalThis.self={postMessage:(data,transfer)=>parentPort.postMessage(data,transfer)};${workerSource}\nparentPort.on('message',data=>self.onmessage({data}));`, { eval: true });
    const adapter = { postMessage: data => worker.postMessage(data), terminate: () => worker.terminate() };
    worker.on('message', data => adapter.onmessage?.({ data })); worker.on('error', error => adapter.onerror?.({ message: error.message })); return adapter;
  }, 30000);
  try {
    for (const type of types) {
      const document = create(type, { output: { resolution: 256, packing: MATERIAL_PACK_PRESETS[1].settings, maps: ['packed'] } });
      const png = await client.request({ kind: kind(type, 'png'), document, map: 'packed' });
      assert.deepEqual(decodeRgbaPng(png.bytes).pixels, packMaterialMaps(generate(type, document.settings, 256).maps, 256, document.settings.output.packing));
      const files = unzipSync((await client.request({ kind: kind(type, 'zip'), document })).bytes); assert.equal(Object.keys(files).length, 3);
    }
    let started; const progress = new Promise(resolve => { started = resolve; });
    const heavy = client.request({ kind: 'material-png', map: 'packed', document: create('brick', { output: { resolution: 2048 } }) }, started);
    const reject = assert.rejects(heavy, { name: 'AbortError' }); await progress; client.cancel(); await reject;
    const result = await client.request({ kind: 'material-png', map: 'packed', document: create('brick', { output: { resolution: 256 } }) }); assert.equal(decodeRgbaPng(result.bytes).size, 256);
  } finally { client.dispose(); }
});

test('Five material UIs expose presets, labeled channel sources/inversion, packed preview inspection and PNG/ZIP controls', async () => {
  await fs.mkdir(path.join(root, '.cache'), { recursive: true }); const outfile = path.join(root, '.cache/material-packing-ui.cjs');
  await build({ stdin: { contents: "export { BrickWorkspace } from './src/ui/brick-workspace.jsx'; export { ForgeWorkspace } from './src/ui/forge-workspace.jsx';", resolveDir: root, loader: 'jsx' }, bundle: true, packages: 'external', platform: 'node', format: 'cjs', jsx: 'automatic', outfile });
  const { BrickWorkspace, ForgeWorkspace } = createRequire(import.meta.url)(outfile);
  for (const material of types) {
    const markup = renderToStaticMarkup(React.createElement(BrickWorkspace, { material, initialMap: 'packed' }));
    for (const term of ['ORM (AO / Roughness / Metallic)', 'Unity HDRP Mask Map', 'Packed 2D 확인', 'Packed PNG 저장', 'Packed 채널 보기', 'RGB (A 무시)', '원본 RGBA', '반전은 Smoothness']) assert.ok(markup.includes(term), term);
    for (const c of ['R', 'G', 'B', 'A']) { assert.ok(markup.includes(`Packed ${c} 소스`)); assert.ok(markup.includes(`Packed ${c} 반전`)); }
    assert.match(markup, /<button[^>]*aria-pressed="true"[^>]*><canvas class="map-swatch" aria-hidden="true"><\/canvas><span class="material-map-name">Packed<\/span> <small class="material-map-meaning">채널 데이터<\/small><\/button>/);
    const labels = [...markup.matchAll(/<label\b[^>]*\bfor="([^"]+)"/g)].map(m => m[1]);
    const ids = [...markup.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]); assert.equal(ids.length, new Set(ids).size);
    for (const [tag] of markup.matchAll(/<(?:input|select)\b[^>]*>/g)) assert.ok(/aria-label="[^"]+"/.test(tag) || labels.includes(tag.match(/\bid="([^"]+)"/)?.[1]), tag);
    const view3d = renderToStaticMarkup(React.createElement(BrickWorkspace, { material, initialMap: 'packed', initialViewMode: '3d' }));
    assert.match(view3d, /3D 재질/); assert.doesNotMatch(view3d, /Packed 채널 보기/); assert.match(view3d, /Packed PNG 저장/);
  }
  const markup = renderToStaticMarkup(React.createElement(ForgeWorkspace));
  const ids = [...markup.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]); assert.equal(ids.length, new Set(ids).size);
});
