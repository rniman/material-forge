import { CUSTOM_WORKSPACE_DEFAULTS, CUSTOM_MATERIAL_VERSION, CUSTOM_GEOMETRY_VERSION, validateCustomWorkspace, requireCustomObject } from './custom-material.js';
import { BRICK_OUTPUT_DEFAULTS, validateBrickOutput, BRICK_PROJECT_FORMAT, BRICK_PROJECT_VERSION, BRICK_PROJECT_MAX_BYTES, validateMaterialFormat } from './brick-project.js';
import { stableKey } from '../core/cache.js';
import { materialProjectHint } from './material-types.js';

export const CUSTOM_PROJECT_DEFAULTS = Object.freeze({ ...CUSTOM_WORKSPACE_DEFAULTS, output: BRICK_OUTPUT_DEFAULTS });
export function validateCustomProjectSettings(input = {}) {
  requireCustomObject(input, 'settings');
  const { output, ...workspace } = input;
  if (Object.hasOwn(input, 'output') && output === undefined) throw new TypeError('출력 설정이 필요합니다.');
  return Object.freeze({ ...validateCustomWorkspace(workspace), output: validateBrickOutput(output) });
}
export const equalCustomProjectSettings = (a, b) => stableKey(a) === stableKey(b);
export function createCustomProject(settings = {}) {
  return Object.freeze({ format: BRICK_PROJECT_FORMAT, formatVersion: BRICK_PROJECT_VERSION, kind: 'project', material: 'custom',
    generatorVersion: CUSTOM_MATERIAL_VERSION, geometryVersion: CUSTOM_GEOMETRY_VERSION, settings: validateCustomProjectSettings(settings) });
}
export function validateCustomProject(document) {
  requireCustomObject(document, 'document');
  if (Object.keys(document).some(key => !['format', 'formatVersion', 'kind', 'material', 'generatorVersion', 'geometryVersion', 'settings'].includes(key))) throw new TypeError('알 수 없는 커스텀 재질 문서 필드입니다.');
  if (document.format !== BRICK_PROJECT_FORMAT || document.kind !== 'project' || document.material !== 'custom') throw new TypeError(`Custom (기존 Procedural) 재질 프로젝트가 아닙니다. ${materialProjectHint(document.material)}`);
  validateMaterialFormat(document);
  if (document.generatorVersion !== CUSTOM_MATERIAL_VERSION || document.geometryVersion !== CUSTOM_GEOMETRY_VERSION) throw new TypeError('지원하지 않는 커스텀 파일/생성기 버전입니다.');
  requireCustomObject(document.settings, 'settings');
  return createCustomProject(document.settings);
}
export function parseCustomProject(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > BRICK_PROJECT_MAX_BYTES) throw new RangeError('재질 파일은 UTF-8 기준 1MiB 이하여야 합니다.');
  let document;
  try { document = JSON.parse(text); } catch { throw new TypeError('올바른 커스텀 재질 JSON이 아닙니다.'); }
  return validateCustomProject(document);
}
