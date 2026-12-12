import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { Worker as NodeWorker } from 'node:worker_threads';
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { renderToStaticMarkup } from 'react-dom/server';
import { build } from 'esbuild';
import { buildArtifact, root } from '../tools/build.mjs';
import { BRICK_WORKSPACE_DEFAULTS, BRICK_MAPS, validateBrickWorkspace, equalBrickWorkspace } from '../src/settings/brick-workspace.js';
import { generateBrickMaterial } from '../src/core/materials/brick-maps.js';
import { createHistory, historyReducer } from '../src/settings/history.js';
import { createJobRunner } from '../src/worker/jobs.js';
import { WorkerClient } from '../src/worker/client.js';
import { DEFAULTS } from '../src/settings/defaults.js';

test('Material preview transfers five exact core maps, retains no fields and obeys the shared cache limit', () => {
  const runner = createJobRunner(256 * 1024), settings = validateBrickWorkspace({ geometry: { seed: 73 } });
  const job = { kind: 'material-preview', settings, size: 96 }, stages = [];
  const first = runner.run(job, status => stages.push(status));
  const expected = generateBrickMaterial(settings.geometry, 96, settings.mapSettings);
  assert.deepEqual(first.maps, expected.maps);
  assert.deepEqual(Object.keys(first.maps), BRICK_MAPS);
  assert.equal(first.generatorVersion, expected.generatorVersion);
  assert.equal(first.geometryVersion, expected.geometryVersion);
  assert.equal(first.mapInfo.normal.positiveY, 'image-up');
  assert.equal(first.metallic, 0);
  assert.equal(first.fields, undefined);
  assert.ok(stages.length > 0);
  const hits = runner.renderer.cache.hits;
  first.maps.baseColor.fill(0);
  const again = runner.run({ ...job, settings: { mapSettings: settings.mapSettings, geometry: settings.geometry } });
  assert.deepEqual(again.maps, expected.maps, 'Consumer mutations do not corrupt cached maps');
  assert.ok(runner.renderer.cache.hits > hits);
  const precise = runner.run({ ...job, size: 256 });
  assert.equal(precise.maps.baseColor.byteLength, 256 * 256 * 4);
  runner.run({ kind: 'preview', settings: DEFAULTS, size: 96 });
  assert.ok(runner.renderer.cache.bytes <= runner.renderer.cache.limit);
});

test('Material cache invalidates geometry, map attributes, normal convention and preview size', () => {
  const runner = createJobRunner(), base = validateBrickWorkspace();
  const run = settings => runner.run({ kind: 'material-preview', size: 96, settings });
  const original = run(base);
  const color = run({ ...base, mapSettings: { ...base.mapSettings, brickColor: '#103050' } });
  assert.notDeepEqual(color.maps.baseColor, original.maps.baseColor);
  assert.deepEqual(color.maps.height, original.maps.height);
  const flipped = run({ ...base, mapSettings: { ...base.mapSettings, normalY: 'down' } });
  assert.notDeepEqual(flipped.maps.normal, original.maps.normal);
  assert.deepEqual(flipped.maps.baseColor, original.maps.baseColor);
  const changed = run({ ...base, geometry: { ...base.geometry, seed: 99 } });
  assert.notDeepEqual(changed.maps.height, original.maps.height);
  assert.deepEqual(run(base).maps, original.maps);
});

test('Worker material boundary rejects bad contracts/resolutions without changing old texture jobs', () => {
  const runner = createJobRunner();
  for (const settings of [null, [], { seed: 42 }, { geometry: null }, { mapSettings: null }, { geometry: undefined }, { mapSettings: undefined }, { geometry: { rows: 3 } }, { mapSettings: { normalY: 'wrong' } }]) {
    assert.throws(() => runner.run({ kind: 'material-preview', settings, size: 96 }));
  }
  for (const size of [0, 17, 512, 2048, '256']) assert.throws(() => runner.run({ kind: 'material-preview', settings: {}, size }), /해상도/);
  assert.deepEqual(validateBrickWorkspace(), BRICK_WORKSPACE_DEFAULTS);
  assert.equal(runner.run({ kind: 'preview', settings: DEFAULTS, size: 96 }).pixels.length, 96 * 96 * 4);
});

