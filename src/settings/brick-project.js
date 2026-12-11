import { BRICK_GENERATOR_VERSION } from './brick.js';
import { BRICK_MATERIAL_VERSION } from './brick-maps.js';
import { BRICK_MAPS, BRICK_WORKSPACE_DEFAULTS, validateBrickWorkspace, equalBrickWorkspace } from './brick-workspace.js';
import { materialProjectHint } from './material-types.js';
import { MATERIAL_OUTPUT_MAPS, MATERIAL_PACK_DEFAULTS, validateMaterialPacking, equalMaterialPacking } from './material-packing.js';

export const BRICK_PROJECT_FORMAT = 'material-forge-material';
export const BRICK_PROJECT_VERSION = 2;
export const BRICK_PROJECT_MAX_BYTES = 1024 * 1024;
export const BRICK_OUTPUT_DEFAULTS = Object.freeze({ name: '', resolution: 1024, maps: BRICK_MAPS, packing: MATERIAL_PACK_DEFAULTS });
export const BRICK_PROJECT_DEFAULTS = Object.freeze({ ...BRICK_WORKSPACE_DEFAULTS, output: BRICK_OUTPUT_DEFAULTS });

function object(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    throw new TypeError(`${label}: 객체가 필요합니다.`);
  }
}

export function validateBrickOutput(input = {}) {
  object(input, 'output');
  if (Object.keys(input).some(key => !['name', 'resolution', 'maps', 'packing'].includes(key))) throw new TypeError('알 수 없는 재질 출력 설정입니다.');
  const output = { ...BRICK_OUTPUT_DEFAULTS, ...input };
  if (typeof output.name !== 'string' || output.name.length > 256) throw new TypeError('출력 이름은 256자 이하의 문자열이어야 합니다.');
  if (![256, 512, 1024, 2048].includes(output.resolution)) throw new RangeError('재질 출력 해상도는 256·512·1024·2048 중 하나여야 합니다.');
  if (!Array.isArray(output.maps) || output.maps.length > 6 || new Set(output.maps).size !== output.maps.length || Array.from(output.maps).some(map => !MATERIAL_OUTPUT_MAPS.includes(map))) {
    throw new TypeError('ZIP 맵 선택이 잘못되었습니다.');
  }
  if (Object.hasOwn(input, 'packing') && input.packing === undefined) throw new TypeError('패킹 설정이 필요합니다.');
  return Object.freeze({ ...output, maps: Object.freeze([...output.maps]), packing: validateMaterialPacking(output.packing) });
}

export function validateMaterialFormat(document) {
  if (![1, BRICK_PROJECT_VERSION].includes(document.formatVersion)) throw new TypeError('지원하지 않는 재질 파일 버전입니다.');
  const output = document.settings?.output;
  if (document.formatVersion === 1 && output && (Object.hasOwn(output, 'packing') || (Array.isArray(output.maps) && output.maps.includes('packed')))) throw new TypeError('패킹 설정/출력에는 재질 파일 v2가 필요합니다.');
}

export function validateBrickProjectSettings(input = {}) {
  object(input, 'settings');
  const { output, ...workspace } = input;
  if (Object.hasOwn(input, 'output') && output === undefined) throw new TypeError('재질 출력 설정이 필요합니다.');
  return Object.freeze({ ...validateBrickWorkspace(workspace), output: validateBrickOutput(output) });
}

export function equalBrickProjectSettings(a, b) {
  return equalBrickWorkspace(a, b) && a.output.name === b.output.name && a.output.resolution === b.output.resolution
    && a.output.maps.length === b.output.maps.length && a.output.maps.every((map, index) => map === b.output.maps[index]) && equalMaterialPacking(a.output.packing, b.output.packing);
}

export function createBrickProject(settings = {}) {
  return Object.freeze({
    format: BRICK_PROJECT_FORMAT, formatVersion: BRICK_PROJECT_VERSION, kind: 'project', material: 'brick',
    generatorVersion: BRICK_MATERIAL_VERSION, geometryVersion: BRICK_GENERATOR_VERSION,
    settings: validateBrickProjectSettings(settings),
  });
}

export function validateBrickProject(document) {
  object(document, 'document');
  const allowed = ['format', 'formatVersion', 'kind', 'material', 'generatorVersion', 'geometryVersion', 'settings'];
  if (Object.keys(document).some(key => !allowed.includes(key))) throw new TypeError('알 수 없는 재질 문서 필드입니다.');
  if (document.format !== BRICK_PROJECT_FORMAT) throw new TypeError('벽돌 재질 프로젝트가 아닙니다. 텍스처 JSON은 텍스처·마스크 도구에서 여세요.');
  validateMaterialFormat(document);
  if (document.kind !== 'project' || document.material !== 'brick') throw new TypeError(`전용 벽돌 프로젝트가 아닙니다. ${materialProjectHint(document.material)}`);
  if (document.generatorVersion !== BRICK_MATERIAL_VERSION || document.geometryVersion !== BRICK_GENERATOR_VERSION) throw new TypeError('지원하지 않는 재질 생성기 버전입니다.');
  object(document.settings, 'settings');
  return createBrickProject(document.settings);
}

export function parseBrickProject(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > BRICK_PROJECT_MAX_BYTES) throw new RangeError('재질 파일은 UTF-8 기준 1MiB 이하여야 합니다.');
  let document;
  try { document = JSON.parse(text); } catch { throw new TypeError('올바른 재질 JSON 파일이 아닙니다.'); }
  return validateBrickProject(document);
}
