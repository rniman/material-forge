import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { build } from 'esbuild';
import { DEFAULTS } from '../src/settings/defaults.js';
import { MATERIAL_TYPES } from '../src/settings/material-types.js';
import { validateSettings } from '../src/settings/schema.js';
import { BASE_MAPS, mapAdjustments, OUTPUT_MAPS } from '../src/settings/texture-output.js';
import { MATERIAL_WORKSPACES } from '../src/ui/material-workspaces.js';
import { workspaceAction } from '../src/ui/workspace-shortcuts.js';
import { previewStatus } from '../src/ui/worker-preview.js';

test('Both workspaces respect native editing and browser shortcuts', () => {
  const action = (key, extras = {}) => workspaceAction({ key, ...extras });
  assert.equal(action('z', { ctrlKey: true }), 'undo');
  assert.equal(action('Z', { metaKey: true, shiftKey: true }), 'redo');
  assert.equal(action('y', { ctrlKey: true }), 'redo');
  for (const key of ['+', '=']) assert.equal(action(key), 'zoomIn');
  assert.equal(action('-'), 'zoomOut');
  for (const ignored of [
    { altKey: true },
    { isComposing: true },
    { defaultPrevented: true },
    { target: { isContentEditable: true } },
    { target: { closest: () => ({}) } },
  ]) {
    assert.equal(action('z', { ctrlKey: true, ...ignored }), null);
    assert.equal(action('+', ignored), null);
  }
  assert.equal(action('=', { ctrlKey: true }), null);
  assert.equal(action('-', { metaKey: true }), null);
});

test('Each material routes defaults, history validation and exports to the same generator', () => {
  assert.deepEqual(Object.keys(MATERIAL_WORKSPACES), MATERIAL_TYPES);
  for (const type of MATERIAL_TYPES) {
    const { defaults, validate, equal, previewKind, fileOptions } = MATERIAL_WORKSPACES[type];
    const prefix = type === 'brick' ? 'material' : type + '-material';
    assert.equal(previewKind, prefix + '-preview');
    assert.equal(fileOptions.pngKind, prefix + '-png');
    assert.equal(fileOptions.zipKind, prefix + '-zip');
    assert.ok(equal(validate(defaults), validate({})));
    assert.throws(() => validate({ geometry: { seed: 'bad' } }));
  }
});

test('Preview status distinguishes display failure, worker errors, cancellation and completion', () => {
  assert.equal(previewStatus({}), 'idle');
  assert.equal(previewStatus({ cancelled: true }), 'cancelled');
  assert.equal(previewStatus({ busy: true }), 'busy');
  assert.equal(previewStatus({ error: 'failed' }), 'error');
  assert.equal(previewStatus({ busy: true }, 'canvas failure'), 'error');
});

test('Texture output keeps all channels wired, applies presets atomically and remembers ZIP selection', async () => {
  const outfile = path.resolve('.cache/texture-output-controls-test.cjs');
  await build({
    entryPoints: ['src/ui/texture-output.jsx'],
    outfile,
    bundle: true,
    platform: 'node',
    packages: 'external',
    format: 'cjs',
    jsx: 'automatic',
  });
  const { TextureOutput } = createRequire(import.meta.url)(outfile);
  const changes = [],
    exports = [];
  let settings = { ...DEFAULTS, useChannelPack: true };
  const render = (collapsed = {}) =>
    React.createElement(TextureOutput, {
      settings,
      collapsed,
      displayedMap: 'packed',
      field: () => () => {},
      change: (patch) => changes.push(patch),
      runExport: (...args) => exports.push(args),
    });
  let panel;
  act(() => {
    panel = create(render());
  });
  try {
    const byLabel = (label) => panel.root.findByProps({ 'aria-label': label });
    const click = (text) =>
      act(() =>
        panel.root
          .findAllByType('button')
          .find((button) => String(button.children[0]).startsWith(text))
          .props.onClick(),
      );
    const zipMaps = panel.root.findAllByType('input').filter((input) => input.props.type === 'checkbox');
    assert.deepEqual(
      zipMaps.map((input) => input.props['aria-label']),
      OUTPUT_MAPS.map((map) => 'ZIP ' + map),
    );
    for (const ch of 'RGBA') {
      act(() => byLabel(ch + ' channel source').props.onChange({ target: { value: 'normalR' } }));
      assert.deepEqual(changes.pop(), { ['pack' + ch]: 'normalR' });
      act(() => byLabel('Invert ' + ch + ' channel').props.onClick());
      assert.deepEqual(changes.pop(), { ['packInv' + ch]: !settings['packInv' + ch] });
    }
    click('Unity Mask');
    assert.equal(changes.length, 1);
    settings = validateSettings({ ...settings, ...changes.pop() });
    assert.equal(settings.packInvA, true);
    assert.deepEqual(mapAdjustments(settings), { normal: false, ao: true, curvature: false });
    act(() => panel.update(render()));
    assert.equal(byLabel('Invert A channel').props['aria-pressed'], true);
    click('Normal+H');
    settings = validateSettings({ ...settings, ...changes.pop() });
    assert.equal(settings.packInvA, false);
    assert.deepEqual(mapAdjustments(settings), { normal: true, ao: false, curvature: false });
    act(() => byLabel('ZIP packed').props.onChange({ target: { checked: true } }));
    act(() => panel.update(render({ xport: true })));
    act(() => panel.update(render()));
    click('선택 맵 ZIP 저장');
    click('Packed PNG 저장');
    assert.deepEqual(exports, [
      ['zip', [...BASE_MAPS, 'packed']],
      ['png', ['packed']],
    ]);
  } finally {
    act(() => panel.unmount());
  }
});