test('Material history groups nested controls, validates edits, preserves redo on no-op and restores both groups', () => {
  let state = createHistory(BRICK_WORKSPACE_DEFAULTS, validateBrickWorkspace);
  const reduce = action => { state = historyReducer(state, action, validateBrickWorkspace, equalBrickWorkspace); return state; };
  const drag = {};
  for (const damage of [0.5, 0.8]) reduce({ type: 'patch', value: { geometry: { ...state.present.geometry, damage } }, group: drag });
  assert.equal(state.past.length, 1);
  reduce({ type: 'undo' }); assert.equal(state.present.geometry.damage, 0.25);
  const unchanged = state;
  reduce({ type: 'patch', value: structuredClone(state.present) });
  assert.equal(state, unchanged);
  reduce({ type: 'redo' }); assert.equal(state.present.geometry.damage, 0.8);
  reduce({ type: 'patch', value: { mapSettings: { ...state.present.mapSettings, brickColor: '#123456' } } });
  reduce({ type: 'replace', value: BRICK_WORKSPACE_DEFAULTS });
  assert.deepEqual(state.present, BRICK_WORKSPACE_DEFAULTS);
  reduce({ type: 'undo' }); assert.equal(state.present.mapSettings.brickColor, '#123456');
  assert.equal(state.present.geometry.damage, 0.8);
  const before = state;
  assert.throws(() => reduce({ type: 'patch', value: { geometry: { rows: 3 } } }));
  assert.equal(state, before);
});

test('Bundled material Worker reuses transferred cache, cancels active work and returns only the latest request', async () => {
  const { workerSource } = await buildArtifact();
  let created = 0;
  const factory = () => {
    created++;
    const thread = new NodeWorker(`const {parentPort}=require('node:worker_threads');globalThis.self={postMessage:(data,transfer)=>parentPort.postMessage(data,transfer)};${workerSource}\nparentPort.on('message',data=>self.onmessage({data}));`, { eval: true });
    const adapter = { postMessage: data => thread.postMessage(data), terminate: () => thread.terminate() };
    thread.on('message', data => adapter.onmessage?.({ data }));
    thread.on('error', error => adapter.onerror?.({ message: error.message }));
    return adapter;
  };
  const client = new WorkerClient(factory, 15000), job = { kind: 'material-preview', size: 96, settings: BRICK_WORKSPACE_DEFAULTS };
  try {
    const a = await client.request(job), b = await client.request(job);
    assert.equal(created, 1);
    assert.deepEqual(b.maps, a.maps, 'Transfer must not detach cached map buffers');
    assert.deepEqual(a.maps, generateBrickMaterial({}, 96).maps);
    const precise = await client.request({ ...job, size: 256 });
    assert.deepEqual(precise.maps, generateBrickMaterial({}, 256).maps);
    let started;
    const progress = new Promise(resolve => { started = resolve; });
    const heavy = client.request({ ...job, size: 256, settings: { ...job.settings, mapSettings: { aoRadius: 12 } } }, started);
    const rejected = assert.rejects(heavy, { name: 'AbortError' });
    await progress;
    client.cancel(); await rejected;
    assert.deepEqual((await client.request(job)).maps, a.maps);
    assert.equal(created, 2);
    const stale = client.request(job), discarded = assert.rejects(stale, { name: 'AbortError' });
    const latest = client.request({ ...job, settings: { geometry: { seed: 99 } } });
    await discarded;
    assert.deepEqual((await latest).maps, generateBrickMaterial({ seed: 99 }, 96).maps);
    await assert.rejects(client.request({ ...job, size: 512 }), /해상도/);
    assert.deepEqual((await client.request(job)).maps, a.maps);
  } finally { client.dispose(); }
});

async function loadWorkspaces() {
  await fs.mkdir(path.join(root, '.cache'), { recursive: true });
  const outfile = path.join(root, '.cache/brick-workspace-test.cjs');
  await build({ stdin: { contents: "export { ForgeWorkspace } from './src/ui/forge-workspace.jsx'; export { BrickWorkspace } from './src/ui/brick-workspace.jsx';", resolveDir: root, loader: 'jsx' }, bundle: true, packages: 'external', platform: 'node', format: 'cjs', jsx: 'automatic', outfile });
  return createRequire(import.meta.url)(outfile);
}

