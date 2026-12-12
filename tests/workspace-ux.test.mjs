import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { build } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CHOICE_THUMBNAILS } from '../src/data/choice-thumbnails.js';
import { choiceThumbnails } from '../tools/choice-thumbnails.mjs';
import { decodeRgbaPng } from '../tools/inspect-png.mjs';

const outfile = path.resolve('.cache/workspace-ux-test.cjs');
await build({
  entryPoints: ['src/ui/preview-stage.jsx'], outfile, bundle: true,
  platform: 'node', packages: 'external', format: 'cjs', jsx: 'automatic',
});
const { layoutViewport, zoomAt, PreviewStage, ZoomTools } = createRequire(import.meta.url)(outfile);
const fit = { size: 'fit', x: 0, y: 0 };

test('Material and preset cards embed reproducible 96px samples', () => {
  const samples = choiceThumbnails();
  assert.equal(Object.keys(samples).length, 22);
  assert.deepEqual(samples, CHOICE_THUMBNAILS);
  for (const url of Object.values(samples)) {
    assert.match(url, /^data:image\/png;base64,/);
    assert.equal(decodeRgbaPng(Buffer.from(url.split(',')[1], 'base64')).size, 96);
  }
});

test('Fit and 1:1 track viewport and tiled canvas size, limiting pan to visible pixels', () => {
  assert.deepEqual(layoutViewport(fit, 300, 500, 256), { size: 300, x: 0, y: 0 });
  const native = { size: 'native', x: -300, y: 300 };
  assert.deepEqual(layoutViewport(native, 300, 500, 256), { size: 256, x: 0, y: 0 });
  assert.deepEqual(layoutViewport(native, 300, 500, 512), { size: 512, x: -106, y: 6 });
});

test('Wheel zoom anchors the pointer, reverses and stops at the zoom bounds', () => {
  const enlarged = zoomAt(fit, 400, 400, 256, 1, 80, -40);
  assert.deepEqual(enlarged, { size: 500, x: -20, y: 10 });
  assert.deepEqual(zoomAt(enlarged, 400, 400, 256, -1, 80, -40), { size: 400, x: 0, y: 0 });
  assert.equal(zoomAt({ ...fit, size: 64 }, 400, 400, 256, -1).size, 64);
  assert.equal(zoomAt({ ...fit, size: 4096 }, 400, 400, 256, 1).size, 4096);
});

test('Split view uses the same transform, labels both Seeds and exposes a keyboard slider', () => {
  const viewport = { width: 400, height: 400, nativeSize: 256, size: 512, x: 5, y: -4, mode: 512 };
  const render = reference => renderToStaticMarkup(React.createElement(PreviewStage, {
    viewport, reference, seeds: [42, 73],
  }, 'current'));
  assert.doesNotMatch(render(null), /type="range"/);
  const markup = render('reference');
  assert.equal(markup.match(/width:512px;height:512px;margin-left:-251px;margin-top:-260px/g).length, 2);
  assert.match(markup, /A · 42.*B · 73/);
  assert.match(markup, /type="range"[^>]*aria-label="기준 A와 현재 B의 분할 위치"[^>]*value="50"/);
  assert.match(renderToStaticMarkup(React.createElement(ZoomTools, { viewport })), /200%/);
});
