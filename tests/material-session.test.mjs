import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { unzipSync } from 'fflate';
import { createBrickProject, parseBrickProject } from '../src/settings/brick-project.js';
import { createCustomProject, parseCustomProject } from '../src/settings/custom-project.js';
import { createSurfaceProject, parseSurfaceProject } from '../src/settings/surface-material.js';
import { materialSaveStatus, materialPreviewSettings, captureMaterialReference, materialComparisonView } from '../src/settings/material-session.js';
import { stableKey } from '../src/core/cache.js';
import { createJobRunner } from '../src/worker/jobs.js';
import { BrickFileSession } from '../src/output/brick-file-session.js';
import { MATERIAL_PACK_PRESETS } from '../src/settings/material-packing.js';
import { packMaterialMaps } from '../src/core/materials/packing.js';
import { decodeRgbaPng } from '../tools/inspect-png.mjs';
import { createHistory, historyReducer } from '../src/settings/history.js';

const types = ['brick', 'stone', 'concrete', 'tile', 'custom'];
const create = (type, settings = {}) => type === 'brick' ? createBrickProject(settings) : type === 'custom' ? createCustomProject(settings) : createSurfaceProject(type, settings);
const parse = (type, text) => type === 'brick' ? parseBrickProject(text) : type === 'custom' ? parseCustomProject(text) : parseSurfaceProject(type, text);
const kind = (type, action) => `${type === 'brick' ? '' : `${type}-`}material-${action}`;
const file = document => ({ size: 0, text: async () => JSON.stringify(document) });

