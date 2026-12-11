// Map settings are independent of the mf-brick-v1 geometry contract.
export const BRICK_MATERIAL_VERSION = 'mf-brick-maps-v1';

export const BRICK_MAP_DEFAULTS = Object.freeze({
  brickColor: '#a8543b',
  mortarColor: '#aaa394',
  damageColor: '#c37f57',
  colorVariation: 0.18,
  roughness: 0.72,
  mortarRoughness: 0.9,
  roughnessVariation: 0.12,
  damageRoughness: 0.08,
  normalStrength: 4,
  normalY: 'up',
  aoRadius: 4,
  aoIntensity: 1.5,
});

const ranges = {
  colorVariation: [0, 0.5],
  roughness: [0, 1],
  mortarRoughness: [0, 1],
  roughnessVariation: [0, 1],
  damageRoughness: [0, 1],
  normalStrength: [0, 20],
  aoRadius: [1, 12, true],
  aoIntensity: [0, 30],
};

export function validateBrickMapSettings(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new TypeError('벽돌 맵 설정은 객체여야 합니다.');
  const prototype = Object.getPrototypeOf(input);
  if (prototype !== null && prototype !== Object.prototype) throw new TypeError('벽돌 맵 설정은 일반 객체여야 합니다.');
  for (const key of Object.keys(input)) {
    if (!Object.hasOwn(BRICK_MAP_DEFAULTS, key)) throw new TypeError(`알 수 없는 벽돌 맵 설정: ${key}`);
  }
  const settings = { ...BRICK_MAP_DEFAULTS, ...input };
  for (const key of ['brickColor', 'mortarColor', 'damageColor']) {
    if (typeof settings[key] !== 'string' || !/^#[0-9a-f]{6}$/i.test(settings[key])) throw new TypeError(`${key}: #RRGGBB 색상이 필요합니다.`);
    settings[key] = settings[key].toLowerCase();
  }
  for (const [key, [min, max, integer]] of Object.entries(ranges)) {
    const value = settings[key];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
      throw new RangeError(`벽돌 ${key}: ${min}~${max}${integer ? ' 정수' : ''} 범위가 필요합니다.`);
    }
  }
  if (!['up', 'down'].includes(settings.normalY)) throw new TypeError('normalY는 up 또는 down이어야 합니다.');
  return Object.freeze(settings);
}
