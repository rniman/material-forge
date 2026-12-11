export const IDENTITY_ROTATION = Object.freeze([0, 0, 0, 1]);

export function normalizeRotation(value) {
  if (!Array.isArray(value) || value.length !== 4 || value.some(component => typeof component !== 'number' || !Number.isFinite(component))) throw new Error('3D 회전 값이 잘못되었습니다.');
  const length = Math.hypot(...value);
  if (!Number.isFinite(length) || length < 1e-12) throw new Error('3D 회전 길이가 잘못되었습니다.');
  return value.map(component => component / length);
}

// delta * current applies each new drag around screen/world axes, without Euler angles.
export function composeRotation(delta, current) {
  const [x, y, z, w] = normalizeRotation(delta), [a, b, c, d] = normalizeRotation(current);
  return normalizeRotation([w * a + x * d + y * c - z * b, w * b - x * c + y * d + z * a, w * c + x * b - y * a + z * d, w * d - x * a - y * b - z * c]);
}

export function axisRotation(axis, degrees) {
  const length = Math.hypot(...axis), half = degrees * Math.PI / 360;
  if (!Number.isFinite(length) || length < 1e-12 || !Number.isFinite(half)) throw new Error('3D 회전 축이 잘못되었습니다.');
  const scale = Math.sin(half) / length;
  return normalizeRotation([...axis.map(value => value * scale), Math.cos(half)]);
}

// Sphere/hyperbola projection stays continuous at the rim and outside the canvas.
export function trackballPoint(clientX, clientY, rect) {
  const diameter = Math.max(1, Math.min(rect.width, rect.height));
  const x = (2 * (clientX - rect.left) - rect.width) / diameter;
  const y = (rect.height - 2 * (clientY - rect.top)) / diameter;
  const squared = x * x + y * y;
  const z = squared <= 0.5 ? Math.sqrt(1 - squared) : 0.5 / Math.sqrt(squared);
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

export function trackballRotation(from, to) {
  const dot = Math.max(-1, Math.min(1, from.reduce((sum, value, i) => sum + value * to[i], 0)));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  if (dot < -1 + 1e-10) {
    // Opposite points have no unique shortest axis. Pick a stable perpendicular.
    const index = from.map(Math.abs).indexOf(Math.min(...from.map(Math.abs)));
    const basis = [0, 0, 0]; basis[index] = 1;
    return normalizeRotation([...cross(from, basis), 0]);
  }
  return normalizeRotation([...cross(from, to), 1 + dot]);
}
