import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { Worker as NodeWorker } from 'node:worker_threads';
import { unzipSync } from 'fflate';
import { build } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildArtifact, root } from '../tools/build.mjs';
import { decodeRgbaPng } from '../tools/inspect-png.mjs';
import { SURFACE_TYPES, SURFACE_DEFINITIONS, validateSurfaceWorkspace, createSurfaceProject, parseSurfaceProject, validateSurfaceProjectSettings, equalSurfaceSettings } from '../src/settings/surface-material.js';
import { MATERIAL_OPTIONS } from '../src/settings/material-types.js';
import { generateSurfaceFields, createSurfaceSampler, generateSurfaceMaterial } from '../src/core/materials/surface.js';
import { computeNormalMap, computeAO } from '../src/core/maps.js';
import { grayscaleToPixels } from '../src/core/render.js';
import { createJobRunner } from '../src/worker/jobs.js';
import { createHistory, historyReducer } from '../src/settings/history.js';
import { WorkerClient } from '../src/worker/client.js';
import { BrickFileSession } from '../src/output/brick-file-session.js';
import { SURFACE_FILE_OPTIONS } from '../src/output/surface-project-file.js';
import { padRepeatingMap } from '../src/preview/material-scene.js';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const json = bytes => JSON.parse(new TextDecoder().decode(bytes));
const file = document => ({ size: 0, text: async () => JSON.stringify(document) });

test('Dedicated schemas normalize defaults, enforce every bound and reject wrong groups/types/versions', () => {
  for (const material of SURFACE_TYPES) {
    const d = SURFACE_DEFINITIONS[material];
    assert.deepEqual(createSurfaceProject(material).settings, d.defaults);
    assert.deepEqual(parseSurfaceProject(material, JSON.stringify(createSurfaceProject(material))), createSurfaceProject(material));
    for (const c of d.controls) {
      for (const value of [c.min, c.max]) assert.equal(validateSurfaceWorkspace(material, { geometry: { [c.key]: value } }).geometry[c.key], value);
      for (const value of [c.min - c.step, c.max + c.step, NaN, Infinity, '1', undefined]) assert.throws(() => validateSurfaceWorkspace(material, { geometry: { [c.key]: value } }));
      if (c.integer) assert.throws(() => validateSurfaceWorkspace(material, { geometry: { [c.key]: c.min + 0.5 } }));
    }
    for (const input of [{ geometry: null }, { geometry: [] }, { geometry: undefined }, { mapSettings: null }, { geometry: { unknown: 1 } }, { mapSettings: { unknown: 1 } }, { other: 0 }]) assert.throws(() => validateSurfaceWorkspace(material, input));
    for (const seed of [-1, 4294967296, 0.1]) assert.throws(() => validateSurfaceWorkspace(material, { geometry: { seed } }));
    assert.equal(validateSurfaceWorkspace(material, { geometry: { seed: 4294967295 } }).geometry.seed, 4294967295);
    assert.throws(() => validateSurfaceWorkspace(material, { mapSettings: { surfaceColor: '#xyzxyz' } }));
    assert.throws(() => validateSurfaceWorkspace(material, { mapSettings: { normalY: 'left' } }));
    assert.throws(() => validateSurfaceWorkspace(material, { mapSettings: { aoRadius: 1.2 } }));
    for (const change of [{ formatVersion: 3 }, { generatorVersion: 'future' }, { geometryVersion: 'future' }, { kind: 'preset' }, { material: 'custom' }, { settings: undefined }, { extra: true }]) assert.throws(() => parseSurfaceProject(material, JSON.stringify({ ...createSurfaceProject(material), ...change })));
    assert.throws(() => parseSurfaceProject(material, '{'));
    assert.throws(() => parseSurfaceProject(material, ' '.repeat(1048577)));
    assert.throws(() => validateSurfaceProjectSettings(material, { output: undefined }));
  }
  assert.throws(() => createSurfaceProject('wood'));
});

