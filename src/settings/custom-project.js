import { CUSTOM_WORKSPACE_DEFAULTS, CUSTOM_MATERIAL_VERSION, customGeometryVersion, validateCustomWorkspace, requireCustomObject } from './custom-material.js';
import { BRICK_OUTPUT_DEFAULTS, validateBrickOutput, BRICK_PROJECT_FORMAT, BRICK_PROJECT_VERSION, BRICK_PROJECT_MAX_BYTES, validateMaterialFormat } from './brick-project.js';
import { modeForVersion } from './schema.js';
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
  const clean = validateCustomProjectSettings(settings);
  return Object.freeze({ format: BRICK_PROJECT_FORMAT, formatVersion: BRICK_PROJECT_VERSION, kind: 'project', material: 'custom',
    generatorVersion: CUSTOM_MATERIAL_VERSION, geometryVersion: customGeometryVersion(clean.geometry), settings: clean });
}
export function validateCustomProject(document) {
  requireCustomObject(document, 'document');
  if (Object.keys(document).some(key => !['format', 'formatVersion', 'kind', 'material', 'generatorVersion', 'geometryVersion', 'settings'].includes(key))) throw new TypeError('알 수 없는 커스텀 재질 문서 필드입니다.');
  if (document.format !== BRICK_PROJECT_FORMAT || document.kind !== 'project' || document.material !== 'custom') throw new TypeError(`Custom (기존 Procedural) 재질 프로젝트가 아닙니다. ${materialProjectHint(document.material)}`);
  validateMaterialFormat(document);
  const generatorMode = modeForVersion(document.geometryVersion);
  if (document.generatorVersion !== CUSTOM_MATERIAL_VERSION || !generatorMode || generatorMode === 'legacy') throw new TypeError('지원하지 않는 커스텀 파일/생성기 버전입니다.');
  requireCustomObject(document.settings, 'settings');
  const geometry = Object.hasOwn(document.settings, 'geometry') ? document.settings.geometry : {};
  requireCustomObject(geometry, 'geometry');
  if (Object.hasOwn(geometry, 'generatorMode') && geometry.generatorMode !== generatorMode) throw new TypeError('형태 생성기 버전과 모드가 일치하지 않습니다.');
  return createCustomProject({ ...document.settings, geometry: { ...geometry, generatorMode } });
}
export function parseCustomProject(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > BRICK_PROJECT_MAX_BYTES) throw new RangeError('재질 파일은 UTF-8 기준 1MiB 이하여야 합니다.');
  let document;
  try { document = JSON.parse(text); } catch { throw new TypeError('올바른 커스텀 재질 JSON이 아닙니다.'); }
  return validateCustomProject(document);
}
