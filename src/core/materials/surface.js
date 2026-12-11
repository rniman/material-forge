import { validateSurfaceWorkspace, surfaceDefinition } from '../../settings/surface-material.js';
import { deriveSeed, cellRandom } from './seed.js';
import { clamp01 } from '../math.js';
import { needsHeight, renderMaterialMaps } from './selected-maps.js';
import { BRICK_MAPS } from '../../settings/brick-workspace.js';

const mod = (x, n) => ((x % n) + n) % n;
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const decode = v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const encode = v => v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055;
const color = hex => [1, 3, 5].map(i => decode(parseInt(hex.slice(i, i + 2), 16) / 255));

// Periodic lattice data is prepared once. No pixel-resolution-dependent seeds.
function lattice(n, seed) {
  const data = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) data[y * n + x] = cellRandom(x, y, seed);
  return (u, v) => {
    const x = mod(u, 1) * n, y = mod(v, 1) * n, ix = Math.floor(x), iy = Math.floor(y);
    const tx = smooth(0, 1, x - ix), ty = smooth(0, 1, y - iy);
    const a = data[iy * n + ix], b = data[iy * n + (ix + 1) % n], c = data[((iy + 1) % n) * n + ix], d = data[((iy + 1) % n) * n + (ix + 1) % n];
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
  };
}
function cells(n, seed, jitter = 0.8) {
  const data = Array.from({ length: n * n }, (_, i) => {
    const x = i % n, y = Math.floor(i / n);
    return { x: 0.5 + (cellRandom(x, y, seed) - 0.5) * jitter, y: 0.5 + (cellRandom(x, y, seed ^ 0x13572468) - 0.5) * jitter,
      variation: cellRandom(x, y, seed ^ 0x24681357), amount: cellRandom(x, y, seed ^ 0x57481362) };
  });
  return (u, v) => {
    const x = mod(u, 1) * n, y = mod(v, 1) * n, ix = Math.floor(x), iy = Math.floor(y);
    let first = Infinity, second = Infinity, nearest;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const c = data[mod(iy + dy, n) * n + mod(ix + dx, n)], px = ix + dx + c.x - x, py = iy + dy + c.y - y, distance = px * px + py * py;
      if (distance < first) { second = first; first = distance; nearest = c; } else if (distance < second) second = distance;
    }
    return { distance: Math.sqrt(first), gap: (Math.sqrt(second) - Math.sqrt(first)) / 2, ...nearest };
  };
}

/** Continuous toroidal sampler, also used to verify seams away from pixel edges. */
const surfaceFields = ['height', 'coverage', 'detail', 'damage', 'variation', 'grain'];

export function createSurfaceSampler(material, input = {}, keys = surfaceFields) {
  const { geometry: g } = validateSurfaceWorkspace(material, { geometry: input });
  const domain = name => deriveSeed(g.seed, `${material}-${name}`);
  const heightNeeded = keys.includes('height'), variationNeeded = keys.includes('variation');
  const textureNeeded = material === 'stone' || (material === 'concrete' && (heightNeeded || variationNeeded));
  const broad = textureNeeded && lattice(4, domain('broad')), medium = textureNeeded && lattice(24, domain('medium'));
  const fine = (heightNeeded || keys.includes('grain')) && lattice(96, domain('fine'));
  const stone = material === 'stone' ? cells(g.count, domain('shape'), g.irregularity * 0.85) : null;
  const aggregate = material === 'concrete' ? cells(g.aggregateScale, domain('aggregate')) : null;
  const pore = material === 'concrete' && (heightNeeded || keys.includes('damage')) ? cells(g.poreScale, domain('pore')) : null;
  const tileSeed = domain('tile');
  return (u, v) => {
    const grain = fine ? fine(u, v) : 0, texture = textureNeeded ? 0.65 * medium(u, v) + 0.35 * broad(u, v) : 0;
    let height = 0, coverage = 1, detail = 0, damage = 0, variation = 0;
    if (material === 'stone') {
      const c = stone(u, v); variation = c.variation;
      const chippedEdge = c.gap - g.damage * 0.08 * Math.max(0, (texture - 0.35) * 1.5);
      coverage = smooth(g.jointWidth / 2, g.jointWidth / 2 + g.bevelWidth, chippedEdge);
      damage = g.damage * (1 - smooth(g.jointWidth / 2 + g.bevelWidth, g.jointWidth / 2 + g.bevelWidth + 0.12, c.gap)) * smooth(0.35, 0.7, texture);
      if (heightNeeded) {
        const face = 0.73 + g.heightVariation * 0.24 * (2 * variation - 1) + g.surfaceRelief * (0.18 * (2 * texture - 1) + 0.035 * (2 * grain - 1)) - damage * 0.12;
        height = (0.73 - g.jointDepth * 0.62) * (1 - coverage) + face * coverage;
      }
    } else if (material === 'concrete') {
      const a = aggregate(u, v);
      const radius = g.aggregateSize * (0.17 + a.variation * 0.2);
      detail = g.aggregateSize === 0 || a.amount >= g.aggregateAmount ? 0 : 1 - smooth(radius * 0.65, radius, a.distance);
      if (pore && g.poreSize !== 0) {
        const p = pore(u, v), poreRadius = g.poreSize * (0.08 + p.variation * 0.2);
        damage = 1 - smooth(poreRadius * 0.25, poreRadius, p.distance);
      }
      if (variationNeeded) variation = 0.5 + 0.25 * (2 * texture - 1) + 0.25 * detail * (2 * a.variation - 1);
      if (heightNeeded) height = 0.55 + g.surfaceRelief * (0.2 * (2 * texture - 1) + 0.04 * (2 * grain - 1)) + detail * 0.06 * (2 * a.variation - 1) - damage * g.poreDepth * 0.38;
    } else {
      const x = mod(u, 1) * g.columns, y = mod(v, 1) * g.rows, ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
      // Convert cell distances to the shorter cell dimension: uniform grout in UV.
      const count = Math.max(g.columns, g.rows);
      const edge = Math.min(fx / g.columns, (1 - fx) / g.columns, fy / g.rows, (1 - fy) / g.rows) * count;
      coverage = smooth(g.jointWidth / 2, g.jointWidth / 2 + g.bevelWidth, edge);
      if (heightNeeded || variationNeeded) variation = cellRandom(ix, iy, tileSeed);
      if (heightNeeded) {
        const face = 0.72 + g.heightVariation * 0.2 * (2 * variation - 1) + g.surfaceRelief * 0.08 * (2 * grain - 1);
        height = (0.72 - g.jointDepth * 0.6) * (1 - coverage) + face * coverage;
      }
    }
    return { height: clamp01(height), coverage, detail, damage, variation, grain };
  };
}

