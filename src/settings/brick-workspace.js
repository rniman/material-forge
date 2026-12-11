import { BRICK_DEFAULTS, validateBrickSettings } from './brick.js';
import { BRICK_MAP_DEFAULTS, validateBrickMapSettings } from './brick-maps.js';

export const BRICK_WORKSPACE_DEFAULTS = Object.freeze({ geometry: BRICK_DEFAULTS, mapSettings: BRICK_MAP_DEFAULTS });
export const BRICK_MAPS = Object.freeze(['baseColor', 'height', 'normal', 'roughness', 'ao']);

export function validateBrickWorkspace(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('벽돌 작업 설정은 객체여야 합니다.');
  const prototype = Object.getPrototypeOf(input);
  if (prototype !== null && prototype !== Object.prototype) throw new TypeError('벽돌 작업 설정은 일반 객체여야 합니다.');
  for (const key of Object.keys(input)) if (!['geometry', 'mapSettings'].includes(key)) throw new TypeError(`알 수 없는 작업 설정: ${key}`);
  if (Object.hasOwn(input, 'geometry') && input.geometry === undefined) throw new TypeError('벽돌 형상 설정이 필요합니다.');
  if (Object.hasOwn(input, 'mapSettings') && input.mapSettings === undefined) throw new TypeError('벽돌 맵 설정이 필요합니다.');
  return Object.freeze({ geometry: validateBrickSettings(input.geometry), mapSettings: validateBrickMapSettings(input.mapSettings) });
}

export function equalBrickWorkspace(a, b) {
  return ['geometry', 'mapSettings'].every(group => Object.keys(a[group]).every(key => a[group][key] === b[group][key]));
}
