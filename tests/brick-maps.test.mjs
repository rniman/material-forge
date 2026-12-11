import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { BRICK_MAP_DEFAULTS, BRICK_MATERIAL_VERSION, validateBrickMapSettings } from '../src/settings/brick-maps.js';
import { BRICK_GENERATOR_VERSION } from '../src/settings/brick.js';
import { generateBrickFields } from '../src/core/materials/brick.js';
import { generateBrickMaterial } from '../src/core/materials/brick-maps.js';
import { computeAO, computeNormalMap } from '../src/core/maps.js';

const hash = array => createHash('sha256').update(array).digest('hex');

test('Brick map contract validates colors, ranges, zero strengths and normal convention', () => {
  assert.deepEqual(validateBrickMapSettings(), BRICK_MAP_DEFAULTS);
  const input = { brickColor: '#ABCDEF', colorVariation: 0, roughness: 0, mortarRoughness: 0, roughnessVariation: 0, damageRoughness: 0, normalStrength: 0, aoIntensity: 0 };
  const copy = structuredClone(input), settings = validateBrickMapSettings(input);
  assert.deepEqual(input, copy);
  assert.equal(settings.brickColor, '#abcdef');
  assert.ok(Object.isFrozen(settings));
  for (const [key, value] of Object.entries(input)) if (key !== 'brickColor') assert.equal(settings[key], value);
  for (const bad of [null, [], false, new Map(), { brickColor: '#fff' }, { mortarColor: '#12345678' }, { damageColor: 'red' }, { brickColor: null }, { roughness: '0.5' }, { roughness: -0.01 }, { mortarRoughness: 1.01 }, { colorVariation: Infinity }, { roughnessVariation: NaN }, { aoRadius: 0 }, { aoRadius: 1.5 }, { aoRadius: 13 }, { normalY: 'invalid' }, { normalStrength: 21 }, { aoIntensity: 31 }, { seed: 42 }]) {
    assert.throws(() => validateBrickMapSettings(bad));
  }
  assert.throws(() => generateBrickMaterial({}, 256, { roughness: undefined }));
});

test('Brick material returns five opaque RGBA8 maps and keeps v1 fields unchanged', () => {
  const input = { seed: 73, damage: 0.8 };
  const result = generateBrickMaterial(input, 64);
  assert.equal(result.generatorVersion, BRICK_MATERIAL_VERSION);
  assert.equal(result.geometryVersion, BRICK_GENERATOR_VERSION);
  assert.equal(result.metallic, 0);
  assert.deepEqual(result.fields, generateBrickFields(input, 64).fields);
  assert.deepEqual(Object.keys(result.maps), ['baseColor', 'height', 'normal', 'roughness', 'ao']);
  for (const [key, pixels] of Object.entries(result.maps)) {
    assert.ok(pixels instanceof Uint8ClampedArray);
    assert.equal(pixels.length, 64 * 64 * 4);
    for (let index = 0; index < 64 * 64; index++) {
      assert.equal(pixels[index * 4 + 3], 255, key);
      if (['height', 'roughness', 'ao'].includes(key)) {
        assert.equal(pixels[index * 4], pixels[index * 4 + 1]);
        assert.equal(pixels[index * 4], pixels[index * 4 + 2]);
      }
      assert.equal(result.maps.height[index * 4], Math.floor(result.fields.height[index] * 255));
    }
  }
  assert.equal(result.mapInfo.baseColor.colorSpace, 'srgb');
  for (const key of ['height', 'normal', 'roughness', 'ao']) assert.equal(result.mapInfo[key].colorSpace, 'linear');
  assert.equal(result.mapInfo.normal.positiveY, 'image-up');
  const ao = computeAO(result.fields.height, 64, result.mapSettings.aoRadius, result.mapSettings.aoIntensity, true, 64 / 256);
  for (let index = 0; index < ao.length; index++) assert.equal(result.maps.ao[index * 4], Math.floor(ao[index] * 255));
});