test('Brick column input preserves custom rows and history on blur and only couples rows on a column change', async t => {
  const { BrickWorkspace } = await loadWorkspaces();
  let editor;
  await act(() => { editor = TestRenderer.create(React.createElement(BrickWorkspace, { active: false })); });
  t.after(() => act(() => editor.unmount()));
  const columns = editor.root.findByProps({ 'aria-label': 'Brick Count (가로 벽돌 수) 직접 입력' });
  const pairs = editor.root.findByProps({ 'aria-label': 'Row Pairs (세로 행 쌍) 직접 입력' });
  const button = text => editor.root.findAllByType('button').find(node => node.props['aria-label'] === text || node.children.includes(text));
  const undo = button('실행 취소 (Undo)'), redo = button('다시 실행 (Redo)');
  const enter = () => columns.props.onKeyDown({ key: 'Enter', preventDefault() {} });

  await act(() => pairs.props.onChange({ target: { value: '6' } }));
  await act(() => pairs.props.onBlur());
  await act(() => columns.props.onBlur());
  assert.equal(pairs.props.value, '6', 'leaving 4 columns unchanged must preserve 12 rows');
  await act(() => undo.props.onClick());
  assert.equal(pairs.props.value, '4', 'one undo must reach the initial 8 rows');
  assert.equal(undo.props.disabled, true);
  await act(enter);
  assert.equal(redo.props.disabled, false);
  await act(() => redo.props.onClick());
  assert.equal(pairs.props.value, '6');

  await act(() => columns.props.onChange({ target: { value: '5' } }));
  await act(enter);
  await act(() => columns.props.onBlur());
  assert.equal(pairs.props.value, '5', 'changing to 5 columns sets 10 rows');
  await act(() => undo.props.onClick());
  assert.deepEqual([columns.props.value, pairs.props.value], ['4', '6']);
  await act(enter);
  await act(() => columns.props.onBlur());
  assert.equal(redo.props.disabled, false, 'confirming 4 columns must keep the 5-column redo entry');
  await act(() => redo.props.onClick());
  assert.deepEqual([columns.props.value, pairs.props.value], ['5', '5']);
});

