import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { unzipSync, strFromU8 } from 'fflate';
import { DEFAULTS } from '../src/settings/defaults.js';
import { createDocument, parseDocument } from '../src/settings/schema.js';
import { createCustomProject, parseCustomProject } from '../src/settings/custom-project.js';
import { createJobRunner } from '../src/worker/jobs.js';
import { sampleNoiseAt } from '../src/core/generate.js';
import { hash2f } from '../src/core/noise.js';
import { decodeRgbaPng } from '../tools/inspect-png.mjs';

const base = { ...DEFAULTS, useFbm: false, resolution: '256' };
const runner = createJobRunner();
const png = settings => runner.run({ kind: 'png', maps: ['height'], settings }).bytes;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const problem = { noiseType: 'worley', seed: 5, scale: 14, distanceMetric: 'manhattan', worleyOutput: 'f2-f1', seamless: true };

test('Truchet changes orientation with Seed and reproduces both preview and exported pixels', () => {
  for (const seamless of [false, true]) {
    const results = new Set();
    for (const seed of [0, 42, 999, -2147483648, 2147483647]) {
      const settings = { ...base, noiseType: 'truchet', scale: 8, seed, seamless };
      const pixels = decodeRgbaPng(png(settings)).pixels;
      const preview = createJobRunner().run({ kind: 'preview', settings, size: 256 });
      assert.deepEqual(pixels, preview.pixels);
      results.add(hash(pixels));
    }
    assert.equal(results.size, 5);
  }
});

test('Linear gradient spans every direction and reverses at 180 degrees, including tiled output', () => {
  for (const seamless of [false, true]) {
    const p = { ...base, noiseType: 'gradientLinear', seamless };
    for (let angle = 0; angle <= 180; angle++) {
      const sample = (u, v, patternAngle) => sampleNoiseAt(u, v, { ...p, patternAngle });
      let min = 1, max = 0;
      for (const x of [0, 0.25, 0.5, 0.75, 1]) for (const y of [0, 0.25, 0.5, 0.75, 1]) {
        const a = sample(x, y, angle), b = sample(x, y, angle + 180);
        assert.ok(a >= 0 && a <= 1 && Math.abs(a + b - 1) < 1e-12);
        min = Math.min(min, a); max = Math.max(max, a);
      }
      assert.ok(max - min > 0.99);
    }
    for (const patternAngle of [0, 90, 180, 225, 270, 360]) {
      const { pixels } = decodeRgbaPng(png({ ...p, patternAngle }));
      assert.ok(new Set(pixels.filter((_, i) => i % 4 === 0)).size > 100);
    }
    assert.deepEqual(png(p), png({ ...p, patternAngle: 360 }));
    for (const patternAngle of [0, 90, 180, 270]) {
      const axis = { ...p, patternAngle };
      const varying = patternAngle % 180 === 0 ? [0.375, 0.875] : [0.875, 0.375];
      assert.equal(sampleNoiseAt(...varying, axis), sampleNoiseAt(0.375, 0.375, axis));
    }
  }
});

// Independent wide search, including periodic copies of the same feature point.
function referenceDistances(x, y, seed, metric, wrap) {
  const distances = [];
  const cell = n => wrap ? ((n % wrap) + wrap) % wrap : n;
  for (let i = Math.floor(x) - 4; i <= Math.floor(x) + 4; i++) {
    for (let j = Math.floor(y) - 4; j <= Math.floor(y) + 4; j++) {
      const dx = Math.abs(x - i - hash2f(cell(i), cell(j), seed));
      const dy = Math.abs(y - j - hash2f(cell(i), cell(j), seed + 7919));
      distances.push(metric === 'manhattan' ? dx + dy : metric === 'chebyshev' ? Math.max(dx, dy) : Math.hypot(dx, dy));
    }
  }
  const [f1, f2] = distances.sort((a, b) => a - b);
  return { f1, f2, 'f2-f1': f2 - f1 };
}

test('Worley searches beyond adjacent cells when needed, with continuous wrapped Manhattan F2-F1', () => {
  const p = { ...base, ...problem };
  for (const e of [1e-6, 1e-9]) {
    assert.ok(Math.abs(sampleNoiseAt(-e, 0.90625, p) - sampleNoiseAt(e, 0.90625, p)) < 1e-5);
  }
  for (const distanceMetric of ['manhattan', 'euclidean', 'chebyshev']) for (const seamless of [true, false]) {
    for (const scale of [0.5, 7.3, 14]) for (const seed of [5, -91, 42]) {
      const frequency = seamless ? Math.ceil(scale / 2) : scale / 2;
      for (const u of [0, 0.001, 0.137, 0.999999]) for (const v of [0, 0.90625, 0.999]) {
        const expected = referenceDistances(u * frequency, v * frequency, seed, distanceMetric, seamless ? frequency : 0);
        for (const [worleyOutput, distance] of Object.entries(expected)) {
          const value = sampleNoiseAt(u, v, { ...p, distanceMetric, seamless, scale, seed, worleyOutput });
          assert.ok(Math.abs(value - distance) < 1e-10);
        }
      }
    }
  }
});

test('v3 and v4 keep the original PNG bytes for the three affected sources', () => {
  const hashes = {
    truchet: '93fabd5effc5c8eefcde19c744c5cf0a7adf0afc5b22ecb3f118a6d49a59562f',
    gradientLinear: 'd6aec2dfe7f9923eb0da26bdc48276dcff21758903300bbe4e0fb163ba8a9714',
    worley: 'afeaa9075e557c77f591a43acec7e05ad85f31b3b4540959331e42d82673810e',
  };
  for (const [noiseType, expected] of Object.entries(hashes)) {
    const p = { ...base, ...problem, noiseType, patternAngle: 225 };
    for (const generatorMode of ['stable', 'legacy']) {
      const saved = createDocument({ ...p, generatorMode });
      delete saved.settings.generatorMode;
      assert.equal(hash(png(parseDocument(JSON.stringify(saved)).settings)), expected);
    }
    assert.notEqual(hash(png(p)), expected);
  }
});

test('Custom restores v4 geometry and separates v5 preview, second layer, ZIP and manifest', () => {
  const geometry = { useBlend: true, blendMode: 'lerp', blendOpacity: 1, blend2Type: 'truchet', blend2Scale: 8 };
  const settings = { geometry, output: { resolution: 256, maps: ['height'] } };
  const current = createCustomProject(settings);
  assert.equal(current.geometryVersion, 'nf-v5');
  const old = { ...current, formatVersion: 1, geometryVersion: 'nf-v4-stable', settings };
  const restored = parseCustomProject(JSON.stringify(old));
  assert.equal(restored.settings.geometry.generatorMode, 'stable');
  assert.throws(() => parseCustomProject(JSON.stringify({ ...current, settings: restored.settings })));
  const versions = new Set();
  for (const document of [current, restored]) {
    const { geometry, mapSettings } = document.settings;
    const preview = runner.run({ kind: 'custom-material-preview', settings: { geometry, mapSettings }, size: 256 });
    assert.equal(preview.geometryVersion, document.geometryVersion);
    const files = unzipSync(runner.run({ kind: 'custom-material-zip', document }).bytes);
    assert.deepEqual(parseCustomProject(strFromU8(files['project.json'])), document);
    const manifest = JSON.parse(strFromU8(files['manifest.json']));
    assert.equal(manifest.geometryVersion, document.geometryVersion);
    assert.deepEqual(decodeRgbaPng(files[manifest.files.height.filename]).pixels, preview.maps.height);
    versions.add(hash(preview.maps.height));
  }
  assert.equal(versions.size, 2);
});
