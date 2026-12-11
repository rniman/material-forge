import { requireCustomObject } from './custom-material.js';
import { BRICK_PROJECT_FORMAT, BRICK_PROJECT_VERSION, BRICK_PROJECT_MAX_BYTES, BRICK_OUTPUT_DEFAULTS, validateBrickOutput, validateMaterialFormat } from './brick-project.js';
import { stableKey } from '../core/cache.js';
import { materialProjectHint } from './material-types.js';

const control = (key, label, value, min, max, step = 0.01) => Object.freeze({ key, label, value, min, max, step, integer: step === 1 });
const commonMaps = { colorVariation: 0.12, roughness: 0.7, roughnessVariation: 0.12, normalStrength: 4, normalY: 'up', aoRadius: 4, aoIntensity: 1.5 };
const definitions = {
  stone: {
    label: 'Stone (돌)', title: '돌', description: '불규칙한 돌 조각과 틈을 만듭니다. Stone Count를 높이면 조각이 촘촘해지고, Irregularity는 돌 경계의 불규칙함을 키웁니다.',
    controls: [control('count', 'Stone Count (가로·세로 돌 수)', 6, 2, 24, 1), control('irregularity', 'Irregularity (형태 불규칙성)', 0.85, 0, 1), control('jointWidth', 'Joint Width (돌 틈 폭)', 0.045, 0, 0.2), control('jointDepth', 'Joint Depth (돌 틈 깊이)', 0.7, 0, 1), control('bevelWidth', 'Bevel Width (모서리 경사 폭)', 0.12, 0.005, 0.3, 0.005), control('heightVariation', 'Height Variation (돌 높이 편차)', 0.35, 0, 1), control('surfaceRelief', 'Surface Relief (표면 요철)', 0.4, 0, 1), control('damage', 'Chipping (가장자리 깨짐)', 0.25, 0, 1)],
    maps: { ...commonMaps, surfaceColor: '#89877d', jointColor: '#464840', damageColor: '#a49d88', jointRoughness: 0.95, damageRoughness: 0.9 },
  },
  concrete: {
    label: 'Concrete (콘크리트)', title: '콘크리트', description: '시멘트 바탕에 골재와 기포를 배치합니다. Aggregate Scale·Pore Scale이 높을수록 각각의 분포가 촘촘해지고, 기포 크기·깊이는 따로 조절합니다.',
    controls: [control('aggregateScale', 'Aggregate Scale (골재 분포 밀도)', 18, 4, 48, 1), control('aggregateSize', 'Aggregate Size (골재 크기)', 0.55, 0, 1), control('aggregateAmount', 'Aggregate Amount (골재 비율)', 0.6, 0, 1), control('poreScale', 'Pore Scale (기포 분포 밀도)', 16, 4, 48, 1), control('poreSize', 'Pore Size (기포 크기)', 0.35, 0, 1), control('poreDepth', 'Pore Depth (기포 깊이)', 0.5, 0, 1), control('surfaceRelief', 'Surface Relief (바탕 요철)', 0.2, 0, 1)],
    maps: { ...commonMaps, surfaceColor: '#989891', aggregateColor: '#666b66', roughness: 0.85, aggregateRoughness: 0.7 },
  },
  tile: {
    label: 'Tile (타일)', title: '타일', description: '규칙적인 타일 면·줄눈·모서리 경사를 만듭니다. 열·행 수는 각각 조절하고, 낮은 Roughness로 매끈한 타일 면을 표현합니다.',
    controls: [control('columns', 'Tile Columns (가로 타일 수)', 4, 1, 32, 1), control('rows', 'Tile Rows (세로 타일 수)', 4, 1, 32, 1), control('jointWidth', 'Grout Width (줄눈 폭)', 0.055, 0, 0.25, 0.005), control('jointDepth', 'Grout Depth (줄눈 깊이)', 0.6, 0, 1), control('bevelWidth', 'Bevel Width (모서리 경사 폭)', 0.035, 0.005, 0.2, 0.005), control('heightVariation', 'Height Variation (타일 높이 편차)', 0.08, 0, 1), control('surfaceRelief', 'Surface Relief (타일 면 요철)', 0.08, 0, 1)],
    maps: { ...commonMaps, surfaceColor: '#dbd6c7', jointColor: '#66665f', roughness: 0.22, roughnessVariation: 0.04, colorVariation: 0.06, jointRoughness: 0.95 },
  },
};
export const SURFACE_TYPES = Object.freeze(Object.keys(definitions));
export const isSurfaceMaterial = material => SURFACE_TYPES.includes(material);
export const equalSurfaceSettings = (a, b) => stableKey(a) === stableKey(b);