test('Material and mode UI statically render named inputs, five maps, hidden inactive workspace and independent IDs', async () => {
  const { ForgeWorkspace, BrickWorkspace } = await loadWorkspaces();
  const material = renderToStaticMarkup(React.createElement(BrickWorkspace));
  assert.match(material, /aria-label="재질 맵 선택"/);
  for (const [label, meaning] of [['Base Color', '표면 색상'], ['Height', '높이'], ['Normal', '표면 방향'], ['Roughness', '반사 거칠기'], ['AO', '차폐'], ['Packed', '채널 데이터']]) {
    assert.ok(material.includes(`class="material-map-name">${label}</span> <small class="material-map-meaning">${meaning}</small></button>`));
  }
  assert.match(material, /재질 생성 취소/);
  assert.match(material, /2×2 반복 보기/);
  assert.match(material, /프로젝트 저장/);
  assert.match(material, /열기 \(JSON\)/);
  assert.match(material, /선택 맵 ZIP 저장/);
  assert.match(material, /새로고침 전 프로젝트 JSON을 저장하세요/);
  assert.match(material, /Packed PNG/);
  // Switching the new panes must leave both control sets mounted and correctly
  // labelled, including output controls that are hidden in the default view.
  for (const type of ['brick', 'stone', 'concrete', 'tile', 'custom']) {
    for (const initialSection of ['material', 'output']) {
      const paneMarkup = renderToStaticMarkup(React.createElement(BrickWorkspace, { material: type, initialSection }));
      const panes = [...paneMarkup.matchAll(/<section\b[^>]*class="[^"]*material-(edit|output)-pane"[^>]*>/g)];
      assert.equal(panes.length, 2);
      for (const [tag, pane] of panes) {
        const selected = (pane === 'edit' ? 'material' : 'output') === initialSection;
        const id = tag.match(/\bid="([^"]+)"/)[1];
        assert.equal(tag.includes('hidden=""'), !selected);
        assert.ok(paneMarkup.includes(`aria-pressed="${selected}" aria-controls="${id}"`));
      }
      assert.match(paneMarkup, /선택 맵 ZIP 저장/);
      assert.match(paneMarkup, /출력·패킹 설정/);
      assert.match(paneMarkup, /지정한 표면 색상: #[0-9a-f]{6}/i);
      assert.match(paneMarkup, /<dt>화면 표시<\/dt>/);
      assert.match(paneMarkup, /<dt>계산 해상도<\/dt>/);
      assert.match(paneMarkup, /<dt>출력 해상도<\/dt>/);
      assert.match(paneMarkup, />핵심 설정<\/h2>/);
      const split = paneMarkup.indexOf('<details class="brick-advanced material-advanced">');
      assert.ok(split > 0);
      assert.ok(!paneMarkup.slice(split, split + 90).includes('open='), 'Advanced controls start collapsed');
      const core = paneMarkup.slice(0, split), advanced = paneMarkup.slice(split);
      if (type === 'custom') {
        assert.match(core, />Source Type<\/label>/);
        assert.match(core, /Low Color/); assert.match(core, /Roughness \(기본 거칠기\)/);
        assert.doesNotMatch(core, /Enable fBm|Octaves 직접 입력|Blend Layer 2|Brightness 직접 입력|Micro Variation 직접 입력/);
        for (const term of ['Enable fBm', 'Octaves', 'Blend Layer 2', 'Levels', 'Filters', 'Height Influence']) assert.ok(advanced.includes(term), term);
      } else if (type !== 'brick') {
        assert.match(core, /Surface Color \(표면 색상\)/);
        assert.match(core, /Roughness \(표면 거칠기\)/);
        assert.doesNotMatch(core, /Color Variation \(색상 편차\)|Micro Variation \(미세 거칠기 편차\)|Height Variation/);
        assert.match(advanced, /Color Variation \(색상 편차\)/);
        assert.match(advanced, /Height Variation|Aggregate Scale/);
      }
    }
  }
  for (const [initialMap, meaning, space] of [
    ['baseColor', '표면 색상', 'sRGB'],
    ['height', '높이', 'Linear'],
    ['normal', '표면 방향', 'Linear'],
    ['roughness', '반사 거칠기', 'Linear'],
    ['ao', '차폐', 'Linear'],
    ['packed', '채널 데이터', 'Linear · RGBA'],
  ]) {
    const mapMarkup = renderToStaticMarkup(React.createElement(BrickWorkspace, { initialMap }));
    // Keep the data-space distinction visible outside the optional help details.
    const description = mapMarkup.slice(mapMarkup.indexOf('class="material-map-info"')).split('<details>')[0];
    assert.ok(description.includes(meaning));
    assert.ok(description.includes(space));
  }
  for (const initialMode of ['brick', 'custom', 'texture']) {
    const markup = renderToStaticMarkup(React.createElement(ForgeWorkspace, { initialMode }));
    assert.match(markup, /aria-label="작업 모드"/);
    assert.equal([...markup.matchAll(/class="mode-host" hidden=""/g)].length, 1);
    assert.equal([...markup.matchAll(/class="material-generator-host"[^>]*hidden=""/g)].length, 4);
    assert.doesNotMatch(markup, />벽돌 재질<\/button>/);
    const ids = [...markup.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(ids.length, new Set(ids).size);
    const labels = [...markup.matchAll(/<label\b[^>]*\bfor="([^"]+)"/g)].map(match => match[1]);
    for (const id of labels) assert.ok(ids.includes(id));
    for (const [tag] of markup.matchAll(/<(?:input|select)\b[^>]*>/g)) {
      const id = tag.match(/\bid="([^"]+)"/)?.[1];
      assert.ok(/aria-label="[^"]+"/.test(tag) || labels.includes(id), tag);
    }
    for (const [tag] of markup.matchAll(/<button\b[^>]*>/g)) assert.match(tag, /type="button"/);
  }
});
