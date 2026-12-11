import { clamp01 } from '../math.js';
import { BRICK_MAPS } from '../../settings/brick-workspace.js';
import { needsHeight, renderMaterialMaps } from './selected-maps.js';
import { generateBrickFields } from './brick.js';
import { cellRandom } from './seed.js';
import { BRICK_MATERIAL_VERSION, validateBrickMapSettings } from '../../settings/brick-maps.js';

// Colors are authored/encoded as sRGB; interpolation and tinting happen in linear RGB.
const toLinear = value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
const toSrgb = value => value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
const color = hex => [1, 3, 5].map(start => toLinear(parseInt(hex.slice(start, start + 2), 16) / 255));

function brickBaseColor(fields, size, settings) {
  const brick = color(settings.brickColor), mortar = color(settings.mortarColor), exposed = color(settings.damageColor);
  const pixels = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const coverage = fields.brickMask[i], damage = fields.damageMask[i];
    const tint = 1 + settings.colorVariation * (2 * fields.brickVariation[i] - 1 + 0.2 * (2 * fields.surfaceNoise[i] - 1));
    for (let channel = 0; channel < 3; channel++) {
      const face = ((1 - damage) * brick[channel] + damage * exposed[channel]) * tint;
      const linear = mortar[channel] * (1 - coverage) + face * coverage;
      pixels[i * 4 + channel] = Math.round(toSrgb(clamp01(linear)) * 255);
    }
    pixels[i * 4 + 3] = 255;
  }
  return pixels;
}

function brickRoughness(geometry, size, mapSettings) {
  const { fields, settings, seeds } = geometry;
  const pixels = new Uint8ClampedArray(size * size * 4);
  const roughVariations = new Float32Array(settings.columns * settings.rows);
  for (let row = 0; row < settings.rows; row++) for (let column = 0; column < settings.columns; column++) {
    roughVariations[row * settings.columns + column] = cellRandom(column, row, seeds.roughness);
  }
  for (let i = 0; i < size * size; i++) {
    const coverage = fields.brickMask[i];
    const variation = 0.6 * (2 * roughVariations[fields.brickId[i] - 1] - 1) + 0.4 * (2 * fields.surfaceNoise[i] - 1);
    const face = clamp01(mapSettings.roughness + mapSettings.roughnessVariation * variation + mapSettings.damageRoughness * fields.damageMask[i]);
    const value = Math.round((mapSettings.mortarRoughness * (1 - coverage) + face * coverage) * 255);
    const offset = i * 4;
    pixels[offset] = pixels[offset + 1] = pixels[offset + 2] = value;
    pixels[offset + 3] = 255;
  }
  return pixels;
}

/** Omitting selection preserves all seven public fields as well as the five maps. */
export function generateBrickMaterial(input = {}, size = 256, mapInput = {}, selection) {
  const mapSettings = validateBrickMapSettings(mapInput);
  const requested = selection ?? BRICK_MAPS;
  let keys;
  if (selection) {
    keys = [];
    if (needsHeight(requested, mapSettings)) keys.push('height');
    if (requested.includes('baseColor') || requested.includes('roughness')) keys.push('brickMask', 'damageMask', 'surfaceNoise');
    if (requested.includes('baseColor')) keys.push('brickVariation');
    if (requested.includes('roughness')) keys.push('brickId');
  }
  const geometry = generateBrickFields(input, size, keys);
  const maps = renderMaterialMaps(requested, size, mapSettings, true, geometry.fields.height,
    () => brickBaseColor(geometry.fields, size, mapSettings), () => brickRoughness(geometry, size, mapSettings));
  const mapInfo = Object.freeze({
    baseColor: Object.freeze({ colorSpace: 'srgb', meaning: 'unlit base color; no AO baked in' }),
    height: Object.freeze({ colorSpace: 'linear', meaning: 'normalized height, not meters' }),
    normal: Object.freeze({ colorSpace: 'linear', meaning: 'tangent-space normal', positiveX: 'image-right', positiveY: `image-${mapSettings.normalY}`, positiveZ: 'out-of-surface', referenceSize: 256 }),
    roughness: Object.freeze({ colorSpace: 'linear', meaning: '0=smooth, 1=rough; not height or smoothness' }),
    ao: Object.freeze({ colorSpace: 'linear', meaning: 'height-based occlusion estimate; 1=unoccluded', referenceSize: 256 }),
  });
  return {
    ...geometry,
    generatorVersion: BRICK_MATERIAL_VERSION,
    geometryVersion: geometry.generatorVersion,
    mapSettings, maps, mapInfo,
    metallic: 0,
  };
}