test('Save checkpoints track exact project settings, Undo/Redo and successful opens, preserving the prior checkpoint on failures/races', async () => {
  for (const type of types) {
    const validate = settings => create(type, settings).settings, equal = (a, b) => stableKey(a) === stableKey(b);
    let history = createHistory(create(type).settings, validate), blocked = false, editDuringSave = false, saved;
    const dispatch = action => { history = historyReducer(history, action, validate, equal); };
    const status = () => materialSaveStatus(history.present, session.state);
    const session = new BrickFileSession({ createProject: settings => create(type, settings), readProject: async f => parse(type, await f.text()),
      getSettings: () => history.present, onRestore: settings => dispatch({ type: 'replace', value: settings }), onState() {}, client: { dispose() {} },
      pngKind: kind(type, 'png'), zipKind: kind(type, 'zip'),
      save(settings) { if (blocked) throw Error('blocked'); saved = settings; if (editDuringSave) dispatch({ type: 'patch', value: { output: { ...history.present.output, name: 'later edit' } } }); } });
    try {
      assert.equal(status().state, 'new');
      session.save(); assert.equal(status().state, 'clean'); assert.match(status().label, /저장 요청/);
      assert.equal(session.state.checkpointKey, stableKey(saved));
      for (const patch of [
        { geometry: { ...history.present.geometry, seed: 73 } },
        { mapSettings: { ...history.present.mapSettings, normalStrength: 10 } },
        { output: { ...history.present.output, name: 'new name' } },
        { output: { ...history.present.output, resolution: 256 } },
        { output: { ...history.present.output, maps: ['packed'], packing: MATERIAL_PACK_PRESETS[1].settings } },
      ]) {
        dispatch({ type: 'patch', value: patch }); assert.equal(status().state, 'dirty');
        dispatch({ type: 'undo' }); assert.equal(status().state, 'clean');
        dispatch({ type: 'redo' }); assert.equal(status().state, 'dirty');
        dispatch({ type: 'undo' });
      }
      blocked = true; dispatch({ type: 'patch', value: { geometry: { ...history.present.geometry, seed: 88 } } });
      const previous = session.state.checkpointKey;
      session.save(); assert.match(session.state.notice, /저장 실패/); assert.equal(session.state.checkpointKey, previous); assert.equal(status().state, 'dirty');
      blocked = false; session.save(); assert.equal(status().state, 'clean');
      const opened = create(type, { geometry: { seed: 99 } }); await session.open(file(opened));
      assert.equal(status().label, '연 파일과 같음'); dispatch({ type: 'undo' }); assert.equal(status().label, '파일을 연 뒤 변경됨');
      dispatch({ type: 'redo' }); assert.equal(status().state, 'clean');
      const checkpoint = session.state.checkpointKey;
      await session.open({ size: 0, text: async () => 'invalid' }); assert.equal(session.state.checkpointKey, checkpoint);
      let releaseOld;
      const oldRead = session.open({ size: 0, text: () => new Promise(resolve => { releaseOld = resolve; }) });
      await session.open(file(create(type, { geometry: { seed: 77 } })));
      const newerCheckpoint = session.state.checkpointKey, newerNotice = session.state.notice;
      releaseOld(JSON.stringify(create(type, { geometry: { seed: 78 } }))); await oldRead;
      assert.equal(history.present.geometry.seed, 77); assert.equal(session.state.checkpointKey, newerCheckpoint);
      assert.equal(session.state.notice, newerNotice); assert.equal(session.state.checkpointSource, 'open');
      let release;
      const pending = session.open({ size: 0, text: () => new Promise(resolve => { release = resolve; }) });
      dispatch({ type: 'patch', value: { geometry: { ...history.present.geometry, seed: 100 } } });
      release(JSON.stringify(create(type))); await pending;
      assert.equal(history.present.geometry.seed, 100); assert.equal(session.state.checkpointKey, newerCheckpoint);
      session.download = () => {};
      session.client.request = async () => ({ bytes: new Uint8Array([1]), filename: 'test.png', type: 'image/png' });
      await session.export(kind(type, 'png'), 'normal');
      assert.equal(status().state, 'dirty'); assert.equal(session.state.checkpointKey, newerCheckpoint);
      session.client.request = async () => { throw Error('export failed'); };
      await session.export(kind(type, 'png'), 'normal');
      assert.match(session.state.notice, /출력 실패/); assert.equal(status().state, 'dirty'); assert.equal(session.state.checkpointKey, newerCheckpoint);
      let releaseExport;
      session.client.request = () => new Promise(resolve => { releaseExport = resolve; }); session.client.cancel = () => {};
      const pendingExport = session.export(kind(type, 'png'), 'normal'); session.cancel();
      releaseExport({ bytes: new Uint8Array([2]), filename: 'late.png', type: 'image/png' }); await pendingExport;
      assert.equal(status().state, 'dirty'); assert.equal(session.state.checkpointKey, newerCheckpoint);
      editDuringSave = true; session.save(); assert.equal(status().state, 'dirty', 'Checkpoint describes the requested JSON, even if a later edit occurs during the side effect');
    } finally { session.dispose(); }
  }
});