test('Brick map v1 default five-map bytes retain their versioned reference', () => {
  const { maps } = generateBrickMaterial();
  assert.deepEqual(Object.fromEntries(Object.entries(maps).map(([key, pixels]) => [key, hash(pixels)])), {
    baseColor: 'b15cc3da3a9891b144fab8143f27f2e863b074c8c59dfb49d74c3780734d5b8b',
    height: '950ffeb26c64a49d9456f0617e12183266451ee0ed2d311984513d49a9a369c6',
    normal: 'f356b87263d280695dcc4b770b822e267a064f97e7738ecf7fb478d5285b49d7',
    roughness: '09a8ef41e8336fcb79596fb01e9d210ef7c46bff2e8e6a72f92fca84085c02bf',
    ao: '15a235f0f28eeb60b177e5013b7de0e07d4995248498f742e3fce56db3f703e8',
  });
});

test('Base Color and Roughness follow the shared brick/mortar coverage, including linear color blending', () => {
  const result = generateBrickMaterial(
    { columns: 2, rows: 4, damage: 0, mortarWidth: 0.2, bevelWidth: 0.1 }, 80,
    { brickColor: '#ffffff', mortarColor: '#000000', damageColor: '#ffffff', colorVariation: 0, roughness: 0.2, mortarRoughness: 0.8, roughnessVariation: 0, damageRoughness: 0, aoIntensity: 0 },
  );
  const at = (x, y, key) => result.maps[key][(y * 80 + x) * 4];
  assert.equal(at(0, 0, 'baseColor'), 0);
  assert.equal(at(20, 10, 'baseColor'), 255);
  const index = 10 * 80 + 3; // u=.0375, v=.125: half bevel coverage.
  assert.ok(Math.abs(result.fields.brickMask[index] - 0.5) < 1e-7);
  assert.equal(at(3, 10, 'baseColor'), 188, '50/50 black and white mix in linear RGB, then sRGB encode');
  assert.equal(at(3, 10, 'roughness'), 128);
  assert.equal(at(0, 0, 'roughness'), 204);
  assert.equal(at(20, 10, 'roughness'), 51);
});

test('Color/Roughness are independent of height amplitude, AO and Normal settings; zero controls are neutral', () => {
  const base = generateBrickMaterial({}, 64);
  const flat = generateBrickMaterial({ mortarDepth: 0 }, 64);
  assert.deepEqual(base.maps.baseColor, flat.maps.baseColor);
  assert.deepEqual(base.maps.roughness, flat.maps.roughness);
  assert.ok(flat.maps.height.every(value => value === 255));
  for (let index = 0; index < 64 * 64; index++) assert.deepEqual([...flat.maps.normal.subarray(index * 4, index * 4 + 4)], [127, 127, 255, 255]);
  assert.ok(flat.maps.ao.every(value => value === 255));
  const zero = generateBrickMaterial({}, 64, { normalStrength: 0, aoIntensity: 0 });
  for (const key of ['baseColor', 'roughness', 'height']) assert.deepEqual(zero.maps[key], base.maps[key]);
  assert.ok(zero.maps.ao.every(value => value === 255));
  for (let index = 0; index < 64 * 64; index++) assert.deepEqual([...zero.maps.normal.subarray(index * 4, index * 4 + 4)], [127, 127, 255, 255]);
  assert.ok(new Set(flat.maps.roughness.filter((_, index) => index % 4 === 0)).size > 1, 'Roughness remains a varying material attribute on flat height');
});

test('Damage produces co-located exposed clay and roughness changes on remaining brick faces', () => {
  const mapSettings = { brickColor: '#603020', damageColor: '#e0a060', colorVariation: 0, roughness: 0.4, mortarRoughness: 0.8, roughnessVariation: 0, damageRoughness: 0.4 };
  const clean = generateBrickMaterial({ damage: 0 }, 96, mapSettings);
  const damaged = generateBrickMaterial({ damage: 1 }, 96, mapSettings);
  let pits = 0, mortar = 0;
  for (let index = 0; index < 96 * 96; index++) {
    if (damaged.fields.brickMask[index] === 1 && damaged.fields.damageMask[index] > 0.2) {
      pits++;
      assert.ok(damaged.maps.baseColor[index * 4] > clean.maps.baseColor[index * 4]);
      assert.ok(damaged.maps.roughness[index * 4] > clean.maps.roughness[index * 4]);
      assert.ok(damaged.fields.height[index] < clean.fields.height[index]);
    }
    if (clean.fields.brickMask[index] === 0) {
      mortar++;
      assert.deepEqual(damaged.maps.baseColor.subarray(index * 4, index * 4 + 4), clean.maps.baseColor.subarray(index * 4, index * 4 + 4));
    }
  }
  assert.ok(pits > 0 && mortar > 0);
});

