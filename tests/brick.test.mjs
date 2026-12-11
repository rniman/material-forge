import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { BRICK_DEFAULTS, BRICK_GENERATOR_VERSION, validateBrickSettings } from '../src/settings/brick.js';
import { deriveSeed } from '../src/core/materials/seed.js';
import { createBrickSampler, generateBrickFields } from '../src/core/materials/brick.js';

const hash = array => createHash('sha256').update(new Uint8Array(array.buffer, array.byteOffset, array.byteLength)).digest('hex');
const continuous = ['brickMask', 'mortarMask', 'damageMask', 'height', 'surfaceNoise'];

test('Brick contract validates defaults, explicit zeros, unknown fields and invalid values without mutating input', () => {
  const input = { seed: 0, mortarWidth: 0, bevelWidth: 0, mortarDepth: 0, damage: 0, heightVariation: 0, surfaceRelief: 0 };
  const copy = structuredClone(input), settings = validateBrickSettings(input);
  assert.deepEqual(input, copy);
  for (const [key, value] of Object.entries(input)) assert.equal(settings[key], value);
  assert.deepEqual(validateBrickSettings(), BRICK_DEFAULTS);
  assert.ok(Object.isFrozen(settings));
  for (const bad of [null, [], false, 'brick', new Date(), { rows: 3 }, { columns: 0 }, { columns: 1.5 }, { rows: 66 }, { seed: -1 }, { seed: 2 ** 32 }, { seed: '42' }, { damage: NaN }, { mortarWidth: Infinity }, { bevelWidth: -0.1 }, { surfaceRelief: 1.1 }, { scale: 6 }, { seed: undefined }]) {
    assert.throws(() => validateBrickSettings(bad));
  }
  for (const bad of [0, -1, 2.5, NaN, Infinity, 2049, '256']) assert.throws(() => generateBrickFields({}, bad));
  for (const bad of [NaN, Infinity, '0', undefined]) assert.throws(() => createBrickSampler().sample(bad, 0));
});

test('Brick seed domains, JSON settings and sampling order preserve deterministic fields', () => {
  const settings = { seed: 4294967295, columns: 3, rows: 6, damage: 0.8 };
  const a = generateBrickFields(settings, 64), b = generateBrickFields(JSON.parse(JSON.stringify(a.settings)), 64);
  assert.equal(a.generatorVersion, BRICK_GENERATOR_VERSION);
  assert.deepEqual(a, b);
  assert.equal(new Set(Object.values(a.seeds)).size, 6);
  assert.equal(a.seeds.color, deriveSeed(settings.seed, 'brick/color'));
  const sampler = createBrickSampler(settings), sample = sampler.sample(-0.37, 0.63);
  for (let index = 0; index < 100; index++) sampler.sample(index / 101, index / 67);
  assert.deepEqual(sampler.sample(-0.37, 0.63), sample);
  const other = generateBrickFields({ ...settings, seed: 0 }, 64);
  for (const key of ['brickMask', 'damageMask', 'height', 'surfaceNoise', 'brickVariation']) assert.notEqual(hash(a.fields[key]), hash(other.fields[key]), key);
  const clean = generateBrickFields({ ...settings, damage: 0 }, 32);
  assert.ok(clean.fields.damageMask.every(value => value === 0));
  assert.deepEqual(clean.seeds, a.seeds, 'Control changes do not change derived seed domains');
});

test('Brick v1 default 256px fields retain their reference bytes', () => {
  const { fields } = generateBrickFields({}, 256);
  assert.deepEqual(Object.fromEntries(Object.entries(fields).map(([key, values]) => [key, hash(values)])), {
    brickMask: '6d42dd956b04992e5e57af4cd49a973e00a69f6ba8758c0fa126ce335c538cb7',
    mortarMask: '648043e154ec17dd04bbb809cda7280aab166102a3c16eb0c3c159b468fa2ed4',
    damageMask: '909c46306d13b73dbce5d6726eefe491b7f12cbc942411426ff36af9f18fe0e7',
    surfaceNoise: 'fbb93039a9b3b59f868678c714a231e37897e40d9598b117b9ed27bdc21557d1',
    brickVariation: 'cf027f22053ae7c45426b295bcc4ddcb4bc47ea9b7baf961e9b47a473e42037f',
    height: '11d01b9d0ecad623875183c619cb95276b0bea01952a4d9169c7df454d620471',
    brickId: '501487f0e555def8db2db5a436927f5cc7f5a227c25527bc24840f9df09a6b65',
  });
});