test('Packed preview inspection selects current B from reference A and keeps reference data and project settings intact', async () => {
  await build({ stdin: { contents: "export { MaterialPackingControls } from './src/ui/material-packing-controls.jsx'; export { MaterialMapControls } from './src/ui/material-map-controls.jsx';", resolveDir: process.cwd(), loader: 'jsx' }, bundle: true, packages: 'external', platform: 'node', format: 'cjs', jsx: 'automatic', outfile: '.cache/material-comparison-audit-ui.cjs' });
  const { MaterialPackingControls, MaterialMapControls } = createRequire(import.meta.url)('../.cache/material-comparison-audit-ui.cjs');
  const findButton = (node, text) => {
    if (!React.isValidElement(node)) return null;
    if (node.type === 'button' && node.props.children === text) return node;
    return React.Children.toArray(node.props.children).map(child => findButton(child, text)).find(Boolean);
  };
  for (const type of types) {
    const runner = createJobRunner(), a = create(type).settings, aSource = materialPreviewSettings(a);
    const reference = captureMaterialReference(a, { ...runner.run({ kind: kind(type, 'preview'), size: 256, settings: aSource }), key: JSON.stringify(aSource) }, kind(type, 'preview'));
    const b = create(type, { geometry: { seed: 73 }, mapSettings: { normalStrength: 9, aoIntensity: 8 }, output: { packing: MATERIAL_PACK_PRESETS[1].settings } }).settings;
    const current = runner.run({ kind: kind(type, 'preview'), size: 256, settings: materialPreviewSettings(b) });
    let referenceKey = stableKey(b), selectedMap = 'normal', viewMode = '3d';
    const checkpoint = { checkpointKey: stableKey(b), checkpointSource: 'save' };
    const before = materialComparisonView(reference, referenceKey, b, current);
    assert.equal(before.isReference, true);
    const referencePacked = packMaterialMaps(before.result.maps, 256, before.settings.output.packing);
    const controls = MaterialPackingControls({ settings: b.output.packing, onShowCurrent: () => { referenceKey = null; },
      onPreview: () => { selectedMap = 'packed'; viewMode = '2d'; } });
    findButton(controls, 'Packed 2D 확인').props.onClick();
    const after = materialComparisonView(reference, referenceKey, b, current);
    assert.equal(after.isReference, false); assert.equal(after.result, current);
    assert.equal(selectedMap, 'packed'); assert.equal(viewMode, '2d');
    const currentPacked = packMaterialMaps(after.result.maps, 256, after.settings.output.packing);
    assert.notDeepEqual(currentPacked, referencePacked);
    assert.deepEqual(packMaterialMaps(reference.result.maps, 256, reference.settings.output.packing), referencePacked);
    assert.equal(after.settings, b); assert.equal(materialSaveStatus(b, checkpoint).state, 'clean');
    for (const controlKind of ['normal', 'ao', 'both']) {
      const html = renderToStaticMarkup(React.createElement(MaterialMapControls, { maps: b.mapSettings, defaults: a.mapSettings, mapField: () => () => {}, kind: controlKind, referenceVisible: true }));
      assert.match(html, /아래 값은 현재 B의 설정/); assert.match(html, /값을 수정하면 현재 B로/);
      if (controlKind !== 'ao') assert.match(html, /value="9"/);
      if (controlKind !== 'normal') assert.match(html, /value="8"/);
    }
  }
});