export function generateSurfaceFields(material, input = {}, size = 256, keys = surfaceFields) {
  if (!Number.isInteger(size) || size < 1 || size > 2048) throw new RangeError('재질 해상도는 1~2048 정수여야 합니다.');
  const fields = Object.fromEntries(keys.map(key => [key, new Float32Array(size * size)]));
  if (!keys.length) return fields;
  const sample = createSurfaceSampler(material, input, keys);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const value = sample(x / size, y / size), i = y * size + x;
    for (const key of keys) fields[key][i] = value[key];
  }
  return fields;
}

function surfaceBaseColor(material, f, size, settings) {
  const colors = Object.fromEntries(Object.entries(settings).filter(([key]) => key.endsWith('Color')).map(([key, value]) => [key, color(value)]));
  const baseColor = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const coverage = f.coverage?.[i] ?? 1, tint = 1 + settings.colorVariation * (2 * f.variation[i] - 1), offset = i * 4;
    for (let channel = 0; channel < 3; channel++) {
      let face = colors.surfaceColor[channel];
      if (material === 'stone') face = face * (1 - f.damage[i]) + colors.damageColor[channel] * f.damage[i];
      if (material === 'concrete') face = face * (1 - f.detail[i]) + colors.aggregateColor[channel] * f.detail[i];
      const linear = (colors.jointColor ? colors.jointColor[channel] * (1 - coverage) : 0) + face * tint * coverage;
      baseColor[offset + channel] = Math.round(encode(clamp01(linear)) * 255);
    }
    baseColor[offset + 3] = 255;
  }
  return baseColor;
}

function surfaceRoughness(material, f, size, settings) {
  const roughness = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const coverage = f.coverage?.[i] ?? 1, offset = i * 4;
    let faceRoughness = settings.roughness;
    if (material === 'stone') faceRoughness = faceRoughness * (1 - f.damage[i]) + settings.damageRoughness * f.damage[i];
    if (material === 'concrete') faceRoughness = faceRoughness * (1 - f.detail[i]) + settings.aggregateRoughness * f.detail[i];
    faceRoughness += settings.roughnessVariation * (2 * f.grain[i] - 1);
    const value = Math.round(clamp01((settings.jointRoughness ?? 0) * (1 - coverage) + faceRoughness * coverage) * 255);
    roughness[offset] = roughness[offset + 1] = roughness[offset + 2] = value; roughness[offset + 3] = 255;
  }
  return roughness;
}

export function generateSurfaceMaterial(material, input = {}, size = 256, mapInput = {}, requested = BRICK_MAPS) {
  const definition = surfaceDefinition(material), { geometry, mapSettings: settings } = validateSurfaceWorkspace(material, { geometry: input, mapSettings: mapInput });
  const keys = [];
  if (needsHeight(requested, settings)) keys.push('height');
  if (requested.includes('baseColor') || requested.includes('roughness')) {
    keys.push(material === 'concrete' ? 'detail' : 'coverage');
    if (material === 'stone') keys.push('damage');
  }
  if (requested.includes('baseColor')) keys.push('variation');
  if (requested.includes('roughness')) keys.push('grain');
  const f = generateSurfaceFields(material, geometry, size, keys);
  const maps = renderMaterialMaps(requested, size, settings, true, f.height,
    () => surfaceBaseColor(material, f, size, settings), () => surfaceRoughness(material, f, size, settings));
  const info = {
    baseColor: { colorSpace: 'srgb', meaning: 'authored surface/region colors; no lighting or AO baked in' },
    height: { colorSpace: 'linear', meaning: 'normalized shared surface height, not meters' },
    normal: { colorSpace: 'linear', meaning: 'tangent-space normal', positiveX: 'image-right', positiveY: `image-${settings.normalY}`, positiveZ: 'out-of-surface', referenceSize: 256 },
    roughness: { colorSpace: 'linear', meaning: 'authored regional roughness plus seeded microvariation; not height' },
    ao: { colorSpace: 'linear', meaning: 'height-based occlusion estimate; 1=unoccluded', referenceSize: 256 },
  };
  return { material, size, generatorVersion: definition.version, geometryVersion: definition.geometryVersion, metallic: 0,
    maps,
    mapInfo: Object.freeze(Object.fromEntries(Object.entries(info).map(([key, value]) => [key, Object.freeze(value)]))) };
}
