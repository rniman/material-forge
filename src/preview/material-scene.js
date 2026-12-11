import { IDENTITY_ROTATION, normalizeRotation } from './quaternion.js';

// Preview-only values: never part of generator settings, history or exported maps.
export const MATERIAL_VIEW_DEFAULTS = Object.freeze({ shape: 'plane', azimuth: -35, elevation: 40, brightness: 2.5, repeat: 1, orientation: IDENTITY_ROTATION });

export function validateMaterialView(input = {}) {
  const view = { ...MATERIAL_VIEW_DEFAULTS, ...input };
  if (!['plane', 'sphere'].includes(view.shape)) throw new Error('3D 형태는 평면 또는 구여야 합니다.');
  for (const [key, min, max] of [['azimuth', -180, 180], ['elevation', -80, 80], ['brightness', 0, 5], ['repeat', 1, 8]]) {
    if (typeof view[key] !== 'number' || !Number.isFinite(view[key]) || view[key] < min || view[key] > max || (key === 'repeat' && !Number.isInteger(view[key]))) throw new Error(`3D ${key} 값이 범위를 벗어났습니다.`);
  }
  view.orientation = normalizeRotation(view.orientation);
  return view;
}

// Pure rotation: positions, normals and tangents share this world transform.
export function modelRotation(view) {
  const [x, y, z, w] = normalizeRotation(view.orientation);
  return new Float32Array([
    1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0,
    2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0,
    2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0,
    0, 0, 0, 1,
  ]);
}

export function lightDirection(azimuth, elevation) {
  const a = azimuth * Math.PI / 180, e = elevation * Math.PI / 180;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
}

// The plane's diagonal needs more room while rotated. Sphere framing stays fixed.
export const previewCameraDistance = shape => shape === 'plane' ? 4.8 : 4;

// Vertical FOV 38deg; column-major projection * view.
export function previewMatrix(aspect = 1, distance = 4) {
  const f = 1 / Math.tan(19 * Math.PI / 180), near = 0.1, far = 20;
  const a = (far + near) / (near - far), b = 2 * far * near / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, a, -1, 0, 0, b - distance * a, distance]);
}

// Interleaved position(3), outward normal(3), image-right tangent(3), UV(2).
// UV v grows image-down; B=cross(N,T) points image-up for both shapes.
export function createPreviewMesh(shape) {
  if (shape === 'plane') return {
    vertices: new Float32Array([
      -1.1, -1.1, 0, 0, 0, 1, 1, 0, 0, 0, 1,
      1.1, -1.1, 0, 0, 0, 1, 1, 0, 0, 1, 1,
      1.1, 1.1, 0, 0, 0, 1, 1, 0, 0, 1, 0,
      -1.1, 1.1, 0, 0, 0, 1, 1, 0, 0, 0, 0,
    ]), indices: new Uint16Array([0, 1, 2, 0, 2, 3]),
  };
  if (shape !== 'sphere') throw new Error('지원하지 않는 3D 형태입니다.');
  const columns = 64, rows = 40, vertices = [], indices = [];
  for (let row = 0; row <= rows; row++) {
    const v = row / rows, theta = v * Math.PI, s = Math.sin(theta), c = Math.cos(theta);
    for (let column = 0; column <= columns; column++) {
      const u = column / columns, phi = (u - 0.5) * 2 * Math.PI, sp = Math.sin(phi), cp = Math.cos(phi);
      vertices.push(s * sp, c, s * cp, s * sp, c, s * cp, cp, 0, -sp, u, v);
    }
  }
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const a = row * (columns + 1) + column, b = a + columns + 1;
    if (row !== 0) indices.push(a, b, a + 1);
    if (row !== rows - 1) indices.push(a + 1, b, b + 1);
  }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

// One wrapped texel border allows correct bilinear repetition of NPOT 96px drafts
// with WebGL1 CLAMP_TO_EDGE. At UV 0, sample halfway between last/first pixels.
export function padRepeatingMap(pixels, size) {
  if (!Number.isInteger(size) || size < 1 || size > 2048 || !(pixels instanceof Uint8Array || pixels instanceof Uint8ClampedArray) || pixels.length !== size * size * 4) throw new Error('3D 맵의 크기 또는 RGBA 데이터가 잘못되었습니다.');
  const width = size + 2, padded = new Uint8Array(width * width * 4);
  for (let y = 0; y < width; y++) for (let x = 0; x < width; x++) {
    const from = (((y + size - 1) % size) * size + (x + size - 1) % size) * 4;
    padded.set(pixels.subarray(from, from + 4), (y * width + x) * 4);
  }
  return padded;
}