test('Comparison snapshots reject stale/draft maps, own all buffers and packing, switch only the displayed material, and never redirect current save/export', async () => {
  for (const type of types) {
    const runner = createJobRunner(), a = create(type, { output: { resolution: 256, maps: ['packed'] } }).settings;
    const source = materialPreviewSettings(a);
    const original = { ...runner.run({ kind: kind(type, 'preview'), size: 256, settings: source }), key: JSON.stringify(source) };
    for (const invalid of [null, { ...original, size: 96 }, { ...original, key: 'old' }, { ...original, kind: 'preview' }, { ...original, maps: {} }]) assert.throws(() => captureMaterialReference(a, invalid, kind(type, 'preview')));
    const reference = captureMaterialReference(a, original, kind(type, 'preview'));
    for (const map of Object.keys(original.maps)) { assert.deepEqual(reference.result.maps[map], original.maps[map]); assert.notEqual(reference.result.maps[map].buffer, original.maps[map].buffer); }
    assert.notEqual(reference.settings.output.packing, a.output.packing);
    const first = reference.result.maps.baseColor[0]; original.maps.baseColor[0] ^= 255; assert.equal(reference.result.maps.baseColor[0], first);
    const b = create(type, { geometry: { seed: 73 }, mapSettings: { normalY: 'down', normalStrength: 9 }, output: { resolution: 256, maps: ['packed'], packing: MATERIAL_PACK_PRESETS[1].settings } }).settings;
    const current = runner.run({ kind: kind(type, 'preview'), size: 256, settings: materialPreviewSettings(b) });
    const selected = stableKey(b), viewA = materialComparisonView(reference, selected, b, current);
    assert.equal(viewA.isReference, true); assert.equal(viewA.result, reference.result); assert.equal(viewA.settings, reference.settings);
    assert.equal(viewA.result.mapInfo.normal.positiveY, 'image-up'); assert.equal(current.mapInfo.normal.positiveY, 'image-down');
    assert.notDeepEqual(packMaterialMaps(viewA.result.maps, 256, viewA.settings.output.packing), packMaterialMaps(current.maps, 256, b.output.packing));
    const viewB = materialComparisonView(reference, null, b, current); assert.equal(viewB.result, current); assert.equal(viewB.settings, b);
    const edited = create(type, { ...b, output: { ...b.output, name: 'edit while viewing A' } }).settings;
    assert.equal(materialComparisonView(reference, selected, edited, current).isReference, false);
    assert.equal(materialComparisonView(null, selected, b, current).isReference, false);
    let saved, downloaded;
    const session = new BrickFileSession({ createProject: settings => create(type, settings), getSettings: () => b, onRestore() {}, onState() {},
      pngKind: kind(type, 'png'), zipKind: kind(type, 'zip'), save: settings => { saved = settings; },
      client: { request: async job => runner.run(job), dispose() {} }, download: bytes => { downloaded = bytes; } });
    try {
      session.save(); assert.deepEqual(saved, b);
      await session.export(kind(type, 'zip'));
      const zip = unzipSync(downloaded), document = JSON.parse(new TextDecoder().decode(zip['project.json']));
      assert.deepEqual(document.settings, b); assert.equal(session.state.checkpointKey, stableKey(b));
      assert.deepEqual(decodeRgbaPng(zip[Object.keys(zip).find(name => name.endsWith('.png'))]).pixels, packMaterialMaps(current.maps, 256, b.output.packing));
      assert.equal(viewA.result, reference.result, 'Export leaves the reference intact');
    } finally { session.dispose(); }
  }
});

test('Five workspaces render project status and guarded comparison controls in 2D/3D; reference controls explain current-only edits and exports', async () => {
  await build({ stdin: { contents: "export { BrickWorkspace } from './src/ui/brick-workspace.jsx'; export { MaterialComparisonControls } from './src/ui/material-comparison.jsx';", resolveDir: process.cwd(), loader: 'jsx' }, bundle: true, packages: 'external', platform: 'node', format: 'cjs', jsx: 'automatic', outfile: '.cache/material-session-ui.cjs' });
  const { BrickWorkspace, MaterialComparisonControls } = createRequire(import.meta.url)('../.cache/material-session-ui.cjs');
  for (const material of types) for (const initialViewMode of ['2d', '3d']) {
    const html = renderToStaticMarkup(React.createElement(BrickWorkspace, { material, initialViewMode }));
    assert.match(html, /aria-label="프로젝트 변경 상태" data-state="new"/); assert.match(html, /프로젝트 저장 전/);
    assert.match(html, /aria-label="재질 수정 전후 비교"/);
    assert.match(html, /disabled="">현재를 비교 기준 A로 보관/);
    assert.match(html, /disabled="" aria-pressed="false">기준 A 보기/);
    const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]); assert.equal(ids.length, new Set(ids).size);
  }
  for (const isReference of [false, true]) {
    const html = renderToStaticMarkup(React.createElement(MaterialComparisonControls, { reference: { settings: create('brick').settings }, isReference, canCapture: true }));
    assert.ok(html.includes(isReference ? '표시: 기준 A' : '표시: 현재 B'));
    assert.ok(html.includes(isReference ? '현재 B 보기' : '기준 A 보기'));
    assert.match(html, /편집·저장·PNG·ZIP은 현재 B/); assert.match(html, /비교 기준은 JSON에 저장하지 않습니다/);
    assert.doesNotMatch(html, /disabled=""/);
  }
});