test('Dedicated shapes are deterministic, finite, distinct and periodic over arbitrary UV samples and boundary gradients', () => {
  const hashes = new Set();
  const baselines = { stone: '84e44a0f14f247e1bc3ef7d6c66220bec3ccbb3c30288e8a641ac056e46902fa', concrete: '59b5b1fe1a66ff11661ab095298c585a02f228fd6e4a455433c0704258d5deb2', tile: 'bc803e8b6bcc9350339293f02ffefd3c1a3a36a83570efec61c1a1ccc94b8e34' };
  for (const material of SURFACE_TYPES) {
    assert.equal(hash(generateSurfaceMaterial(material, {}, 256).maps.height), baselines[material], `${material} v1 baseline`);
    const fields = generateSurfaceFields(material, {}, 96);
    assert.deepEqual(generateSurfaceFields(material, {}, 96), fields);
    assert.notDeepEqual(generateSurfaceFields(material, { seed: 43 }, 96).height, fields.height);
    hashes.add(hash(fields.height));
    for (const values of Object.values(fields)) for (const value of values) assert.ok(Number.isFinite(value) && value >= 0 && value <= 1);
    const d = SURFACE_DEFINITIONS[material];
    for (const geometry of [{}, Object.fromEntries(d.controls.map(c => [c.key, c.min])), Object.fromEntries(d.controls.map(c => [c.key, c.max]))]) {
      const sample = createSurfaceSampler(material, geometry);
      for (let i = 0; i < 140; i++) {
        const u = (i * 0.173) % 2 - 0.5, v = (i * 0.291) % 2 - 0.5;
        const a = sample(u, v), b = sample(u + 1, v), c = sample(u, v - 1);
        for (const key of Object.keys(a)) { assert.ok(Math.abs(a[key] - b[key]) < 1e-8, `${material} ${key} U seam`); assert.ok(Math.abs(a[key] - c[key]) < 1e-8, `${material} ${key} V seam`); }
      }
      for (const v of [0.137, 0.391, 0.719]) {
        const e = 1e-6;
        for (const flip of [false, true]) {
          const at = u => flip ? sample(v, u).height : sample(u, v).height;
          const left = (at(0) - at(-e)) / e, right = (at(e) - at(0)) / e;
          assert.ok(Math.abs(left - right) < 0.2, `${material}: seam derivative ${left} vs ${right}`);
        }
      }
    }
    for (const size of [1, 96, 256, 512]) assert.equal(generateSurfaceFields(material, {}, size).height.length, size * size);
    for (const size of [0, 2.5, 2049]) assert.throws(() => generateSurfaceFields(material, {}, size));
  }
  assert.equal(hashes.size, 3);
});

