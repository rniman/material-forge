import { DEFAULTS } from './defaults.js';
import { validateSettings, GENERATOR_VERSIONS } from './schema.js';
import { BRICK_MAP_DEFAULTS, validateBrickMapSettings } from './brick-maps.js';

export const CUSTOM_MATERIAL_VERSION = 'mf-custom-maps-v1';
export const CUSTOM_GEOMETRY_VERSION = GENERATOR_VERSIONS[DEFAULTS.generatorMode];
export const customGeometryVersion = geometry => GENERATOR_VERSIONS[geometry.generatorMode];
export const CUSTOM_HEIGHT_KEYS = Object.freeze([
  'generatorMode', 'noiseType', 'scale', 'seed', 'octaves', 'lacunarity', 'persistence', 'useFbm', 'seamless',
  'worleyOutput', 'distanceMetric', 'warpStrength', 'warpIterations', 'brightness', 'contrast', 'gamma',
  'useBlend', 'blendMode', 'blendOpacity', 'blend2Type', 'blend2Scale', 'blend2Seed',
  'patternMortar', 'patternRowOffset', 'patternAngle', 'patternLineWidth', 'patternSoftness', 'patternEdgeWidth', 'patternDotSize',
  'filterEnabled', 'filterBlurAmt', 'filterSharpenAmt', 'filterUseThreshold', 'filterThreshold', 'filterPosterizeSteps', 'invert',
]);
export const CUSTOM_GEOMETRY_DEFAULTS = Object.freeze(Object.fromEntries(CUSTOM_HEIGHT_KEYS.map(key => [key, key === 'seamless' ? true : DEFAULTS[key]])));
export const CUSTOM_MAP_DEFAULTS = Object.freeze({
  lowColor: '#303840', highColor: '#b6b3a3', roughness: 0.65, roughnessVariation: 0.15,
  roughnessScale: 8, roughnessHeightInfluence: 0,
  normalStrength: 4, normalY: 'up', aoRadius: 4, aoIntensity: 1.5,
});
export const CUSTOM_WORKSPACE_DEFAULTS = Object.freeze({ geometry: CUSTOM_GEOMETRY_DEFAULTS, mapSettings: CUSTOM_MAP_DEFAULTS });

export function requireCustomObject(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw new TypeError(`${label}: 일반 객체가 필요합니다.`);
}
export function validateCustomGeometry(input = {}) {
  requireCustomObject(input, 'geometry');
  if (Object.keys(input).some(key => !CUSTOM_HEIGHT_KEYS.includes(key))) throw new TypeError('알 수 없는 커스텀 형태 설정입니다.');
  const source = validateSettings({ ...CUSTOM_GEOMETRY_DEFAULTS, ...input });
  if (source.generatorMode === 'legacy') throw new TypeError('Custom은 v4 또는 v5 형태 생성기가 필요합니다.');
  return Object.freeze(Object.fromEntries(CUSTOM_HEIGHT_KEYS.map(key => [key, source[key]])));
}
export function validateCustomMaps(input = {}) {
  requireCustomObject(input, 'mapSettings');
  if (Object.keys(input).some(key => !Object.hasOwn(CUSTOM_MAP_DEFAULTS, key))) throw new TypeError('알 수 없는 커스텀 맵 설정입니다.');
  const settings = { ...CUSTOM_MAP_DEFAULTS, ...input };
  for (const key of ['lowColor', 'highColor']) {
    if (typeof settings[key] !== 'string' || !/^#[0-9a-f]{6}$/i.test(settings[key])) throw new TypeError(`${key}: #RRGGBB 색상이 필요합니다.`);
    settings[key] = settings[key].toLowerCase();
  }
  for (const [key, min, max] of [['roughnessScale', 0.5, 50], ['roughnessHeightInfluence', -1, 1]]) {
    if (typeof settings[key] !== 'number' || !Number.isFinite(settings[key]) || settings[key] < min || settings[key] > max) throw new RangeError(`${key}: ${min}~${max} 범위가 필요합니다.`);
  }
  const shared = ['roughness', 'roughnessVariation', 'normalStrength', 'normalY', 'aoRadius', 'aoIntensity'];
  const clean = validateBrickMapSettings({ ...BRICK_MAP_DEFAULTS, ...Object.fromEntries(shared.map(key => [key, settings[key]])) });
  return Object.freeze({ ...settings, ...Object.fromEntries(shared.map(key => [key, clean[key]])) });
}
export function validateCustomWorkspace(input = {}) {
  requireCustomObject(input, 'settings');
  if (Object.keys(input).some(key => !['geometry', 'mapSettings'].includes(key))) throw new TypeError('알 수 없는 커스텀 재질 설정입니다.');
  for (const key of Object.keys(input)) if (input[key] === undefined) throw new TypeError(`${key}: 설정이 필요합니다.`);
  return Object.freeze({ geometry: validateCustomGeometry(input.geometry), mapSettings: validateCustomMaps(input.mapSettings) });
}
