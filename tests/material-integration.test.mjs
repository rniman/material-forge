import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { root } from '../tools/build.mjs';
import { createBrickProject, parseBrickProject, validateBrickProjectSettings, equalBrickProjectSettings } from '../src/settings/brick-project.js';
import { createCustomProject, parseCustomProject, validateCustomProjectSettings, equalCustomProjectSettings } from '../src/settings/custom-project.js';
import { createHistory, historyReducer } from '../src/settings/history.js';
import { generateBrickMaterial } from '../src/core/materials/brick-maps.js';
import { generateCustomMaterial } from '../src/core/materials/custom.js';
import { createJobRunner } from '../src/worker/jobs.js';
import { MATERIAL_PRESETS, materialPresetPatch } from '../src/data/material-presets.js';
import { createSurfaceProject, parseSurfaceProject } from '../src/settings/surface-material.js';
import { encodePng } from '../src/output/png-bytes.js';

test('Dedicated presets preserve project choices and reproduce the preview after JSON restore', () => {
  const runner = createJobRunner();
  for (const [material, recipes] of Object.entries(MATERIAL_PRESETS)) {
    const brick = material === 'brick';
    const project = brick ? createBrickProject : settings => createSurfaceProject(material, settings);
    const parse = brick ? parseBrickProject : text => parseSurfaceProject(material, text);
    const defaults = project().settings;
    const initial = project({ geometry: { seed: 743 }, mapSettings: { normalY: 'down', aoRadius: 11 },
      output: { name: 'wall', resolution: 256, maps: ['normal', 'packed'] } }).settings;
    const validate = settings => project(settings).settings;
    let history = createHistory(initial, validate);
    let previousMaps;
    for (const recipe of recipes) {
      const before = history.present;
      history = historyReducer(history, { type: 'patch', value: current => materialPresetPatch(recipe, defaults, current) }, validate);
      const { geometry, mapSettings, output } = history.present;
      assert.equal(geometry.seed, 743);
      assert.equal(mapSettings.normalY, 'down');
      assert.deepEqual(output, initial.output);
      assert.deepEqual(historyReducer(history, { type: 'undo' }, validate).present, before);
      const restored = parse(JSON.stringify(project(history.present)));
      assert.deepEqual(restored.settings, history.present);
      const prefix = brick ? 'material' : material + '-material';
      const { maps } = runner.run({ kind: prefix + '-preview', size: 256, settings: { geometry, mapSettings } });
      if (previousMaps) {
        for (const key of ['height', 'baseColor', 'roughness']) assert.notDeepEqual(maps[key], previousMaps[key], recipe.name);
      }
      const png = runner.run({ kind: prefix + '-png', map: 'normal', document: restored });
      assert.deepEqual(png.bytes, encodePng(maps.normal, 256), recipe.name);
      previousMaps = maps;
    }
  }
});

