import { CUSTOM_MATERIAL_VERSION, CUSTOM_GEOMETRY_VERSION, validateCustomWorkspace } from '../../settings/custom-material.js';
import { DEFAULTS } from '../../settings/defaults.js';
import { toRenderParams } from '../../settings/render-params.js';
import { generateBaseHeights } from '../render.js';
import { generateHeightMap } from '../generate.js';
import { needsHeight, renderMaterialMaps } from './selected-maps.js';
import { BRICK_MAPS } from '../../settings/brick-workspace.js';
import { deriveSeed } from './seed.js';
import { clamp01 } from '../math.js';

const decode = value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
const encode = value => value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
const color = hex => [1, 3, 5].map(index => decode(parseInt(hex.slice(index, index + 2), 16) / 255));
const freezeInfo = info => Object.freeze(Object.fromEntries(Object.entries(info).map(([map, details]) => [map, Object.freeze(details)])));

function customBaseColor(height, settings) {
  const pixels = new Uint8ClampedArray(height.length * 4);
  const low = color(settings.lowColor), high = color(settings.highColor);
  for (let i = 0; i < height.length; i++) {
    const mask = height[i], offset = i * 4;
    for (let c = 0; c < 3; c++) pixels[offset + c] = Math.round(encode(low[c] * (1 - mask) + high[c] * mask) * 255);
    pixels[offset + 3] = 255;
  }
  return pixels;
}

function customRoughness(height, params, size, settings) {
  const roughSeed = deriveSeed(params.seed >>> 0, 'custom-roughness') | 0;
  const micro = settings.roughnessVariation === 0 ? null : generateHeightMap({ ...params, noiseType: 'perlin', scale: settings.roughnessScale,
    seed: roughSeed, useFbm: true, octaves: 3, lacunarity: 2, persistence: 0.5 }, size);
  const pixels = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const influence = height ? settings.roughnessHeightInfluence * (height[i] - 0.5) : 0;
    const value = Math.round(clamp01(settings.roughness + settings.roughnessVariation * (micro ? 2 * micro[i] - 1 : 0) + influence) * 255);
    const offset = i * 4;
    pixels[offset] = pixels[offset + 1] = pixels[offset + 2] = value;
    pixels[offset + 3] = 255;
  }
  return pixels;
}

export function generateCustomMaterial(input = {}, size = 256, mapInput = {}, requested = BRICK_MAPS) {
  if (!Number.isInteger(size) || size < 1 || size > 2048) throw new RangeError('커스텀 해상도는 1~2048 정수여야 합니다.');
  const { geometry, mapSettings: settings } = validateCustomWorkspace({ geometry: input, mapSettings: mapInput });
  const params = toRenderParams({ ...DEFAULTS, ...geometry, generatorMode: 'stable' });
  let height;
  if (needsHeight(requested, settings) || requested.includes('baseColor') || (requested.includes('roughness') && settings.roughnessHeightInfluence !== 0)) {
    height = generateBaseHeights(params, size);
    if (geometry.invert) height = height.map(value => 1 - value);
  }
  const maps = renderMaterialMaps(requested, size, settings, geometry.seamless, height,
    () => customBaseColor(height, settings), () => customRoughness(height, params, size, settings));
  return { material: 'custom', size, generatorVersion: CUSTOM_MATERIAL_VERSION, geometryVersion: CUSTOM_GEOMETRY_VERSION, metallic: 0, maps,
    mapInfo: freezeInfo({
      baseColor: { colorSpace: 'srgb', meaning: 'artist-authored two-color height mask, no lighting/AO baked in' },
      height: { colorSpace: 'linear', meaning: 'normalized procedural height, not meters' },
      normal: { colorSpace: 'linear', meaning: 'tangent-space normal', positiveX: 'image-right', positiveY: `image-${settings.normalY}`, positiveZ: 'out-of-surface', referenceSize: 256 },
      roughness: { colorSpace: 'linear', meaning: 'authored roughness + independent seeded microvariation + explicit height influence' },
      ao: { colorSpace: 'linear', meaning: 'height-based occlusion estimate; 1=unoccluded', referenceSize: 256 },
    }),
  };
}
