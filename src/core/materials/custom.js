import { CUSTOM_MATERIAL_VERSION, CUSTOM_GEOMETRY_VERSION, validateCustomWorkspace } from '../../settings/custom-material.js';
import { DEFAULTS } from '../../settings/defaults.js';
import { toRenderParams } from '../../settings/render-params.js';
import { generateBaseHeights, grayscaleToPixels } from '../render.js';
import { generateHeightMap } from '../generate.js';
import { computeNormalMap, computeAO } from '../maps.js';
import { deriveSeed } from './seed.js';
import { clamp01 } from '../math.js';

const decode = value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
const encode = value => value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
const color = hex => [1, 3, 5].map(index => decode(parseInt(hex.slice(index, index + 2), 16) / 255));
const freezeInfo = info => Object.freeze(Object.fromEntries(Object.entries(info).map(([map, details]) => [map, Object.freeze(details)])));

export function generateCustomMaterial(input = {}, size = 256, mapInput = {}) {
  if (!Number.isInteger(size) || size < 1 || size > 2048) throw new RangeError('커스텀 해상도는 1~2048 정수여야 합니다.');
  const { geometry, mapSettings: settings } = validateCustomWorkspace({ geometry: input, mapSettings: mapInput });
  const params = toRenderParams({ ...DEFAULTS, ...geometry, generatorMode: 'stable' });
  let height = generateBaseHeights(params, size);
  if (geometry.invert) height = height.map(value => 1 - value);
  const roughSeed = deriveSeed(geometry.seed >>> 0, 'custom-roughness') | 0;
  const micro = settings.roughnessVariation === 0 ? null : generateHeightMap({ ...params, noiseType: 'perlin', scale: settings.roughnessScale,
    seed: roughSeed, useFbm: true, octaves: 3, lacunarity: 2, persistence: 0.5 }, size);
  const baseColor = new Uint8ClampedArray(size * size * 4), roughness = new Uint8ClampedArray(size * size * 4);
  const low = color(settings.lowColor), high = color(settings.highColor);
  for (let index = 0; index < height.length; index++) {
    const mask = height[index], offset = index * 4;
    for (let channel = 0; channel < 3; channel++) baseColor[offset + channel] = Math.round(encode(low[channel] * (1 - mask) + high[channel] * mask) * 255);
    baseColor[offset + 3] = 255;
    const value = Math.round(clamp01(settings.roughness + settings.roughnessVariation * (micro ? 2 * micro[index] - 1 : 0) + settings.roughnessHeightInfluence * (mask - 0.5)) * 255);
    roughness[offset] = roughness[offset + 1] = roughness[offset + 2] = value; roughness[offset + 3] = 255;
  }
  const step = size / 256;
  const normal = computeNormalMap(height, size, settings.normalStrength, geometry.seamless, step, settings.normalY === 'up' ? -1 : 1);
  const ao = settings.aoIntensity === 0 ? new Float32Array(size * size).fill(1) : computeAO(height, size, settings.aoRadius, settings.aoIntensity, geometry.seamless, step);
  return { material: 'custom', size, generatorVersion: CUSTOM_MATERIAL_VERSION, geometryVersion: CUSTOM_GEOMETRY_VERSION, metallic: 0,
    maps: { baseColor, height: grayscaleToPixels(height, size, false), normal, roughness, ao: grayscaleToPixels(ao, size, false) },
    mapInfo: freezeInfo({
      baseColor: { colorSpace: 'srgb', meaning: 'artist-authored two-color height mask, no lighting/AO baked in' },
      height: { colorSpace: 'linear', meaning: 'normalized procedural height, not meters' },
      normal: { colorSpace: 'linear', meaning: 'tangent-space normal', positiveX: 'image-right', positiveY: `image-${settings.normalY}`, positiveZ: 'out-of-surface', referenceSize: 256 },
      roughness: { colorSpace: 'linear', meaning: 'authored roughness + independent seeded microvariation + explicit height influence' },
      ao: { colorSpace: 'linear', meaning: 'height-based occlusion estimate; 1=unoccluded', referenceSize: 256 },
    }),
  };
}