test('Each dedicated geometry control changes its shared fields and regional color/roughness semantics remain independent', () => {
  for (const material of SURFACE_TYPES) {
    const d = SURFACE_DEFINITIONS[material];
    for (const c of d.controls) assert.notDeepEqual(generateSurfaceFields(material, { [c.key]: c.min }, 96), generateSurfaceFields(material, { [c.key]: c.max }, 96), `${material}.${c.key} must affect geometry`);
    const a = generateSurfaceMaterial(material, {}, 96), b = generateSurfaceMaterial(material, {}, 96, { roughness: 0.1 });
    assert.notDeepEqual(a.maps.roughness, b.maps.roughness);
    for (const map of ['height', 'baseColor', 'normal', 'ao']) assert.deepEqual(a.maps[map], b.maps[map]);
    const color = generateSurfaceMaterial(material, {}, 96, { surfaceColor: '#ff0000' });
    assert.notDeepEqual(color.maps.baseColor, a.maps.baseColor);
    for (const map of ['height', 'normal', 'roughness', 'ao']) assert.deepEqual(color.maps[map], a.maps[map]);
    const fields = generateSurfaceFields(material, {}, 96);
    assert.deepEqual(a.maps.normal, computeNormalMap(fields.height, 96, 4, true, 96 / 256, -1));
    assert.deepEqual(a.maps.ao, grayscaleToPixels(computeAO(fields.height, 96, 4, 1.5, true, 96 / 256), 96, false));
    const zero = generateSurfaceMaterial(material, {}, 96, { normalStrength: 0, aoIntensity: 0, roughnessVariation: 0 });
    for (let i = 0; i < 96 * 96; i++) { assert.deepEqual([...zero.maps.normal.slice(i * 4, i * 4 + 4)], [127, 127, 255, 255]); assert.equal(zero.maps.ao[i * 4], 255); }
    for (const [map, pixels] of Object.entries(a.maps)) {
      assert.equal(pixels.length, 96 * 96 * 4);
      for (let i = 3; i < pixels.length; i += 4) assert.equal(pixels[i], 255);
      assert.equal(a.mapInfo[map].colorSpace, map === 'baseColor' ? 'srgb' : 'linear');
      assert.equal(padRepeatingMap(pixels, 96).length, 98 * 98 * 4);
    }
    const down = generateSurfaceMaterial(material, {}, 96, { normalY: 'down' });
    for (let i = 0; i < 96 * 96; i++) {
      assert.equal(a.maps.normal[i * 4], down.maps.normal[i * 4]);
      const sum = a.maps.normal[i * 4 + 1] + down.maps.normal[i * 4 + 1]; assert.ok(sum === 254 || sum === 255);
    }
  }
  const concrete = generateSurfaceMaterial('concrete', {}, 96);
  const shallow = generateSurfaceMaterial('concrete', { poreDepth: 0 }, 96);
  assert.deepEqual(concrete.maps.baseColor, shallow.maps.baseColor); assert.notDeepEqual(concrete.maps.height, shallow.maps.height);
});

test('Dedicated PNG and ZIP validate snapshots, restore exact five maps, describe channels and isolate cached previews', () => {
  const runner = createJobRunner();
  for (const material of SURFACE_TYPES) {
    const document = createSurfaceProject(material, { geometry: { seed: 1234 }, output: { resolution: 256, name: '../surface' } });
    const job = { kind: `${material}-material-preview`, settings: { geometry: document.settings.geometry, mapSettings: document.settings.mapSettings }, size: 96 };
    const a = runner.run(job); a.maps.baseColor[0] = 0;
    assert.deepEqual(runner.run(job).maps, generateSurfaceMaterial(material, document.settings.geometry, 96).maps);
    assert.throws(() => runner.run({ ...job, size: 512 }));
    const archive = runner.run({ kind: `${material}-material-zip`, document }), files = unzipSync(archive.bytes), manifest = json(files['manifest.json']);
    assert.equal(Object.keys(files).length, 7); assert.equal(manifest.material, material); assert.equal(manifest.generatorVersion, document.generatorVersion);
    const restored = parseSurfaceProject(material, new TextDecoder().decode(files['project.json'])); assert.deepEqual(restored, document);
    const expected = generateSurfaceMaterial(material, document.settings.geometry, 256, document.settings.mapSettings);
    for (const [map, pixels] of Object.entries(expected.maps)) {
      const info = manifest.files[map], bytes = files[info.filename];
      assert.equal(info.channels, 'RGBA8'); assert.equal(info.alpha, 255); assert.equal(info.colorSpace, map === 'baseColor' ? 'srgb' : 'linear');
      assert.deepEqual(decodeRgbaPng(bytes).pixels, pixels);
      assert.deepEqual(runner.run({ kind: `${material}-material-png`, document, map }).bytes, bytes);
    }
    assert.throws(() => runner.run({ kind: `${material}-material-zip`, document: createSurfaceProject(material, { output: { maps: [] } }) }));
    assert.throws(() => runner.run({ kind: `${material}-material-png`, document, map: 'unknown' }));
    assert.throws(() => runner.run({ kind: `${material}-material-zip`, document: createSurfaceProject(SURFACE_TYPES.find(type => type !== material)) }));
  }
});