test('Brick geometry has equal-width mortar, half-brick bond, stable IDs and controllable bevel/depth', () => {
  const settings = { columns: 2, rows: 4, damage: 0, heightVariation: 0, surfaceRelief: 0, mortarWidth: 0.2, bevelWidth: 0 };
  const { sample } = createBrickSampler(settings);
  // Short cell side is 0.25 UV: the full joint is 0.05 UV in either direction.
  for (const [u, v] of [[0.024, 0.125], [0.25, 0.024], [0.501, 0.125], [0.25, 0.251]]) assert.equal(sample(u, v).brickMask, 0);
  for (const [u, v] of [[0.026, 0.125], [0.25, 0.026]]) assert.equal(sample(u, v).brickMask, 1);
  assert.equal(sample(0.25, 0.125).brickId, 1);
  assert.equal(sample(0.75, 0.125).brickId, 2);
  assert.equal(sample(0.25, 0.375).brickMask, 0, 'Odd row joint is shifted by half a brick');
  assert.equal(sample(0.5, 0.375).brickMask, 1);
  assert.equal(sample(0.001, 0.375).brickId, sample(0.999, 0.375).brickId);
  assert.equal(sample(0.25, 0.125).height, 1);
  assert.equal(sample(0, 0).height, 1 - BRICK_DEFAULTS.mortarDepth);
  const bevel = createBrickSampler({ ...settings, bevelWidth: 0.1 }).sample(0.0375, 0.125);
  assert.ok(Math.abs(bevel.brickMask - 0.5) < 1e-8);
  assert.ok(generateBrickFields({ ...settings, mortarDepth: 0 }, 32).fields.height.every(value => value === 1));
});

test('Brick fields stay finite, normalized and aligned across representative seeds and parameter extremes', () => {
  for (const settings of [
    {}, { seed: 0, columns: 1, rows: 2 },
    { seed: 4294967295, columns: 32, rows: 64, mortarWidth: 0.3, bevelWidth: 0.2, heightVariation: 1, surfaceRelief: 1, damage: 1, mortarDepth: 1 },
    { seed: 7, columns: 5, rows: 10, mortarWidth: 0, bevelWidth: 0, damage: 0, mortarDepth: 0 },
  ]) {
    const result = generateBrickFields(settings, 96), { fields } = result;
    const variations = new Map();
    for (let index = 0; index < 96 * 96; index++) {
      for (const [key, values] of Object.entries(fields)) {
        assert.equal(values.length, 96 * 96);
        assert.ok(Number.isFinite(values[index]), key);
        if (key !== 'brickId') assert.ok(values[index] >= 0 && values[index] <= 1, key);
      }
      const id = fields.brickId[index];
      assert.ok(id >= 1 && id <= result.settings.columns * result.settings.rows);
      if (variations.has(id)) assert.equal(fields.brickVariation[index], variations.get(id));
      variations.set(id, fields.brickVariation[index]);
      assert.ok(Math.abs(fields.brickMask[index] + fields.mortarMask[index] - 1) < 1e-7);
      assert.ok(fields.height[index] >= 1 - result.settings.mortarDepth - 1e-7);
      if (fields.brickMask[index] === 0) assert.ok(Math.abs(fields.height[index] - (1 - result.settings.mortarDepth)) < 1e-7);
    }
  }
  const base = { seed: 73, columns: 5, rows: 10 };
  const clean = generateBrickFields({ ...base, damage: 0 }, 64).fields;
  const worn = generateBrickFields({ ...base, damage: 1 }, 64).fields;
  for (let index = 0; index < 64 * 64; index++) {
    assert.ok(worn.brickMask[index] <= clean.brickMask[index]);
    assert.ok(worn.height[index] <= clean.height[index]);
  }
});

test('Brick repetition matches integer UV shifts and boundary neighborhoods without copy blending', () => {
  for (const columns of [1, 3, 8, 32]) for (const rows of [2, 6, 64]) for (const seed of [0, 42, 4294967295]) {
    const { sample } = createBrickSampler({ columns, rows, seed, damage: 0.8 });
    for (const [u, v] of [[0, 0], [-0.371, 1.139], [0.123, 0.739], [0.999999, 0.5]]) {
      const expected = sample(u, v);
      for (const [du, dv] of [[1, 0], [0, -1], [-2, 3]]) assert.deepEqual(sample(u + du, v + dv), expected);
    }
    for (const axis of [0, 1]) for (const t of [0.137, 0.367, 0.793]) {
      const at = coordinate => axis ? sample(t, coordinate) : sample(coordinate, t);
      const epsilon = 1e-7, left = at(-epsilon), center = at(0), right = at(epsilon);
      for (const key of continuous) {
        assert.ok(Math.abs(left[key] - right[key]) < 0.001, `${key}: boundary jump`);
        assert.ok(Math.abs((right[key] - center[key]) / epsilon - (center[key] - left[key]) / epsilon) < 2, `${key}: boundary slope`);
      }
    }
  }
});

test('Brick resolution changes retain the same UV fields in draft and output grids', () => {
  const settings = { seed: 73, columns: 5, rows: 10, damage: 0.8 };
  const reference = generateBrickFields(settings, 32);
  for (const size of [96, 256, 512]) {
    const result = generateBrickFields(settings, size), step = size / 32;
    for (const key of Object.keys(reference.fields)) for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      assert.equal(result.fields[key][y * step * size + x * step], reference.fields[key][y * 32 + x], `${size}/${key}/${x}/${y}`);
    }
  }
});
