import { clamp01 } from '../math.js';
import { computeNormalMap, computeAO } from '../maps.js';
import { grayscaleToPixels } from '../render.js';
import { generateBrickFields } from './brick.js';
import { cellRandom } from './seed.js';
import { BRICK_MATERIAL_VERSION, validateBrickMapSettings } from '../../settings/brick-maps.js';

// Colors are authored/encoded as sRGB; interpolation and tinting happen in linear RGB.
const toLinear = value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
const toSrgb = value => value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
const color = hex => [1, 3, 5].map(start => toLinear(parseInt(hex.slice(start, start + 2), 16) / 255));

/** Generate five opaque RGBA8 maps from one shared geometry evaluation. */
export function generateBrickMaterial(input = {}, size = 256, mapInput = {}) {
  const mapSettings = validateBrickMapSettings(mapInput);
  const geometry = generateBrickFields(input, size);
  const { fields, settings, seeds } = geometry;
  const brickColor = color(mapSettings.brickColor), mortarColor = color(mapSettings.mortarColor), damageColor = color(mapSettings.damageColor);
  const baseColor = new Uint8ClampedArray(size * size * 4);
  const roughness = new Uint8ClampedArray(size * size * 4);
  const roughVariations = new Float32Array(settings.columns * settings.rows);
  for (let row = 0; row < settings.rows; row++) for (let column = 0; column < settings.columns; column++) {
    roughVariations[row * settings.columns + column] = cellRandom(column, row, seeds.roughness);
  }
  for (let index = 0; index < size * size; index++) {
    const coverage = fields.brickMask[index], damage = fields.damageMask[index], surface = fields.surfaceNoise[index];
    const tint = 1 + mapSettings.colorVariation * (2 * fields.brickVariation[index] - 1 + 0.2 * (2 * surface - 1));
    const offset = index * 4;
    for (let channel = 0; channel < 3; channel++) {
      // Fresh clay exposed by damage is a material color, not pre-baked shadow/AO.
      const face = ((1 - damage) * brickColor[channel] + damage * damageColor[channel]) * tint;
      const linear = mortarColor[channel] * (1 - coverage) + face * coverage;
      baseColor[offset + channel] = Math.round(toSrgb(clamp01(linear)) * 255);
    }
    baseColor[offset + 3] = 255;
    const variation = 0.6 * (2 * roughVariations[fields.brickId[index] - 1] - 1) + 0.4 * (2 * surface - 1);
    const faceRoughness = clamp01(mapSettings.roughness + mapSettings.roughnessVariation * variation + mapSettings.damageRoughness * damage);
    const value = Math.round((mapSettings.mortarRoughness * (1 - coverage) + faceRoughness * coverage) * 255);
    roughness[offset] = roughness[offset + 1] = roughness[offset + 2] = value;
    roughness[offset + 3] = 255;
  }

  // UV offsets are referenced to 256px, matching stable v4's derived-map strength.
  const step = size / 256;
  const normal = computeNormalMap(fields.height, size, mapSettings.normalStrength, true, step, mapSettings.normalY === 'up' ? -1 : 1);
  const aoValues = mapSettings.aoIntensity === 0 ? new Float32Array(size * size).fill(1)
    : computeAO(fields.height, size, mapSettings.aoRadius, mapSettings.aoIntensity, true, step);
  const maps = {
    baseColor,
    height: grayscaleToPixels(fields.height, size, false),
    normal,
    roughness,
    ao: grayscaleToPixels(aoValues, size, false),
  };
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