test('Dedicated output supports 256/512/1024/2048, RGBA and stable UV samples across resolutions', () => {
  const runner = createJobRunner();
  for (const material of SURFACE_TYPES) {
    const mapSettings = { normalStrength: 0, aoIntensity: 0 }, reference = generateSurfaceMaterial(material, {}, 256, mapSettings);
    for (const resolution of [256, 512, 1024, 2048]) {
      const document = createSurfaceProject(material, { mapSettings, output: { resolution } });
      const files = unzipSync(runner.run({ kind: `${material}-material-zip`, document }).bytes), manifest = json(files['manifest.json']);
      for (const map of Object.keys(reference.maps)) {
        const { size, pixels } = decodeRgbaPng(files[manifest.files[map].filename]); assert.equal(size, resolution);
        for (let i = 3; i < pixels.length; i += 4) assert.equal(pixels[i], 255);
        for (let y = 0; y < 256; y += 19) for (let x = 0; x < 256; x += 17) {
          const large = ((y * size / 256) * size + x * size / 256) * 4, small = (y * 256 + x) * 4;
          assert.deepEqual(pixels.slice(large, large + 4), reference.maps[map].slice(small, small + 4));
        }
      }
    }
  }
});

test('Dedicated file adapters and separate histories preserve output, restore via Undo and retry frozen snapshots', async () => {
  for (const material of SURFACE_TYPES) {
    const validate = input => validateSurfaceProjectSettings(material, input), defaults = SURFACE_DEFINITIONS[material].defaults;
    let history = createHistory(defaults, validate), settings = history.present, jobs = [], downloads = 0, fail = true;
    const dispatch = action => { history = historyReducer(history, action, validate, equalSurfaceSettings); settings = history.present; };
    const options = SURFACE_FILE_OPTIONS[material];
    const session = new BrickFileSession({ ...options, getSettings: () => settings, onRestore: value => dispatch({ type: 'replace', value }), onState() {},
      client: { request: async job => { jobs.push(job); if (fail) throw new Error('test failure'); return createJobRunner().run(job); }, dispose() {} }, download() { downloads++; } });
    try {
      const document = createSurfaceProject(material, { geometry: { seed: 999 }, output: { resolution: 256, maps: ['normal'] } });
      await session.open(file(document)); assert.deepEqual(settings, document.settings);
      dispatch({ type: 'undo' }); assert.deepEqual(settings, defaults);
      dispatch({ type: 'redo' }); assert.deepEqual(settings, document.settings);
      const before = settings; await session.open(file(createSurfaceProject(SURFACE_TYPES.find(type => type !== material)))); assert.equal(settings, before);
      await session.export(options.pngKind, 'normal'); assert.equal(session.state.canRetry, true);
      dispatch({ type: 'patch', value: { geometry: { ...settings.geometry, seed: 77 } } });
      fail = false; await session.retry(); assert.equal(downloads, 1); assert.equal(jobs[0], jobs[1]); assert.equal(jobs[1].document.settings.geometry.seed, 999);
      await assert.rejects(options.readProject({ size: 1048577 }));
      assert.throws(() => options.save(settings, { document: { createElement() { throw new Error('blocked'); } } }));
    } finally { session.dispose(); }
  }
});

test('Bundled Worker transfers all dedicated map sets, exports ZIP and recovers after cancellation', async () => {
  const { workerSource } = await buildArtifact();
  const factory = () => {
    const worker = new NodeWorker(`const {parentPort}=require('node:worker_threads');globalThis.self={postMessage:(data,transfer)=>parentPort.postMessage(data,transfer)};${workerSource}\nparentPort.on('message',data=>self.onmessage({data}));`, { eval: true });
    const adapter = { postMessage: data => worker.postMessage(data), terminate: () => worker.terminate() };
    worker.on('message', data => adapter.onmessage?.({ data })); worker.on('error', error => adapter.onerror?.({ message: error.message })); return adapter;
  };
  const client = new WorkerClient(factory, 30000);
  try {
    for (const material of SURFACE_TYPES) {
      const document = createSurfaceProject(material, { output: { resolution: 256 } }), job = { kind: `${material}-material-preview`, settings: { geometry: document.settings.geometry, mapSettings: document.settings.mapSettings }, size: 96 };
      assert.deepEqual((await client.request(job)).maps, generateSurfaceMaterial(material, {}, 96).maps);
      assert.deepEqual((await client.request(job)).maps, generateSurfaceMaterial(material, {}, 96).maps);
      assert.equal(Object.keys(unzipSync((await client.request({ kind: `${material}-material-zip`, document })).bytes)).length, 7);
    }
    let started; const progress = new Promise(resolve => { started = resolve; });
    const heavy = client.request({ kind: 'stone-material-zip', document: createSurfaceProject('stone', { output: { resolution: 2048 } }) }, started);
    const rejected = assert.rejects(heavy, { name: 'AbortError' }); await progress; client.cancel(); await rejected;
    assert.deepEqual((await client.request({ kind: 'tile-material-preview', settings: {}, size: 96 })).maps, generateSurfaceMaterial('tile', {}, 96).maps);
  } finally { client.dispose(); }
});