test('Normal convention uses image-up/down Y explicitly and preserves legacy default orientation', () => {
  const size = 16, heights = Float32Array.from({ length: size * size }, (_, index) => Math.floor(index / size) / size);
  const legacy = computeNormalMap(heights, size, 1, false);
  const down = computeNormalMap(heights, size, 1, false, 1, 1);
  const up = computeNormalMap(heights, size, 1, false, 1, -1);
  assert.deepEqual(legacy, down);
  const middle = (8 * size + 8) * 4;
  assert.ok(up[middle + 1] > 127 && down[middle + 1] < 127, 'Rising height toward image-bottom tilts normal toward image-top');
  const a = generateBrickMaterial({}, 64, { normalY: 'up' }), b = generateBrickMaterial({}, 64, { normalY: 'down' });
  assert.notDeepEqual(a.maps.normal, b.maps.normal);
  for (const key of ['baseColor', 'height', 'roughness', 'ao']) assert.deepEqual(a.maps[key], b.maps[key]);
  assert.deepEqual(a.maps.normal, computeNormalMap(a.fields.height, 64, a.mapSettings.normalStrength, true, 64 / 256, -1));
});

test('Brick map settings roundtrip and extreme inputs produce deterministic finite byte maps', () => {
  for (const geometry of [{ seed: 0, columns: 1, rows: 2 }, { seed: 4294967295, columns: 32, rows: 64, damage: 1 }]) {
    const a = generateBrickMaterial(geometry, 32, { brickColor: '#000000', mortarColor: '#ffffff', roughness: 0, mortarRoughness: 1, roughnessVariation: 1, damageRoughness: 1, aoIntensity: 30, normalStrength: 20 });
    const json = JSON.parse(JSON.stringify({ settings: a.settings, mapSettings: a.mapSettings }));
    const b = generateBrickMaterial(json.settings, 32, json.mapSettings);
    for (const key of Object.keys(a.maps)) {
      assert.equal(hash(a.maps[key]), hash(b.maps[key]));
      assert.ok(a.maps[key].every(value => Number.isFinite(value) && value >= 0 && value <= 255));
    }
  }
});

test('Five material maps preserve identical UV bytes at 256/512 and wrap derived neighborhoods', () => {
  const a = generateBrickMaterial({ seed: 73, columns: 5, rows: 10, damage: 0.8 }, 256, { aoRadius: 2 });
  const b = generateBrickMaterial(a.settings, 512, a.mapSettings);
  for (const key of Object.keys(a.maps)) for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) for (let channel = 0; channel < 4; channel++) {
    assert.equal(a.maps[key][(y * 256 + x) * 4 + channel], b.maps[key][(y * 2 * 512 + x * 2) * 4 + channel], key);
  }
  const tiled = new Float32Array(512 * 512);
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) tiled[y * 512 + x] = a.fields.height[(y % 256) * 256 + x % 256];
  const normal = computeNormalMap(tiled, 512, a.mapSettings.normalStrength, true, 1, -1);
  const ao = computeAO(tiled, 512, a.mapSettings.aoRadius, a.mapSettings.aoIntensity, true, 1);
  // A 2x2 repeated height field uses the original tile's UV step (one pixel here).
  for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
    const reference = ((y % 256) * 256 + x % 256) * 4, actual = (y * 512 + x) * 4;
    for (let channel = 0; channel < 4; channel++) assert.equal(normal[actual + channel], a.maps.normal[reference + channel]);
    assert.equal(Math.floor(ao[y * 512 + x] * 255), a.maps.ao[reference]);
  }
});