for (const [material, definition] of Object.entries(definitions)) {
  definition.version = `mf-${material}-maps-v1`;
  definition.geometryVersion = `mf-${material}-v1`;
  definition.controls = Object.freeze(definition.controls);
  definition.geometry = Object.freeze({ seed: 42, ...Object.fromEntries(definition.controls.map(c => [c.key, c.value])) });
  definition.maps = Object.freeze(definition.maps);
  definition.defaults = Object.freeze({ geometry: definition.geometry, mapSettings: definition.maps, output: BRICK_OUTPUT_DEFAULTS });
  Object.freeze(definition);
}
export const SURFACE_DEFINITIONS = Object.freeze(definitions);
export function surfaceDefinition(material) {
  if (!isSurfaceMaterial(material)) throw new TypeError('지원하지 않는 전용 재질입니다.');
  return definitions[material];
}
function range(value, key, min, max, integer = false) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) throw new RangeError(`${key}: ${min}~${max}${integer ? ' 정수' : ''} 범위가 필요합니다.`);
}
function group(input, defaults, name) {
  requireCustomObject(input, name);
  if (Object.keys(input).some(key => !Object.hasOwn(defaults, key))) throw new TypeError(`${name}: 알 수 없는 전용 재질 설정입니다.`);
  return { ...defaults, ...input };
}
export function validateSurfaceWorkspace(material, input = {}) {
  const definition = surfaceDefinition(material);
  requireCustomObject(input, 'settings');
  if (Object.keys(input).some(key => !['geometry', 'mapSettings'].includes(key))) throw new TypeError('알 수 없는 전용 재질 설정 그룹입니다.');
  for (const key of Object.keys(input)) if (input[key] === undefined) throw new TypeError(`${key}: 설정이 필요합니다.`);
  const geometry = group(Object.hasOwn(input, 'geometry') ? input.geometry : {}, definition.geometry, 'geometry');
  range(geometry.seed, 'seed', 0, 4294967295, true);
  for (const c of definition.controls) range(geometry[c.key], c.key, c.min, c.max, c.integer);
  const maps = group(Object.hasOwn(input, 'mapSettings') ? input.mapSettings : {}, definition.maps, 'mapSettings');
  for (const key of Object.keys(maps)) {
    if (key.endsWith('Color')) {
      if (typeof maps[key] !== 'string' || !/^#[0-9a-f]{6}$/i.test(maps[key])) throw new TypeError(`${key}: #RRGGBB 색상이 필요합니다.`);
      maps[key] = maps[key].toLowerCase();
    } else if (key === 'normalY') {
      if (!['up', 'down'].includes(maps[key])) throw new TypeError('normalY는 up 또는 down이어야 합니다.');
    } else {
      const limits = { normalStrength: [0, 20], aoRadius: [1, 12, true], aoIntensity: [0, 30], colorVariation: [0, 0.5] };
      range(maps[key], key, ...(limits[key] || [0, 1]));
    }
  }
  return Object.freeze({ geometry: Object.freeze(geometry), mapSettings: Object.freeze(maps) });
}
export function validateSurfaceProjectSettings(material, input = {}) {
  requireCustomObject(input, 'settings');
  const { output, ...workspace } = input;
  if (Object.hasOwn(input, 'output') && output === undefined) throw new TypeError('출력 설정이 필요합니다.');
  return Object.freeze({ ...validateSurfaceWorkspace(material, workspace), output: validateBrickOutput(output) });
}
export function createSurfaceProject(material, settings = {}) {
  const definition = surfaceDefinition(material);
  return Object.freeze({ format: BRICK_PROJECT_FORMAT, formatVersion: BRICK_PROJECT_VERSION, kind: 'project', material, generatorVersion: definition.version,
    geometryVersion: definition.geometryVersion, settings: validateSurfaceProjectSettings(material, settings) });
}
export function validateSurfaceProject(material, document) {
  const definition = surfaceDefinition(material);
  requireCustomObject(document, 'document');
  if (Object.keys(document).some(key => !['format', 'formatVersion', 'kind', 'material', 'generatorVersion', 'geometryVersion', 'settings'].includes(key))) throw new TypeError('알 수 없는 재질 문서 필드입니다.');
  if (document.format !== BRICK_PROJECT_FORMAT || document.material !== material || document.kind !== 'project') throw new TypeError(`${definition.label} 프로젝트가 아닙니다. ${materialProjectHint(document.material)}`);
  validateMaterialFormat(document);
  if (document.generatorVersion !== definition.version || document.geometryVersion !== definition.geometryVersion) throw new TypeError('지원하지 않는 재질 파일/생성기 버전입니다.');
  requireCustomObject(document.settings, 'settings');
  return createSurfaceProject(material, document.settings);
}
export function parseSurfaceProject(material, text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > BRICK_PROJECT_MAX_BYTES) throw new RangeError('재질 파일은 UTF-8 기준 1MiB 이하여야 합니다.');
  let document;
  try { document = JSON.parse(text); } catch { throw new TypeError('올바른 재질 JSON이 아닙니다.'); }
  return validateSurfaceProject(material, document);
}
