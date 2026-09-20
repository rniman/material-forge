const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (t, a, b) => a + t * (b - a);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const TWO_PI = Math.PI * 2;

function mulberry32(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const _permCache = new Map();
function getPermTable(seed) {
  if (_permCache.has(seed)) return _permCache.get(seed);
  if (_permCache.size > 32) {
    const first = _permCache.keys().next().value;
    _permCache.delete(first);
  }
  const rng = mulberry32(seed);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  _permCache.set(seed, perm);
  return perm;
}

const GRAD2 = [[1,1],[-1,1],[1,-1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];
const grad2D = (hash, x, y) => { const g = GRAD2[hash & 7]; return g[0] * x + g[1] * y; };

const GRAD4 = [
  [0,1,1,1],[0,1,1,-1],[0,1,-1,1],[0,1,-1,-1],
  [0,-1,1,1],[0,-1,1,-1],[0,-1,-1,1],[0,-1,-1,-1],
  [1,0,1,1],[1,0,1,-1],[1,0,-1,1],[1,0,-1,-1],
  [-1,0,1,1],[-1,0,1,-1],[-1,0,-1,1],[-1,0,-1,-1],
  [1,1,0,1],[1,1,0,-1],[1,-1,0,1],[1,-1,0,-1],
  [-1,1,0,1],[-1,1,0,-1],[-1,-1,0,1],[-1,-1,0,-1],
  [1,1,1,0],[1,1,-1,0],[1,-1,1,0],[1,-1,-1,0],
  [-1,1,1,0],[-1,1,-1,0],[-1,-1,1,0],[-1,-1,-1,0],
];
const grad4D = (hash, x, y, z, w) => { const g = GRAD4[hash & 31]; return g[0]*x+g[1]*y+g[2]*z+g[3]*w; };

function torusCoords(u, v, scale) {
  const r = scale / TWO_PI;
  return [Math.cos(u*TWO_PI)*r, Math.sin(u*TWO_PI)*r, Math.cos(v*TWO_PI)*r, Math.sin(v*TWO_PI)*r];
}


export { fade, lerp, clamp01, TWO_PI, mulberry32, _permCache, getPermTable, GRAD2, grad2D, GRAD4, grad4D, torusCoords };