test('Material creation selects dedicated and custom generators with independent hosts and one top-level entry', async () => {
  await fs.mkdir(path.join(root, '.cache'), { recursive: true });
  const outfile = path.join(root, '.cache/material-integration-test.cjs');
  await build({ stdin: { contents: "export { ForgeWorkspace } from './src/ui/forge-workspace.jsx'; export { CustomMaterialWorkspace } from './src/ui/custom-material-workspace.jsx';", resolveDir: root, loader: 'jsx' }, bundle: true, packages: 'external', platform: 'node', format: 'cjs', jsx: 'automatic', outfile });
  const { ForgeWorkspace, CustomMaterialWorkspace } = createRequire(import.meta.url)(outfile);
  for (const initialMaterial of ['custom', 'brick']) {
    const markup = renderToStaticMarkup(React.createElement(CustomMaterialWorkspace, { initialMaterial }));
    const proceduralStart = markup.indexOf('<section class="material-generator-host" aria-label="Custom 자유 조합 작업"');
    const brickStart = markup.indexOf('<section class="material-generator-host" aria-label="Brick 전용 재질 작업"');
    const stoneStart = markup.indexOf('<section class="material-generator-host" aria-label="Stone 전용 재질 작업"');
    assert.ok(brickStart >= 0 && stoneStart > brickStart && proceduralStart > stoneStart);
    const procedural = markup.slice(proceduralStart), brick = markup.slice(brickStart, stoneStart);
    assert.equal(/^[^>]*hidden=""/.test(procedural), initialMaterial !== 'custom');
    assert.equal(/^[^>]*hidden=""/.test(brick), initialMaterial !== 'brick');
    for (const pane of [procedural, brick]) {
      assert.match(pane, /Generator \(생성 방식\)/);
      assert.match(pane, /Custom \(자유 조합\)/); assert.match(pane, /Brick \(벽돌\)/);
      assert.match(pane, /JSON은 저장한 생성 방식을 선택한 뒤 여세요/);
      assert.match(pane, /프로젝트 저장/); assert.match(pane, /선택 맵 ZIP 저장/); assert.match(pane, /3D 재질<\/button>/);
    }
    for (const label of ['Brick Count', '줄눈 폭', '줄눈 깊이', 'Surface Relief', 'Damage (손상)', '높이 편차', 'Mortar Color', 'Mortar Roughness']) assert.ok(brick.includes(label), label);
    assert.doesNotMatch(brick, /Height Sources|Stone \(돌\) 적용/);
    assert.match(procedural, /Height Sources/); assert.match(procedural, /프리셋 없이 기본 소스부터/);
    assert.doesNotMatch(procedural, /예제 프리셋|적용<\/button>/);
    const ids = [...markup.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]); assert.equal(ids.length, new Set(ids).size);
  }
  for (const initialMode of ['custom', 'brick', 'texture']) {
    const markup = renderToStaticMarkup(React.createElement(ForgeWorkspace, { initialMode }));
    assert.equal([...markup.matchAll(/<h1\b/g)].length, 1);
    assert.match(markup, /Material Forge<\/h1>/);
    assert.match(markup, /data-pane="preview"/);
    const paneSwitch = markup.match(/role="group" aria-label="작은 화면 작업 영역">(.*?)<\/div>/)?.[1];
    assert.match(paneSwitch, /aria-pressed="true">미리보기/);
    assert.match(paneSwitch, /aria-pressed="false">설정/);
    const nav = markup.slice(markup.indexOf('<nav'), markup.indexOf('</nav>'));
    assert.equal([...nav.matchAll(/<button/g)].length, 2);
    assert.match(nav, /재질 제작/); assert.match(nav, /텍스처·마스크 도구/); assert.doesNotMatch(nav, /벽돌 재질/);
    if (initialMode === 'brick') assert.match(markup, /aria-label="Brick 전용 재질 작업"><main/);
  }
});

test('Generator-specific histories, full brick parameters and restored documents preserve exact core maps', () => {
  const brick = createBrickProject({ geometry: { seed: 4294967295, columns: 7, rows: 14, mortarWidth: 0.13, mortarDepth: 0.81, heightVariation: 0.77, damage: 0.69 }, mapSettings: { mortarColor: '#81796e', mortarRoughness: 0.96, roughness: 0.62, normalY: 'down' }, output: { name: 'brick', resolution: 512, maps: ['normal', 'ao'] } });
  const custom = createCustomProject({ geometry: { noiseType: 'grid', scale: 4, seed: -123 }, output: { name: 'procedural', resolution: 256 } });
  let brickHistory = createHistory(brick.settings, validateBrickProjectSettings), customHistory = createHistory(custom.settings, validateCustomProjectSettings);
  const originalBrick = brickHistory.present, originalCustom = customHistory.present;
  brickHistory = historyReducer(brickHistory, { type: 'patch', value: { geometry: { ...brickHistory.present.geometry, damage: 0.9 } } }, validateBrickProjectSettings, equalBrickProjectSettings);
  customHistory = historyReducer(customHistory, { type: 'patch', value: { mapSettings: { ...customHistory.present.mapSettings, roughness: 0.5 } } }, validateCustomProjectSettings, equalCustomProjectSettings);
  assert.equal(brickHistory.past.length, 1); assert.equal(customHistory.past.length, 1);
  brickHistory = historyReducer(brickHistory, { type: 'undo' }, validateBrickProjectSettings, equalBrickProjectSettings);
  assert.deepEqual(brickHistory.present, originalBrick); assert.notDeepEqual(customHistory.present, originalCustom);
  customHistory = historyReducer(customHistory, { type: 'undo' }, validateCustomProjectSettings, equalCustomProjectSettings);
  assert.deepEqual(customHistory.present, originalCustom);
  const runner = createJobRunner();
  for (const [document, parse, kind, generate] of [[brick, parseBrickProject, 'material-preview', generateBrickMaterial], [custom, parseCustomProject, 'custom-material-preview', generateCustomMaterial]]) {
    const restored = parse(JSON.stringify(document));
    assert.equal(restored.formatVersion, 2); assert.deepEqual(restored.settings, document.settings);
    const expected = generate(document.settings.geometry, 96, document.settings.mapSettings);
    const preview = runner.run({ kind, settings: { geometry: restored.settings.geometry, mapSettings: restored.settings.mapSettings }, size: 96 });
    assert.deepEqual(preview.maps, expected.maps); assert.equal(preview.generatorVersion, document.generatorVersion);
  }
  assert.throws(() => parseCustomProject(JSON.stringify(brick)), /Generator → Brick/);
  assert.throws(() => parseBrickProject(JSON.stringify(custom)), /Generator → Custom/);
});
