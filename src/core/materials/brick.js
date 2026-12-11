import { fade, clamp01 } from '../math.js';
import { BRICK_GENERATOR_VERSION, validateBrickSettings } from '../../settings/brick.js';
import { deriveSeed, cellRandom } from './seed.js';

const wrap = (value, period) => ((value % period) + period) % period;
// Quantize wrapped UVs, not pixels, so integer tile shifts share sample locations.
const periodicUV = value => (Math.round(wrap(value, 1) * 1e12) / 1e12) % 1;
const smooth = value => { const t = clamp01(value); return t * t * (3 - 2 * t); };

function periodicNoise(u, v, columns, rows, seed) {
  const x = u * columns, y = v * rows;
  const ix = Math.floor(x), iy = Math.floor(y);
  const sx = fade(x - ix), sy = fade(y - iy);
  const at = (dx, dy) => cellRandom(wrap(ix + dx, columns), wrap(iy + dy, rows), seed);
  const top = at(0, 0) * (1 - sx) + at(1, 0) * sx;
  const bottom = at(0, 1) * (1 - sx) + at(1, 1) * sx;
  return top * (1 - sy) + bottom * sy;
}

/** Pure, resolution-independent sampler. All fields refer to the same brick layout. */
const brickFields = ['brickMask', 'mortarMask', 'damageMask', 'surfaceNoise', 'brickVariation', 'height', 'brickId'];

export function createBrickSampler(input = {}, fieldNames = brickFields) {
  const settings = validateBrickSettings(input);
  const { seed, columns, rows, mortarWidth, mortarDepth, bevelWidth, heightVariation, surfaceRelief, damage } = settings;
  const seeds = Object.freeze(Object.fromEntries(
    ['height', 'surface', 'micro', 'damage', 'color', 'roughness'].map(domain => [domain, deriveSeed(seed, `brick/${domain}`)]),
  ));
  const cellSize = 1 / Math.max(columns, rows);
  const halfGap = mortarWidth * cellSize * 0.5;
  const bevel = bevelWidth * cellSize;
  const profile = distance => bevel === 0 ? Number(distance > 0) : smooth(distance / bevel);
  // Per-brick variation is shared by every sample of that brick, including tile copies.
  const variations = fieldNames.includes('brickVariation') ? new Float32Array(columns * rows) : null;
  const elevations = fieldNames.includes('height') ? new Float32Array(columns * rows) : null;
  const needsDamageMask = fieldNames.includes('damageMask');
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const index = row * columns + column;
    if (variations) variations[index] = cellRandom(column, row, seeds.color);
    if (elevations) elevations[index] = cellRandom(column, row, seeds.height);
  }

  const sample = (u, v) => {
    if (!Number.isFinite(u) || !Number.isFinite(v)) throw new TypeError('벽돌 UV는 유한한 숫자여야 합니다.');
    u = periodicUV(u); v = periodicUV(v);
    const y = v * rows, row = Math.floor(y), localY = y - row;
    const x = u * columns + (row % 2) * 0.5;
    const rawColumn = Math.floor(x), column = wrap(rawColumn, columns), localX = x - rawColumn;
    const index = row * columns + column;
    // UV distances keep horizontal and vertical mortar the same width on a square tile.
    const distance = Math.min(localX / columns, (1 - localX) / columns, localY / rows, (1 - localY) / rows) - halfGap;
    const damageNoise = periodicNoise(u, v, columns * 4, rows * 4, seeds.damage);
    const chip = damage * cellSize * 0.12 * smooth((damageNoise - 0.35) / 0.5);
    const brickMask = profile(distance - chip);
    const mortarMask = 1 - brickMask;
    const pits = damage * smooth((damageNoise - 0.62) / 0.23);
    // Damage includes removed edge coverage and pits on the remaining brick face.
    const damageMask = needsDamageMask ? clamp01(profile(distance) - brickMask + brickMask * pits) : undefined;
    const surfaceNoise = periodicNoise(u, v, columns * 8, rows * 8, seeds.surface) * 0.7
      + periodicNoise(u, v, columns * 20, rows * 20, seeds.micro) * 0.3;
    // Heights are normalized, not meters. Depth controls total relief above mortar.
    let height;
    if (elevations) {
      const face = 1 - heightVariation * 0.15 * elevations[index] - surfaceRelief * 0.08 * surfaceNoise - pits * 0.25;
      height = clamp01(1 - mortarDepth + mortarDepth * brickMask * face);
    }
    return { brickId: index + 1, brickMask, mortarMask, damageMask, surfaceNoise, brickVariation: variations?.[index], height };
  };

  return Object.freeze({ material: 'brick', generatorVersion: BRICK_GENERATOR_VERSION, settings, seeds, sample });
}

/** Rasterize at x/size,y/size, matching the existing texture core's UV convention. */
export function generateBrickFields(input = {}, size = 256, keys = brickFields) {
  if (!Number.isInteger(size) || size < 1 || size > 2048) throw new RangeError('벽돌 크기는 1~2048 정수여야 합니다.');
  const sampler = createBrickSampler(input, keys);
  const fields = Object.fromEntries(keys.map(key => [key, key === 'brickId' ? new Uint32Array(size * size) : new Float32Array(size * size)]));
  if (keys.length) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const values = sampler.sample(x / size, y / size), index = y * size + x;
    for (const key of keys) fields[key][index] = values[key];
  }
  return { material: sampler.material, generatorVersion: sampler.generatorVersion, settings: sampler.settings, seeds: sampler.seeds, size, fields };
}
