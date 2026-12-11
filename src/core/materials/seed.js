// Integer-only hashes: no global random state or dependency on sample order.
function mix32(value) {
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  return (value ^ (value >>> 16)) >>> 0;
}

export function deriveSeed(seed, domain) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff || typeof domain !== 'string' || !domain.length) {
    throw new TypeError('Seed는 uint32 정수, 파생 영역은 비어 있지 않은 문자열이어야 합니다.');
  }
  let hash = (seed ^ 0x811c9dc5) >>> 0;
  for (let index = 0; index < domain.length; index++) {
    hash = Math.imul(hash ^ domain.charCodeAt(index), 0x01000193);
  }
  return mix32(hash);
}

export function cellRandom(x, y, seed) {
  return mix32(seed ^ Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77)) / 4294967296;
}
