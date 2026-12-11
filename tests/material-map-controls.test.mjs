import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import React from 'react';
import { unzipSync } from 'fflate';
import { createBrickProject, parseBrickProject } from '../src/settings/brick-project.js';
import { createCustomProject, parseCustomProject } from '../src/settings/custom-project.js';
import { createSurfaceProject, parseSurfaceProject } from '../src/settings/surface-material.js';
import { createHistory, historyReducer } from '../src/settings/history.js';
import { stableKey } from '../src/core/cache.js';
import { createJobRunner } from '../src/worker/jobs.js';
import { decodeRgbaPng } from '../tools/inspect-png.mjs';

const controls = element => {
  const found = [];
  const visit = node => {
    if (!React.isValidElement(node)) return;
    if (typeof node.props.onChange === 'function') found.push(node.props);
    React.Children.forEach(node.props.children, visit);
  };
  visit(element);
  return found;
};

test('Shared 3D strength callbacks edit saved maps, group undo, survive restoration and reach exported Normal/AO', async () => {
  await build({ entryPoints: ['src/ui/material-map-controls.jsx'], bundle: true, packages: 'external', platform: 'node', format: 'cjs', jsx: 'automatic', outfile: '.cache/material-map-controls-test.cjs' });
  const { MaterialMapControls } = createRequire(import.meta.url)('../.cache/material-map-controls-test.cjs');
  for (const type of ['brick', 'stone', 'concrete', 'tile', 'custom']) {
    const create = settings => type === 'brick' ? createBrickProject(settings) : type === 'custom' ? createCustomProject(settings) : createSurfaceProject(type, settings);
    const parse = text => type === 'brick' ? parseBrickProject(text) : type === 'custom' ? parseCustomProject(text) : parseSurfaceProject(type, text);
    const validate = settings => create(settings).settings, equal = (a, b) => stableKey(a) === stableKey(b);
    const defaults = create({ output: { resolution: 256, maps: ['normal', 'ao'] } }).settings;
    let history = createHistory(defaults, validate), group = {};
    const dispatch = action => { history = historyReducer(history, action, validate, equal); };
    const mapField = key => value => dispatch({ type: 'patch', value: current => ({ mapSettings: { ...current.mapSettings, [key]: value } }), group });
    const props = { maps: history.present.mapSettings, defaults: defaults.mapSettings, mapField };
    const both = controls(MaterialMapControls(props));
    assert.equal(both.length, 2);
    const normal = both.find(c => c.label.startsWith('Normal Strength')), ao = both.find(c => c.label.startsWith('AO Strength'));
    assert.deepEqual([normal.min, normal.max, normal.defaultValue], [0, 20, defaults.mapSettings.normalStrength]);
    assert.deepEqual([ao.min, ao.max, ao.defaultValue], [0, 30, defaults.mapSettings.aoIntensity]);
    normal.onChange(10); normal.onChange(0);
    assert.equal(history.past.length, 1, 'Normal dragging is one material-history gesture');
    group = {}; ao.onChange(0);
    assert.equal(history.past.length, 2);
    const changed = history.present;
    assert.deepEqual(changed.geometry, defaults.geometry);
    assert.deepEqual(changed.output, defaults.output);
    assert.equal(changed.mapSettings.normalStrength, 0); assert.equal(changed.mapSettings.aoIntensity, 0);
    assert.equal(changed.mapSettings.normalY, defaults.mapSettings.normalY); assert.equal(changed.mapSettings.aoRadius, defaults.mapSettings.aoRadius);
    dispatch({ type: 'undo' }); assert.equal(history.present.mapSettings.aoIntensity, defaults.mapSettings.aoIntensity);
    dispatch({ type: 'undo' }); assert.deepEqual(history.present, defaults);
    dispatch({ type: 'redo' }); dispatch({ type: 'redo' }); assert.deepEqual(history.present, changed);
    const restored = parse(JSON.stringify(create(changed))); assert.deepEqual(restored.settings, changed);
    const runner = createJobRunner(), prefix = type === 'brick' ? '' : `${type}-`;
    const before = runner.run({ kind: `${prefix}material-preview`, size: 96, settings: { geometry: defaults.geometry, mapSettings: defaults.mapSettings } });
    const after = runner.run({ kind: `${prefix}material-preview`, size: 96, settings: { geometry: changed.geometry, mapSettings: changed.mapSettings } });
    for (const map of ['baseColor', 'height', 'roughness']) assert.deepEqual(after.maps[map], before.maps[map]);
    for (const map of ['normal', 'ao']) assert.notDeepEqual(after.maps[map], before.maps[map]);
    const zip = unzipSync(runner.run({ kind: `${prefix}material-zip`, document: restored }).bytes);
    assert.deepEqual(JSON.parse(new TextDecoder().decode(zip['project.json'])), restored);
    for (const map of ['normal', 'ao']) {
      const pixels = decodeRgbaPng(zip[Object.keys(zip).find(name => name.includes(`_${map}_`))]).pixels;
      const neutral = map === 'normal' ? [127, 127, 255, 255] : [255, 255, 255, 255];
      for (let i = 0; i < pixels.length; i += 4) {
        for (let channel = 0; channel < 4; channel++) assert.equal(pixels[i + channel], neutral[channel]);
      }
    }
    // The 2D controls use the same callbacks; direction and radius stay available.
    assert.deepEqual(controls(MaterialMapControls({ ...props, kind: 'normal' })).map(c => c.label), ['Normal Strength (노멀 강도)', 'Normal Y (+G 방향)']);
    assert.deepEqual(controls(MaterialMapControls({ ...props, kind: 'ao' })).map(c => c.label), ['AO Radius (차폐 반경)', 'AO Strength (차폐 강도)']);
  }
});