test('All five generator choices render dedicated controls or preset-free Custom with shared 3D/output and unique labels', async () => {
  await fs.mkdir(path.join(root, '.cache'), { recursive: true }); const outfile = path.join(root, '.cache/surface-ui-test.cjs');
  await build({ stdin: { contents: "export { ForgeWorkspace } from './src/ui/forge-workspace.jsx'; export { BrickWorkspace } from './src/ui/brick-workspace.jsx';", resolveDir: root, loader: 'jsx' }, bundle: true, packages: 'external', platform: 'node', format: 'cjs', jsx: 'automatic', outfile });
  const { ForgeWorkspace, BrickWorkspace } = createRequire(import.meta.url)(outfile);
  for (const choice of MATERIAL_OPTIONS) {
    const markup = renderToStaticMarkup(React.createElement(ForgeWorkspace, { initialMaterial: choice.value }));
    assert.equal([...markup.matchAll(/class="material-generator-host"[^>]*hidden=""/g)].length, 4);
    const hosts = [...markup.matchAll(/<section class="material-generator-host"([^>]*)>([\s\S]*?)(?=<section class="material-generator-host"|$)/g)];
    assert.equal(hosts.filter(m => !m[1].includes('hidden')).length, 1);
    assert.match(hosts.find(m => !m[1].includes('hidden'))[1], new RegExp(choice.value === 'custom' ? 'Custom' : choice.value[0].toUpperCase() + choice.value.slice(1)));
    const activePane = hosts.find(m => !m[1].includes('hidden'))[2];
    for (const item of MATERIAL_OPTIONS) assert.ok(activePane.includes(`aria-label="${item.label}" aria-pressed="${choice.value === item.value}"`));
    const ids = [...markup.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]); assert.equal(ids.length, new Set(ids).size);
    const labels = [...markup.matchAll(/<label\b[^>]*\bfor="([^"]+)"/g)].map(m => m[1]);
    for (const id of labels) assert.ok(ids.includes(id));
    for (const [tag] of markup.matchAll(/<(?:input|select)\b[^>]*>/g)) assert.ok(/aria-label="[^"]+"/.test(tag) || labels.includes(tag.match(/\bid="([^"]+)"/)?.[1]), tag);
    for (const [tag] of markup.matchAll(/<button\b[^>]*>/g)) assert.match(tag, /type="button"/);
    for (const initialViewMode of ['2d', '3d']) {
      const pane = renderToStaticMarkup(React.createElement(BrickWorkspace, { material: choice.value, initialViewMode }));
      for (const term of ['프로젝트 저장', '열기 (JSON)', '선택 맵 ZIP 저장', '3D 재질']) assert.ok(pane.includes(term));
      if (SURFACE_TYPES.includes(choice.value)) for (const c of SURFACE_DEFINITIONS[choice.value].controls) assert.ok(pane.includes(c.label));
      if (choice.value === 'custom') { assert.match(pane, /프리셋 없이 기본 소스부터/); assert.doesNotMatch(pane, /예제 프리셋|적용<\/button>/); }
      if (initialViewMode === '3d') assert.match(pane, /드래그로 자유 회전/);
    }
  }
});
