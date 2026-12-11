import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { build } from 'esbuild';
import { root } from '../tools/build.mjs';
import { MATERIAL_VIEW_DEFAULTS, validateMaterialView, lightDirection, previewMatrix, previewCameraDistance, modelRotation, createPreviewMesh, padRepeatingMap } from '../src/preview/material-scene.js';
import { IDENTITY_ROTATION, normalizeRotation, composeRotation, axisRotation, trackballPoint, trackballRotation } from '../src/preview/quaternion.js';
import { bindPreviewRotation } from '../src/preview/rotation-input.js';
import { MaterialRenderer } from '../src/preview/material-renderer.js';
import { generateBrickMaterial } from '../src/core/materials/brick-maps.js';

const near = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`);
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

test('Quaternion rotation passes through poles and full turns, preserving tangent frames and plane framing', () => {
  const transform = (m, v) => Array.from({ length: 4 }, (_, row) => dot([m[row], m[row + 4], m[row + 8], m[row + 12]], v));
  const quarterTurn = modelRotation({ orientation: axisRotation([0, 1, 0], 90) });
  const normal = transform(quarterTurn, [0, 0, 1, 0]);
  near(normal[0], 1); near(normal[1], 0); near(normal[2], 0);
  const { vertices } = createPreviewMesh('plane'), projection = previewMatrix(1, previewCameraDistance('plane'));
  let reversed = 0;
  for (let x = -180; x <= 180; x += 15) for (let y = -180; y <= 180; y += 15) {
    const orientation = composeRotation(axisRotation([0, 0, 1], x / 2), composeRotation(axisRotation([0, 1, 0], y), axisRotation([1, 0, 0], x)));
    const model = modelRotation({ orientation });
    const n = transform(model, [0, 0, 1, 0]).slice(0, 3), t = transform(model, [1, 0, 0, 0]).slice(0, 3), b = transform(model, [0, 1, 0, 0]).slice(0, 3);
    near(dot(n, n), 1); near(dot(n, t), 0);
    cross(t, b).forEach((value, i) => near(value, n[i]));
    if (n[2] < 0) reversed++;
    for (let i = 0; i < vertices.length; i += 11) {
      const clip = transform(projection, transform(model, [...vertices.slice(i, i + 3), 1]));
      assert.ok(clip[3] > 0 && clip.slice(0, 3).every(value => Math.abs(value) <= clip[3]), 'Rotated plane remains inside the view');
    }
  }
  assert.ok(reversed > 100, 'Backside orientations are reachable with no angle clamp');
});

test('Quaternion composition stays orthonormal after long mixed drags and rejects malformed orientations', () => {
  for (const orientation of [null, [0, 0, 0, 0], [0, 0, 1], [NaN, 0, 0, 1], [0, 0, '0', 1], [Infinity, 0, 0, 1]]) assert.throws(() => validateMaterialView({ orientation }));
  assert.deepEqual(normalizeRotation([0, 0, 0, 4]), IDENTITY_ROTATION);
  let orientation = IDENTITY_ROTATION;
  for (let step = 0; step < 20000; step++) orientation = composeRotation(axisRotation([Math.sin(step * 0.1), Math.cos(step * 0.13), 0.3], 2.7), orientation);
  near(Math.hypot(...orientation), 1, 1e-12);
  const m = modelRotation({ orientation }), axes = [0, 4, 8].map(index => [...m.slice(index, index + 3)]);
  for (const axis of axes) near(dot(axis, axis), 1);
  near(dot(axes[0], axes[1]), 0); near(dot(axes[0], axes[2]), 0);
  near(dot(cross(axes[0], axes[1]), axes[2]), 1);
  const inverse = [-orientation[0], -orientation[1], -orientation[2], orientation[3]];
  const restored = modelRotation({ orientation: composeRotation(inverse, orientation) });
  const identity = modelRotation({ orientation: IDENTITY_ROTATION });
  restored.forEach((value, i) => near(value, identity[i]));
  const turn = axisRotation([1, 0, 0], 5);
  let fullTurn = IDENTITY_ROTATION;
  for (let step = 0; step < 72; step++) fullTurn = composeRotation(turn, fullTurn);
  modelRotation({ orientation: fullTurn }).forEach((value, i) => near(value, identity[i]));
});

test('Trackball projection is continuous at its rim and supports roll, outside capture and opposite vectors', () => {
  const rect = { left: 20, top: 30, width: 400, height: 400 };
  assert.deepEqual(trackballPoint(220, 230, rect), [0, 0, 1]);
  for (const point of [[220, 230], [100, 200], [-1000, 3000], [5000, -1000]]) near(Math.hypot(...trackballPoint(...point, rect)), 1);
  const rim = 220 + 200 * Math.SQRT1_2;
  const a = trackballPoint(rim - 0.0001, 230, rect), b = trackballPoint(rim + 0.0001, 230, rect);
  a.forEach((value, i) => near(value, b[i], 0.00001));
  const delta = trackballRotation(trackballPoint(370, 230, rect), trackballPoint(220, 80, rect));
  assert.ok(Math.abs(delta[2]) > 0.1, 'Rim motion can roll around the view axis');
  const opposite = modelRotation({ orientation: trackballRotation([1, 0, 0], [-1, 0, 0]) });
  near(opposite[0], -1); near(opposite[1], 0); near(opposite[2], 0);
  assert.deepEqual(trackballRotation([0, 0, 1], [0, 0, 1]), IDENTITY_ROTATION);
});

test('Rotation pointer capture supports mouse/touch, keyboard, cancellation and complete listener cleanup', () => {
  let view = { ...MATERIAL_VIEW_DEFAULTS, shape: 'sphere' };
  const listeners = new Map(), captured = new Set(), classes = new Set();
  const canvas = {
    addEventListener: (name, callback) => listeners.set(name, callback),
    removeEventListener: (name, callback) => { assert.equal(listeners.get(name), callback); listeners.delete(name); },
    focus() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 200 }),
    setPointerCapture: id => captured.add(id), hasPointerCapture: id => captured.has(id), releasePointerCapture: id => captured.delete(id),
    classList: { add: value => classes.add(value), remove: value => classes.delete(value) },
  };
  const emit = (name, properties = {}) => {
    const event = { pointerId: 1, button: 0, buttons: 1, isPrimary: true, clientX: 100, clientY: 100, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...properties };
    listeners.get(name)?.(event);
    return event;
  };
  const dispose = bindPreviewRotation(canvas, update => { view = update(view); });
  emit('pointerdown', { button: 2 }); assert.equal(captured.size, 0);
  emit('pointerdown', { isPrimary: false }); assert.equal(captured.size, 0);
  assert.ok(emit('pointerdown').defaultPrevented);
  assert.ok(captured.has(1)); assert.ok(classes.has('is-rotating'));
  emit('pointerdown', { pointerId: 2 });
  emit('pointermove', { pointerId: 2, clientX: 300 }); assert.deepEqual(view.orientation, IDENTITY_ROTATION);
  emit('pointermove', { clientX: 150, clientY: 125 });
  const model = modelRotation(view); near(model[8], 0.5); near(model[9], -0.25); near(model[10], Math.sqrt(0.6875));
  emit('pointerup'); assert.equal(captured.size, 0); assert.equal(classes.size, 0);
  let previous = view; emit('pointermove', { clientX: 300 }); assert.equal(view, previous);
  emit('keydown', { key: 'ArrowRight', shiftKey: true });
  const expected = composeRotation(axisRotation([0, 1, 0], 15), previous.orientation);
  view.orientation.forEach((value, i) => near(value, expected[i]));
  previous = view;
  emit('keydown', { key: 'ArrowUp' }); assert.notDeepEqual(view.orientation, previous.orientation);
  previous = view;
  assert.equal(emit('keydown', { key: 'ArrowRight', ctrlKey: true }).defaultPrevented, false); assert.equal(view, previous);
  assert.equal(emit('keydown', { key: '=' }).defaultPrevented, false);
  emit('keydown', { key: 'Home' }); assert.deepEqual(view.orientation, IDENTITY_ROTATION);
  for (const end of ['pointercancel', 'lostpointercapture', 'blur', 'webglcontextlost']) {
    emit('pointerdown', { pointerType: 'touch' });
    emit('pointermove', { clientX: 120, clientY: 110 });
    emit(end); assert.equal(captured.size, 0); assert.equal(classes.size, 0);
    const previous = view; emit('pointermove', { clientX: 300 }); assert.equal(view, previous);
  }
  emit('dblclick'); assert.deepEqual(view.orientation, IDENTITY_ROTATION);
  assert.equal(view.azimuth, MATERIAL_VIEW_DEFAULTS.azimuth);
  emit('pointerdown'); emit('pointermove', { buttons: 0 }); assert.equal(captured.size, 0);
  emit('pointerdown'); dispose(); assert.equal(captured.size, 0); assert.equal(listeners.size, 0); assert.equal(classes.size, 0);
});

test('Preview view limits, normalized light directions and camera projection remain finite at extremes', () => {
  assert.deepEqual(validateMaterialView(), MATERIAL_VIEW_DEFAULTS);
  for (const [key, values] of Object.entries({ shape: ['cube', null], azimuth: [-181, 181, NaN], elevation: [-81, 81, Infinity], brightness: [-1, 6, '1'], repeat: [0, 9, 1.5] })) {
    for (const value of values) assert.throws(() => validateMaterialView({ [key]: value }));
  }
  for (const azimuth of [-180, -90, -35, 0, 90, 180]) for (const elevation of [-80, 0, 40, 80]) near(dot(lightDirection(azimuth, elevation), lightDirection(azimuth, elevation)), 1);
  assert.deepEqual(lightDirection(0, 0), [0, 0, 1]);
  near(lightDirection(-90, 0)[0], -1);
  near(lightDirection(90, 0)[0], 1);
  assert.ok(lightDirection(0, 40)[1] > 0);
  const matrix = previewMatrix();
  const project = p => Array.from({ length: 4 }, (_, row) => dot([matrix[row], matrix[row + 4], matrix[row + 8], matrix[row + 12]], [...p, 1]));
  for (const shape of ['plane', 'sphere']) {
    const { vertices } = createPreviewMesh(shape);
    for (let index = 0; index < vertices.length; index += 11) {
      const clip = project(Array.from(vertices.slice(index, index + 3)));
      assert.ok(clip.every(Number.isFinite));
      assert.ok(clip[3] > 0 && clip.slice(0, 3).every(value => Math.abs(value) <= clip[3]), 'Entire model fits the default camera');
    }
  }
});

test('Plane and sphere have outward triangles, image-right tangents, image-up bitangents and closed sphere seam', () => {
  assert.throws(() => createPreviewMesh('cube'));
  for (const shape of ['plane', 'sphere']) {
    const { vertices, indices } = createPreviewMesh(shape), count = vertices.length / 11;
    assert.ok(count < 65536);
    assert.ok([...indices].every(index => index < count));
    const part = (index, offset = 0) => Array.from(vertices.slice(index * 11 + offset, index * 11 + offset + 3));
    for (let i = 0; i < count; i++) {
      const n = part(i, 3), t = part(i, 6), b = cross(n, t);
      near(dot(n, n), 1); near(dot(t, t), 1); near(dot(n, t), 0); near(dot(b, b), 1);
      assert.ok(b[1] >= -1e-6, 'Image-up points north on the sphere/plane');
    }
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = Array.from(indices.slice(i, i + 3), index => part(index));
      const winding = cross(b.map((v, j) => v - a[j]), c.map((v, j) => v - a[j]));
      assert.ok(dot(winding, part(indices[i], 3)) > 0, 'Backface culling keeps the visible surface');
    }
    if (shape === 'sphere') for (let row = 0; row <= 40; row++) {
      const first = row * 65, last = first + 64;
      for (let offset = 0; offset < 9; offset++) near(vertices[first * 11 + offset], vertices[last * 11 + offset]);
      assert.equal(vertices[first * 11 + 9], 0); assert.equal(vertices[last * 11 + 9], 1);
    }
  }
});

test('Wrapped RGBA padding preserves every texel and bilinear boundary neighborhoods for 96/256px maps', () => {
  for (const size of [1, 2, 96, 256]) {
    const bytes = Uint8ClampedArray.from({ length: size * size * 4 }, (_, i) => (i * 13 + Math.floor(i / (size * 4)) * 7) % 256);
    const original = bytes.slice(), padded = padRepeatingMap(bytes, size), stride = size + 2;
    for (let y = 0; y < stride; y++) for (let x = 0; x < stride; x++) {
      const source = (((y + size - 1) % size) * size + (x + size - 1) % size) * 4;
      assert.deepEqual([...padded.slice((y * stride + x) * 4, (y * stride + x + 1) * 4)], [...bytes.slice(source, source + 4)]);
    }
    // Shader address at u=0 and u=1 is identical. Texel-center UVs address
    // the inner texels exactly, with no scaling or image-Y flip.
    for (let x = 0; x < size; x++) near(((x + 0.5) / size * size + 1) / stride * stride - 0.5, x + 1);
    assert.deepEqual(bytes, original);
  }
  for (const [bytes, size] of [[new Uint8Array(4), 0], [new Uint8Array(4), 2], [new Float32Array(4), 1], [[], 1]]) assert.throws(() => padRepeatingMap(bytes, size));
});

test('Both exported Normal Y conventions reconstruct the same surface directions under the preview light', () => {
  const up = generateBrickMaterial({ damage: 0.8 }, 96, { normalY: 'up' });
  const down = generateBrickMaterial({ damage: 0.8 }, 96, { normalY: 'down' });
  const mesh = createPreviewMesh('sphere');
  const light = lightDirection(-35, 40);
  let tilted = 0;
  for (let pixel = 0; pixel < 96 * 96; pixel += 7) {
    const offset = pixel * 4, index = (pixel % (mesh.vertices.length / 11)) * 11;
    const n = Array.from(mesh.vertices.slice(index + 3, index + 6));
    const t = Array.from(mesh.vertices.slice(index + 6, index + 9)), b = cross(n, t);
    const decode = (pixels, ySign) => {
      const mapped = [0, 1, 2].map(channel => (pixels[offset + channel] * 2 / 255 - 1) * (channel === 1 ? ySign : 1));
      const world = n.map((v, i) => t[i] * mapped[0] + b[i] * mapped[1] + v * mapped[2]);
      const length = Math.hypot(...world);
      return world.map(v => v / length);
    };
    const a = decode(up.maps.normal, 1), c = decode(down.maps.normal, -1);
    for (let channel = 0; channel < 3; channel++) near(a[channel], c[channel], 0.009);
    near(dot(a, light), dot(c, light), 0.009);
    if (Math.abs(up.maps.normal[offset + 1] - 127) > 10) tilted++;
  }
  assert.ok(tilted > 100, 'Exercise actual relief, beyond a flat normal');
});

// This records the GL contract only. It is not a GPU/shader/pixel simulation.
function recordingContext(options = {}) {
  let next = 0, createdTextures = 0, pendingError = 0;
  const calls = [], live = { shader: new Set(), program: new Set(), buffer: new Set(), texture: new Set() };
  const allocate = kind => { const handle = { kind, id: ++next }; live[kind].add(handle); return handle; };
  const gl = {};
  for (const name of ['VERTEX_SHADER', 'FRAGMENT_SHADER', 'COMPILE_STATUS', 'LINK_STATUS', 'ARRAY_BUFFER', 'ELEMENT_ARRAY_BUFFER', 'STATIC_DRAW', 'TEXTURE_2D', 'TEXTURE_WRAP_S', 'TEXTURE_WRAP_T', 'CLAMP_TO_EDGE', 'TEXTURE_MIN_FILTER', 'TEXTURE_MAG_FILTER', 'LINEAR', 'TEXTURE0', 'DEPTH_TEST', 'CULL_FACE', 'MAX_TEXTURE_SIZE', 'UNPACK_ALIGNMENT', 'UNPACK_FLIP_Y_WEBGL', 'RGBA', 'UNSIGNED_BYTE', 'FLOAT', 'TRIANGLES', 'UNSIGNED_SHORT', 'COLOR_BUFFER_BIT', 'DEPTH_BUFFER_BIT']) gl[name] = ++next;
  gl.NO_ERROR = 0;
  for (const name of ['shaderSource', 'compileShader', 'attachShader', 'linkProgram', 'useProgram', 'activeTexture', 'bindTexture', 'texParameteri', 'enable', 'disable', 'clearColor', 'viewport', 'clear', 'bindBuffer', 'bufferData', 'pixelStorei', 'texImage2D', 'enableVertexAttribArray', 'vertexAttribPointer', 'uniform1i', 'uniform1f', 'uniform3fv', 'uniformMatrix4fv', 'drawElements']) gl[name] = (...args) => { calls.push([name, ...args]); };
  for (const kind of Object.keys(live)) {
    const capital = kind[0].toUpperCase() + kind.slice(1);
    gl[`create${capital}`] = () => kind === 'texture' && ++createdTextures === options.failTexture ? null : allocate(kind);
    gl[`delete${capital}`] = handle => { calls.push([`delete${capital}`, handle]); assert.ok(live[kind].delete(handle), `Delete ${kind} once`); };
  }
  gl.getShaderParameter = () => !options.compileError;
  gl.getProgramParameter = () => !options.linkError;
  gl.getShaderInfoLog = () => 'compile diagnostic';
  gl.getProgramInfoLog = () => 'link diagnostic';
  gl.getAttribLocation = (_program, name) => ['aPosition', 'aNormal', 'aTangent', 'aUv'].indexOf(name);
  gl.getUniformLocation = (_program, name) => name;
  gl.getParameter = parameter => { assert.equal(parameter, gl.MAX_TEXTURE_SIZE); return options.maxSize || 4096; };
  gl.getError = () => { const value = pendingError; pendingError = 0; return value; };
  gl.isContextLost = () => !!options.lost;
  gl.getExtension = name => { assert.equal(name, 'WEBGL_lose_context'); return { loseContext() { options.lost = true; calls.push(['loseContext']); } }; };
  const canvas = { width: 0, height: 0, getContext(type, config) { calls.push(['getContext', type, config]); assert.equal(type, 'webgl'); return gl; } };
  return { gl, canvas, calls, live, options, error: () => { pendingError = 1285; } };
}

test('Renderer uploads all four maps once, updates view without uploads, honors snapshot normal convention and frees resources', () => {
  const recorded = recordingContext(), { gl, canvas, calls, live } = recorded, renderer = new MaterialRenderer(canvas);
  const up = generateBrickMaterial({}, 96), original = structuredClone(up.maps);
  renderer.render(up, MATERIAL_VIEW_DEFAULTS, 800);
  assert.equal(canvas.width, 800); assert.equal(canvas.height, 800);
  const images = calls.filter(([name]) => name === 'texImage2D');
  assert.equal(images.length, 4);
  for (const [i, key] of ['baseColor', 'normal', 'roughness', 'ao'].entries()) {
    assert.deepEqual(images[i].slice(1, 9), [gl.TEXTURE_2D, 0, gl.RGBA, 98, 98, 0, gl.RGBA, gl.UNSIGNED_BYTE]);
    assert.deepEqual(images[i][9], padRepeatingMap(up.maps[key], 96));
  }
  assert.ok(calls.some(([name, uniform, value]) => name === 'uniform1f' && uniform === 'uNormalY' && value === 1));
  for (const view of [{ shape: 'sphere' }, { repeat: 8 }, { brightness: 0 }, { azimuth: 180, elevation: -80 }]) {
    const before = calls.length;
    renderer.render(up, { ...MATERIAL_VIEW_DEFAULTS, ...view }, 400);
    assert.ok(calls.slice(before).some(([name, capability]) => name === (view.shape === 'sphere' ? 'enable' : 'disable') && capability === gl.CULL_FACE), 'The plane is double-sided and the sphere culls its backfaces');
  }
  const beforeRotate = calls.length;
  renderer.render(up, { ...MATERIAL_VIEW_DEFAULTS, orientation: composeRotation(axisRotation([0, 1, 0], 60), axisRotation([1, 0, 0], 30)) }, 400);
  const rotated = calls.slice(beforeRotate);
  assert.deepEqual(rotated.find(([name, uniform]) => name === 'uniformMatrix4fv' && uniform === 'uModel')[3], modelRotation({ orientation: composeRotation(axisRotation([0, 1, 0], 60), axisRotation([1, 0, 0], 30)) }));
  assert.deepEqual(rotated.find(([name, uniform]) => name === 'uniform3fv' && uniform === 'uLight')[2], lightDirection(MATERIAL_VIEW_DEFAULTS.azimuth, MATERIAL_VIEW_DEFAULTS.elevation));
  assert.equal(rotated.filter(([name]) => ['bufferData', 'texImage2D'].includes(name)).length, 0, 'Rotating the existing shape keeps geometry and textures');
  assert.equal(calls.filter(([name]) => name === 'texImage2D').length, 4, 'Viewing never regenerates/reuploads the maps');
  assert.deepEqual(up.maps, original, 'GPU upload never changes output pixels');
  const down = generateBrickMaterial({}, 256, { normalY: 'down' });
  renderer.render(down, MATERIAL_VIEW_DEFAULTS, 5000);
  assert.equal(canvas.width, 1400);
  assert.equal(calls.filter(([name]) => name === 'texImage2D').length, 8);
  assert.ok(calls.some(([name, uniform, value]) => name === 'uniform1f' && uniform === 'uNormalY' && value === -1));
  const matrix = calls.find(([name]) => name === 'uniformMatrix4fv');
  assert.equal(matrix[2], false);
  assert.deepEqual(matrix[3], previewMatrix(1, previewCameraDistance('plane')));
  assert.equal(calls.filter(([name]) => name === 'drawElements').length, 7);
  assert.ok(calls.some(([name, key, value]) => name === 'pixelStorei' && key === gl.UNPACK_FLIP_Y_WEBGL && value === false));
  renderer.dispose(true); renderer.dispose(true);
  for (const set of Object.values(live)) assert.equal(set.size, 0);
  assert.equal(calls.filter(([name]) => name === 'loseContext').length, 1);
  assert.throws(() => renderer.render(up, MATERIAL_VIEW_DEFAULTS, 400), /종료/);
});

test('Renderer failures expose diagnostics, clean partial allocations and recover by creating a fresh context renderer', () => {
  assert.throws(() => new MaterialRenderer({ getContext: () => null }), /2D/);
  for (const options of [{ compileError: true }, { linkError: true }, { failTexture: 3 }]) {
    const { canvas, live } = recordingContext(options);
    assert.throws(() => new MaterialRenderer(canvas), /3D/);
    for (const set of Object.values(live)) assert.equal(set.size, 0);
  }
  const recorded = recordingContext(), renderer = new MaterialRenderer(recorded.canvas);
  const result = generateBrickMaterial({}, 96);
  renderer.render(null, MATERIAL_VIEW_DEFAULTS, 400);
  assert.equal(recorded.calls.filter(([name]) => name === 'drawElements').length, 0, 'No fabricated material while loading');
  assert.throws(() => renderer.render({ ...result, mapInfo: {} }, {}, 400), /방향/);
  recorded.options.maxSize = 64;
  assert.throws(() => renderer.render(result, {}, 400), /해상도/);
  recorded.options.maxSize = 4096;
  renderer.render(result, {}, 400);
  recorded.error();
  assert.throws(() => renderer.render(result, {}, 400), /실패/);
  recorded.options.lost = true;
  assert.throws(() => renderer.render(result, {}, 400), /연결/);
  renderer.dispose();
  for (const set of Object.values(recorded.live)) assert.equal(set.size, 0);
  const restored = recordingContext(), fresh = new MaterialRenderer(restored.canvas);
  fresh.render(result, { shape: 'sphere' }, 400); fresh.dispose();
  assert.equal(restored.calls.filter(([name]) => name === 'texImage2D').length, 4);
});

test('Both view modes render accessible controls, separate 2D controls and explain raw map exports', async () => {
  await fs.mkdir(path.join(root, '.cache'), { recursive: true });
  const outfile = path.join(root, '.cache/material-preview-test.cjs');
  await build({ stdin: { contents: "export { BrickWorkspace } from './src/ui/brick-workspace.jsx';", resolveDir: root, loader: 'jsx' }, bundle: true, packages: 'external', platform: 'node', format: 'cjs', jsx: 'automatic', outfile });
  const { BrickWorkspace } = createRequire(import.meta.url)(outfile);
  for (const material of ['brick', 'stone', 'concrete', 'tile', 'custom']) for (const initialViewMode of ['2d', '3d']) {
    const markup = renderToStaticMarkup(React.createElement(BrickWorkspace, { material, initialViewMode }));
    assert.match(markup, /aria-label="재질 미리보기 방식"/);
    assert.match(markup, /2D 맵<\/button>/); assert.match(markup, /3D 재질<\/button>/);
    assert.match(markup, /현재 맵 PNG · Base Color/);
    if (initialViewMode === '3d') {
      assert.match(markup, /aria-label="3D 미리보기 설정"/);
      assert.match(markup, /aria-label="[^"]+ 재질 3D 평면 미리보기"/);
      assert.match(markup, /aria-label="3D 재질 맵 설정"/);
      assert.match(markup, /Normal Strength \(노멀 강도\) 직접 입력/);
      assert.match(markup, /AO Strength \(차폐 강도\) 직접 입력/);
      assert.match(markup, /저장·Undo\/Redo·PNG·ZIP에도 반영/);
      assert.ok(markup.indexOf('material-3d-canvas') < markup.indexOf('aria-label="3D 재질 맵 설정"'));
      assert.doesNotMatch(markup, /Normal·AO 강도는 2D의/);
      for (const label of ['Light Azimuth (조명 좌우, °)', 'Light Elevation (조명 높이, °)', 'Light Intensity (조명 밝기)', 'Texture Repeat (반복 횟수)']) assert.ok(markup.includes(`${label} 직접 입력`));
      assert.match(markup, /value="sphere">Sphere \(구\)/);
      assert.match(markup, /tabindex="0"/);
      assert.match(markup, /드래그로 자유 회전/);
      assert.match(markup, /회전 초기화<\/button>/);
      assert.match(markup, /PNG·ZIP에 포함하지 않습니다/);
      assert.doesNotMatch(markup, /aria-label="재질 맵 선택"/);
      assert.doesNotMatch(markup, /2×2 반복 보기/);
    } else {
      assert.match(markup, /2×2 반복 보기/);
      assert.doesNotMatch(markup, /aria-label="3D 미리보기 설정"/);
      assert.doesNotMatch(markup, /aria-label="3D 재질 맵 설정"/);
    }
    const ids = [...markup.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(ids.length, new Set(ids).size);
    const labels = [...markup.matchAll(/<label\b[^>]*\bfor="([^"]+)"/g)].map(match => match[1]);
    for (const id of labels) assert.ok(ids.includes(id));
    for (const [tag] of markup.matchAll(/<(?:input|select)\b[^>]*>/g)) {
      const id = tag.match(/\bid="([^"]+)"/)?.[1];
      assert.ok(/aria-label="[^"]+"/.test(tag) || labels.includes(id), tag);
    }
    for (const [tag] of markup.matchAll(/<button\b[^>]*>/g)) assert.match(tag, /type="button"/);
  }
});
