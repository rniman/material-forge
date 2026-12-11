// Material settings are separate from the existing texture/project v1 contract.
export const BRICK_GENERATOR_VERSION = 'mf-brick-v1';

export const BRICK_DEFAULTS = Object.freeze({
  seed: 42,
  columns: 4,
  rows: 8,
  mortarWidth: 0.08,
  mortarDepth: 0.65,
  bevelWidth: 0.06,
  heightVariation: 0.3,
  surfaceRelief: 0.35,
  damage: 0.25,
});

const ranges = {
  seed: [0, 0xffffffff, true],
  columns: [1, 32, true],
  rows: [2, 64, true],
  mortarWidth: [0, 0.3],
  mortarDepth: [0, 1],
  bevelWidth: [0, 0.2],
  heightVariation: [0, 1],
  surfaceRelief: [0, 1],
  damage: [0, 1],
};

export function validateBrickSettings(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('벽돌 설정은 객체여야 합니다.');
  }
  const prototype = Object.getPrototypeOf(input);
  if (prototype !== null && prototype !== Object.prototype) throw new TypeError('벽돌 설정은 일반 객체여야 합니다.');
  for (const key of Object.keys(input)) {
    if (!Object.hasOwn(BRICK_DEFAULTS, key)) throw new TypeError(`알 수 없는 벽돌 설정: ${key}`);
  }
  const settings = { ...BRICK_DEFAULTS, ...input };
  for (const [key, [min, max, integer]] of Object.entries(ranges)) {
    const value = settings[key];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
      throw new RangeError(`벽돌 ${key}: ${min}~${max}${integer ? ' 정수' : ''} 범위가 필요합니다.`);
    }
  }
  // Half-brick running bond must close with the same row phase in the next tile.
  if (settings.rows % 2 !== 0) throw new RangeError('반 칸 엇갈림 반복에는 짝수 rows가 필요합니다.');
  return Object.freeze(settings);
}
