import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { Worker as NodeWorker } from 'node:worker_threads';
import { unzipSync } from 'fflate';
import { build } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildArtifact, root } from '../tools/build.mjs';
import { CUSTOM_GEOMETRY_DEFAULTS, CUSTOM_MAP_DEFAULTS, validateCustomWorkspace } from '../src/settings/custom-material.js';
import { CUSTOM_PROJECT_DEFAULTS, createCustomProject, parseCustomProject, validateCustomProjectSettings, equalCustomProjectSettings } from '../src/settings/custom-project.js';
import { createBrickProject, parseBrickProject } from '../src/settings/brick-project.js';
import { createDocument, parseDocument } from '../src/settings/schema.js';
import { DEFAULTS } from '../src/settings/defaults.js';
import { NOISE_GROUPS, BLEND_MODE_OPTIONS } from '../src/data/options.js';
import { BRICK_MAPS } from '../src/settings/brick-workspace.js';
import { generateCustomMaterial } from '../src/core/materials/custom.js';
import { generateBaseHeights, renderOutput } from '../src/core/render.js';
import { toRenderParams } from '../src/settings/render-params.js';
import { computeNormalMap, computeAO } from '../src/core/maps.js';
import { createHistory, historyReducer } from '../src/settings/history.js';
import { createJobRunner } from '../src/worker/jobs.js';
import { WorkerClient } from '../src/worker/client.js';
import { BrickFileSession } from '../src/output/brick-file-session.js';
import { CUSTOM_FILE_OPTIONS, readCustomProjectFile, downloadCustomProject } from '../src/output/custom-project-file.js';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const readJson = bytes => JSON.parse(new TextDecoder().decode(bytes));
const file = document => ({ size: 0, text: async () => JSON.stringify(document) });
function decodePng(bytes) {
  const buffer = Buffer.from(bytes), chunks = [], size = buffer.readUInt32BE(16);
  assert.deepEqual([...buffer.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(buffer.readUInt32BE(20), size); assert.equal(buffer[24], 8); assert.equal(buffer[25], 6);
  for (let offset = 8; offset < buffer.length;) {
    const length = buffer.readUInt32BE(offset);
    if (buffer.toString('ascii', offset + 4, offset + 8) === 'IDAT') chunks.push(buffer.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  const rows = inflateSync(Buffer.concat(chunks)), pixels = new Uint8ClampedArray(size * size * 4);
  assert.equal(rows.length, size * (size * 4 + 1));
  for (let y = 0; y < size; y++) { const start = y * (size * 4 + 1); assert.equal(rows[start], 0); pixels.set(rows.subarray(start + 1, start + 1 + size * 4), y * size * 4); }
  return { size, pixels };
}

test('Custom settings and projects validate every group, version, size and material boundary', async () => {
  assert.deepEqual(validateCustomProjectSettings(), CUSTOM_PROJECT_DEFAULTS);
  for (const bad of [null, [], { unknown: 1 }, { geometry: null }, { geometry: undefined }, { mapSettings: undefined }, { output: undefined }, { geometry: { outputType: 'normal' } }, { geometry: { scale: NaN } }, { geometry: { seed: 2147483648 } }, { geometry: { generatorMode: 'legacy' } }, { mapSettings: { lowColor: '#abc' } }, { mapSettings: { roughnessHeightInfluence: 2 } }, { mapSettings: { roughnessScale: 0 } }, { mapSettings: { normalY: 'wrong' } }, { output: { resolution: '1024' } }, { output: { maps: ['normal', 'normal'] } }]) assert.throws(() => validateCustomProjectSettings(bad));
  for (const patch of [{ formatVersion: 3 }, { generatorVersion: 'unknown' }, { geometryVersion: 'nf-v3-m0' }, { material: 'brick' }, { kind: 'preset' }, { extra: true }]) assert.throws(() => parseCustomProject(JSON.stringify({ ...createCustomProject(), ...patch })));
  assert.throws(() => parseCustomProject('{'));
  assert.throws(() => parseCustomProject(' '.repeat(1048577)), /1MiB/);
  assert.throws(() => parseCustomProject(JSON.stringify(createBrickProject())));
  assert.throws(() => parseBrickProject(JSON.stringify(createCustomProject())));
  assert.throws(() => parseDocument(JSON.stringify(createCustomProject())));
  assert.throws(() => parseCustomProject(JSON.stringify(createDocument(DEFAULTS))));
  await assert.rejects(readCustomProjectFile({ size: 1048577, text() { throw Error('must not read'); } }), /1MiB/);
  await assert.rejects(readCustomProjectFile({ size: 0, text: async () => ' '.repeat(1048577) }), /1MiB/);
  const project = createCustomProject({ geometry: { seed: -2147483648 }, mapSettings: { lowColor: '#ABCDEF' }, output: { name: '복원', resolution: 512 } });
  assert.equal(project.settings.mapSettings.lowColor, '#abcdef');
  assert.deepEqual(await readCustomProjectFile(file(project)), project);
});

test('All 21 sources and eight blend modes reuse the stable texture Height pipeline deterministically', () => {
  const types = NOISE_GROUPS.flatMap(group => group.options.map(option => option.value));
  assert.equal(types.length, 21);
  for (const noiseType of types) for (const seamless of [false, true]) {
    const geometry = { ...CUSTOM_GEOMETRY_DEFAULTS, noiseType, seamless, seed: -123, scale: 3.5, patternAngle: 37 };
    const a = generateCustomMaterial(geometry, 24, { aoIntensity: 0 }), b = generateCustomMaterial(geometry, 24, { aoIntensity: 0 });
    assert.deepEqual(a.maps, b.maps);
    assert.deepEqual(a.maps.height, renderOutput(toRenderParams({ ...DEFAULTS, ...geometry, generatorMode: 'stable', outputType: 'height', useColorRamp: false, channelMode: 'grayscale' }), 24));
    assert.deepEqual(Object.keys(a.maps), BRICK_MAPS);
    for (const pixels of Object.values(a.maps)) for (let i = 3; i < pixels.length; i += 4) assert.equal(pixels[i], 255);
  }
  for (const { value: blendMode } of BLEND_MODE_OPTIONS) {
    const geometry = { ...CUSTOM_GEOMETRY_DEFAULTS, noiseType: 'stripes', useBlend: true, blend2Type: 'worley', blendMode, blendOpacity: 0.65, filterEnabled: true, filterBlurAmt: 1, filterSharpenAmt: 0.5, filterUseThreshold: true, filterThreshold: 0.4, filterPosterizeSteps: 4, invert: true };
    const actual = generateCustomMaterial(geometry, 32, { aoIntensity: 0 });
    const expected = renderOutput(toRenderParams({ ...DEFAULTS, ...geometry, generatorMode: 'stable', outputType: 'height', channelMode: 'grayscale', useColorRamp: false }), 32);
    assert.deepEqual(actual.maps.height, expected);
  }
});

test('Custom color is linear blended while roughness stays independent unless the author enables height influence', () => {
  const source = { seamless: false, useFbm: false }, maps = { lowColor: '#000000', highColor: '#ffffff', roughness: 0.33, roughnessVariation: 0 };
  const a = generateCustomMaterial(source, 32, maps);
  assert.deepEqual([...a.maps.baseColor.slice(0, 4)], [188, 188, 188, 255], 'Height .5 mixes black/white in linear space');
  for (let i = 0; i < a.maps.roughness.length; i += 4) assert.equal(a.maps.roughness[i], 84);
  const recolor = generateCustomMaterial(source, 32, { ...maps, lowColor: '#ff0000', highColor: '#ff0000' });
  for (const map of BRICK_MAPS.filter(map => map !== 'baseColor')) assert.deepEqual(recolor.maps[map], a.maps[map]);
  const changedHeight = generateCustomMaterial({ ...source, seed: 779, useBlend: true, blend2Type: 'checker' }, 32, maps);
  assert.notDeepEqual(changedHeight.maps.height, a.maps.height); assert.deepEqual(changedHeight.maps.roughness, a.maps.roughness);
  const low = generateCustomMaterial(source, 32, { ...maps, roughnessHeightInfluence: -1 }), high = generateCustomMaterial(source, 32, { ...maps, roughnessHeightInfluence: 1 });
  assert.notDeepEqual(low.maps.roughness, high.maps.roughness);
  assert.deepEqual(high.maps.height, a.maps.height);
  const micro = generateCustomMaterial(source, 32, { ...maps, roughnessVariation: 1 });
  assert.notDeepEqual(micro.maps.roughness, a.maps.roughness);
  const p = generateCustomMaterial({ noiseType: 'checker', seed: 1 }, 32), q = generateCustomMaterial({ noiseType: 'checker', seed: 2 }, 32);
  assert.deepEqual(p.maps.height, q.maps.height); assert.notDeepEqual(p.maps.roughness, q.maps.roughness);
  assert.equal(a.mapInfo.baseColor.colorSpace, 'srgb'); assert.equal(a.mapInfo.normal.positiveY, 'image-up'); assert.equal(a.metallic, 0);
});

test('Custom Normal and AO derive from the same unquantized final Height, including filters, inversion and border choice', () => {
  for (const seamless of [false, true]) for (const normalY of ['up', 'down']) {
    const geometry = { ...CUSTOM_GEOMETRY_DEFAULTS, useBlend: true, blend2Type: 'grid', filterEnabled: true, filterBlurAmt: 2, invert: true, seamless };
    const settings = { ...CUSTOM_MAP_DEFAULTS, normalY }, size = 64;
    const floats = generateBaseHeights(toRenderParams({ ...DEFAULTS, ...geometry, generatorMode: 'stable' }), size).map(v => 1 - v);
    assert.ok([...floats].every(v => Number.isFinite(v) && v >= 0 && v <= 1));
    const result = generateCustomMaterial(geometry, size, settings);
    assert.deepEqual(result.maps.normal, computeNormalMap(floats, size, settings.normalStrength, seamless, size / 256, normalY === 'up' ? -1 : 1));
    const ao = computeAO(floats, size, settings.aoRadius, settings.aoIntensity, seamless, size / 256);
    for (let i = 0; i < ao.length; i++) assert.equal(result.maps.ao[i * 4], Math.floor(ao[i] * 255));
  }
  const source = { noiseType: 'stripes', useBlend: true, blend2Type: 'perlin', filterEnabled: true, filterBlurAmt: 2, filterSharpenAmt: 0.5 };
  const a = generateCustomMaterial(source, 256), b = generateCustomMaterial(source, 512);
  for (const map of BRICK_MAPS) for (let y = 0; y < 256; y += 9) for (let x = 0; x < 256; x += 9) {
    const small = (y * 256 + x) * 4, large = (y * 2 * 512 + x * 2) * 4;
    assert.deepEqual(b.maps[map].slice(large, large + 4), a.maps[map].slice(small, small + 4), `${map} keeps the 256px UV basis`);
  }
});

test('Custom project full restore reproduces five maps and participates in grouped history with undo and no-op preservation', () => {
  let state = createHistory(CUSTOM_PROJECT_DEFAULTS, validateCustomProjectSettings);
  const document = createCustomProject({ geometry: { noiseType: 'dots', scale: 5, useBlend: true, blend2Type: 'value' }, mapSettings: { highColor: '#203040', normalY: 'down' }, output: { name: 'custom', resolution: 256, maps: ['baseColor', 'normal'] } });
  const restored = parseCustomProject(JSON.stringify(document));
  state = historyReducer(state, { type: 'replace', value: restored.settings }, validateCustomProjectSettings, equalCustomProjectSettings);
  assert.deepEqual(generateCustomMaterial(state.present.geometry, 96, state.present.mapSettings), generateCustomMaterial(document.settings.geometry, 96, document.settings.mapSettings));
  assert.equal(historyReducer(state, { type: 'patch', value: structuredClone(state.present) }, validateCustomProjectSettings, equalCustomProjectSettings), state);
  assert.deepEqual(historyReducer(state, { type: 'undo' }, validateCustomProjectSettings, equalCustomProjectSettings).present, CUSTOM_PROJECT_DEFAULTS);
});

test('Custom preview cache is separated from brick, invalidates source/map changes and preserves transferred copies', () => {
  const runner = createJobRunner(300000), job = { kind: 'custom-material-preview', settings: {}, size: 96 };
  const first = runner.run(job), expected = generateCustomMaterial({}, 96);
  assert.deepEqual(Object.fromEntries(Object.entries(expected.maps).map(([map, bytes]) => [map, hash(bytes)])), {
    baseColor: '0dfccdca0a9ec1ab0811550b2365c4bda25c8e2c76adc9d39519aaf46cdeb052',
    height: '03874f80d72464b7cb6aaf00c728569d82e7b98350a619ac7195dcad391303dd',
    normal: '471305c10a6c15de8d216c467dd7368f696f423255d18f34d6c8ed5dd9f79db8',
    roughness: '5438ce120bbfbb06b54283dcc69901b2ec9d27ebdcd48b61ed823ee769b8e48f',
    ao: '1c18d9cfe2d42220efbc32c5b79809fa06971923249e1920c994a40140928f7a',
  });
  assert.deepEqual(first.maps, expected.maps);
  first.maps.normal.fill(0);
  assert.deepEqual(runner.run(job).maps, expected.maps);
  const changed = runner.run({ ...job, settings: { geometry: { useBlend: true, blend2Type: 'grid' }, mapSettings: { highColor: '#113355' } } });
  assert.notDeepEqual(changed.maps.height, expected.maps.height);
  assert.notDeepEqual(changed.maps.baseColor, expected.maps.baseColor);
  assert.equal(runner.run({ kind: 'material-preview', size: 96, settings: {} }).geometryVersion, 'mf-brick-v1');
  assert.ok(runner.renderer.cache.bytes <= runner.renderer.cache.limit);
  assert.throws(() => runner.run({ ...job, size: 512 }));
  assert.throws(() => runner.run({ ...job, settings: { geometry: { rows: 4 } } }));
});

test('Custom PNG/ZIP preserve exact raw maps, selected maps, frozen project and material metadata', () => {
  const runner = createJobRunner(), source = { geometry: { seed: -73, noiseType: 'stripes', useBlend: true, blend2Type: 'perlin' }, output: { resolution: 256, name: '../custom' }, mapSettings: { normalY: 'down' } };
  const document = createCustomProject(source), expected = generateCustomMaterial(document.settings.geometry, 256, document.settings.mapSettings);
  const zip = runner.run({ kind: 'custom-material-zip', document }), files = unzipSync(zip.bytes);
  assert.equal(Object.keys(files).length, 7);
  assert.deepEqual(readJson(files['project.json']), document);
  const manifest = readJson(files['manifest.json']);
  assert.equal(manifest.material, 'custom'); assert.equal(manifest.geometryVersion, 'nf-v4-stable'); assert.equal(manifest.files.normal.positiveY, 'image-down');
  for (const map of BRICK_MAPS) {
    const png = runner.run({ kind: 'custom-material-png', document, map });
    assert.ok(!png.filename.includes('/'));
    assert.deepEqual(files[png.filename], png.bytes);
    assert.deepEqual(decodePng(png.bytes).pixels, expected.maps[map]);
  }
  assert.deepEqual(runner.run({ kind: 'custom-material-zip', document }).bytes, zip.bytes);
  const selected = createCustomProject({ ...source, output: { resolution: 256, maps: ['ao', 'roughness'] } });
  const selectedFiles = unzipSync(runner.run({ kind: 'custom-material-zip', document: selected }).bytes);
  assert.equal(Object.keys(selectedFiles).length, 4);
  assert.deepEqual(readJson(selectedFiles['manifest.json']).maps, ['ao', 'roughness']);
  const empty = createCustomProject({ output: { resolution: 256, maps: [] } });
  assert.throws(() => runner.run({ kind: 'custom-material-zip', document: empty }));
  assert.ok(runner.run({ kind: 'custom-material-png', document: empty, map: 'height' }).bytes.length > 0);
  assert.throws(() => runner.run({ kind: 'material-zip', document }));
  assert.throws(() => runner.run({ kind: 'custom-material-png', document, map: 'unknown' }));
});

test('Custom file session adapter restores, preserves edits on read races, retries the same snapshot and cleans JSON downloads', async () => {
  let settings = CUSTOM_PROJECT_DEFAULTS, saved, requested, fail = true, downloaded = 0, resolveRead;
  const session = new BrickFileSession({ ...CUSTOM_FILE_OPTIONS, getSettings: () => settings, onRestore: value => { settings = value; }, onState() {},
    save: value => { saved = createCustomProject(value); }, download: () => downloaded++,
    client: { request: async job => { requested = job; if (fail) throw Error('worker failed'); return { bytes: new Uint8Array([1]), filename: 'custom.zip' }; }, cancel() {}, dispose() {} } });
  session.save(); assert.equal(saved.material, 'custom');
  await session.open(file(createCustomProject({ geometry: { seed: -25 } })));
  assert.equal(settings.geometry.seed, -25);
  const reading = session.open({ size: 0, text: () => new Promise(resolve => { resolveRead = resolve; }) });
  settings = validateCustomProjectSettings({ geometry: { seed: 88 } });
  resolveRead(JSON.stringify(createCustomProject())); await reading;
  assert.equal(settings.geometry.seed, 88); assert.match(session.state.notice, /설정이 변경/);
  await session.export('custom-material-zip'); assert.equal(session.state.canRetry, true);
  const snapshot = requested;
  settings = validateCustomProjectSettings({ geometry: { seed: 99 } });
  fail = false; await session.retry(); assert.equal(requested, snapshot); assert.equal(requested.document.settings.geometry.seed, 88); assert.equal(downloaded, 1);
  session.dispose();
  let blob, revoked = 0;
  downloadCustomProject({}, { Blob, URL: { createObjectURL(value) { blob = value; return 'blob:test'; }, revokeObjectURL() { revoked++; } }, setTimeout(fn) { fn(); }, document: { body: { appendChild() {} }, createElement() { return { click() {}, remove() {} }; } } });
  assert.equal(parseCustomProject(await blob.text()).material, 'custom'); assert.equal(revoked, 1);
});

test('Bundled custom Worker transfers maps, exports ZIP and recovers after cancelling a high-resolution job', async () => {
  const { workerSource } = await buildArtifact();
  const client = new WorkerClient(() => {
    const thread = new NodeWorker(`const {parentPort}=require('node:worker_threads');globalThis.self={postMessage:(data,transfer)=>parentPort.postMessage(data,transfer)};${workerSource}\nparentPort.on('message',data=>self.onmessage({data}));`, { eval: true });
    const adapter = { postMessage: data => thread.postMessage(data), terminate: () => thread.terminate() };
    thread.on('message', data => adapter.onmessage?.({ data })); thread.on('error', error => adapter.onerror?.({ message: error.message })); return adapter;
  }, 20000);
  try {
    const job = { kind: 'custom-material-preview', settings: { geometry: { seed: -10, noiseType: 'grid' } }, size: 96 };
    const first = await client.request(job); assert.deepEqual((await client.request(job)).maps, first.maps);
    assert.deepEqual(first.maps, generateCustomMaterial(job.settings.geometry, 96).maps);
    const document = createCustomProject({ output: { resolution: 256 } });
    const result = await client.request({ kind: 'custom-material-zip', document }); assert.equal(Object.keys(unzipSync(result.bytes)).length, 7);
    let started; const progress = new Promise(resolve => { started = resolve; });
    const heavy = client.request({ kind: 'custom-material-zip', document: createCustomProject({ output: { resolution: 2048 }, mapSettings: { aoRadius: 12 } }) }, started);
    const rejected = assert.rejects(heavy, { name: 'AbortError' }); await progress; client.cancel(); await rejected;
    assert.deepEqual((await client.request(job)).maps, first.maps);
    const png = await client.request({ kind: 'custom-material-png', document, map: 'normal' });
    assert.deepEqual(decodePng(png.bytes).pixels, generateCustomMaterial({}, 256).maps.normal);
  } finally { client.dispose(); }
});

test('Custom output supports all four resolutions with five opaque maps and consistent shared UV samples', () => {
  const runner = createJobRunner(), geometry = { noiseType: 'checker', scale: 4 }, mapSettings = { roughnessVariation: 0, aoIntensity: 0, normalStrength: 0 };
  const reference = generateCustomMaterial(geometry, 256, mapSettings);
  for (const resolution of [256, 512, 1024, 2048]) {
    const document = createCustomProject({ geometry, mapSettings, output: { resolution } });
    const files = unzipSync(runner.run({ kind: 'custom-material-zip', document }).bytes), manifest = readJson(files['manifest.json']);
    for (const map of BRICK_MAPS) {
      const { size, pixels } = decodePng(files[manifest.files[map].filename]); assert.equal(size, resolution);
      for (let index = 3; index < pixels.length; index += 4) assert.equal(pixels[index], 255);
      for (let y = 0; y < 256; y += 7) for (let x = 0; x < 256; x += 7) {
        const large = ((y * resolution / 256) * resolution + x * resolution / 256) * 4, small = (y * 256 + x) * 4;
        assert.deepEqual(pixels.slice(large, large + 4), reference.maps[map].slice(small, small + 4));
      }
    }
  }
});

test('Custom workspace renders shared 2D/3D, independent source controls, project/output and accessible names', async () => {
  await fs.mkdir(path.join(root, '.cache'), { recursive: true }); const outfile = path.join(root, '.cache/custom-workspace-test.cjs');
  await build({ stdin: { contents: "export { BrickWorkspace } from './src/ui/brick-workspace.jsx'; export { CustomControls } from './src/ui/custom-controls.jsx';", resolveDir: root, loader: 'jsx' }, bundle: true, packages: 'external', platform: 'node', format: 'cjs', jsx: 'automatic', outfile });
  const { BrickWorkspace, CustomControls } = createRequire(import.meta.url)(outfile);
  for (const initialViewMode of ['2d', '3d']) {
    const markup = renderToStaticMarkup(React.createElement(BrickWorkspace, { material: 'custom', initialViewMode }));
    for (const term of ['재질 설정', 'Material Seed', 'Height Sources', 'Low Color', 'High Color', 'Roughness', 'Height Influence', '프로젝트 저장', '선택 맵 ZIP 저장']) assert.ok(markup.includes(term), term);
    assert.doesNotMatch(markup, /커스텀 예제 프리셋|예제 레시피|적용<\/button>/);
    assert.match(markup, /Pattern → Brick/);
    assert.match(markup, /프리셋 없이 기본 소스부터 자유롭게 조합/);
    assert.doesNotMatch(markup, /Brick Count|Mortar Depth|벽돌 Seed/);
    if (initialViewMode === '3d') { assert.match(markup, /커스텀 재질 3D 평면 미리보기/); assert.match(markup, /드래그로 자유 회전/); }
    const ids = [...markup.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]); assert.equal(ids.length, new Set(ids).size);
    const labels = [...markup.matchAll(/<label\b[^>]*\bfor="([^"]+)"/g)].map(match => match[1]);
    for (const id of labels) assert.ok(ids.includes(id));
    for (const [tag] of markup.matchAll(/<(?:input|select)\b[^>]*>/g)) assert.ok(/aria-label="[^"]+"/.test(tag) || labels.includes(tag.match(/\bid="([^"]+)"/)?.[1]));
  }
  const controls = renderToStaticMarkup(React.createElement(CustomControls, { geometry: { ...CUSTOM_GEOMETRY_DEFAULTS, useBlend: true, filterEnabled: true, filterUseThreshold: true }, maps: CUSTOM_MAP_DEFAULTS, geometryField: () => () => {}, mapField: () => () => {} }));
  for (const label of ['Layer 2 Source', 'Blend Mode', 'Blend Opacity', 'Threshold Level', 'Posterize Steps']) assert.ok(controls.includes(label));
  for (const noiseType of ['perlin', 'worley', 'domainWarp', 'brick', 'gradientRadial', 'scales']) {
    const html = renderToStaticMarkup(React.createElement(CustomControls, { geometry: { ...CUSTOM_GEOMETRY_DEFAULTS, noiseType }, maps: CUSTOM_MAP_DEFAULTS, geometryField: () => () => {}, mapField: () => () => {} }));
    assert.equal(html.includes('<h3>Source Details (소스 세부 값)</h3>'), !['gradientRadial', 'scales'].includes(noiseType));
  }
});
