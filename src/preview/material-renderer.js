import { createPreviewMesh, padRepeatingMap, lightDirection, previewMatrix, previewCameraDistance, modelRotation, validateMaterialView } from './material-scene.js';
import { MATERIAL_VERTEX_SHADER, MATERIAL_FRAGMENT_SHADER } from './material-shaders.js';

const TEXTURES = [['baseColor', 'uBaseColor'], ['normal', 'uNormal'], ['roughness', 'uRoughness'], ['ao', 'uAo']];

export class MaterialRenderer {
  constructor(canvas) {
    this.gl = canvas.getContext('webgl', { alpha: false, antialias: true, depth: true, preserveDrawingBuffer: false });
    if (!this.gl) throw new Error('WebGL을 사용할 수 없습니다. 2D 보기로 맵을 확인하세요.');
    this.canvas = canvas;
    this.buffers = [];
    this.textures = [];
    this.shaders = [];
    this.disposed = false;
    try { this.initialize(); } catch (error) { this.dispose(); throw error; }
  }

  initialize() {
    const gl = this.gl;
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('3D 셰이더를 만들 수 없습니다.');
      this.shaders.push(shader);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`3D 셰이더 컴파일 실패: ${gl.getShaderInfoLog(shader) || '장치에서 지원하지 않습니다.'}`);
      return shader;
    };
    const vertex = compile(gl.VERTEX_SHADER, MATERIAL_VERTEX_SHADER), fragment = compile(gl.FRAGMENT_SHADER, MATERIAL_FRAGMENT_SHADER);
    this.program = gl.createProgram();
    if (!this.program) throw new Error('3D 프로그램을 만들 수 없습니다.');
    gl.attachShader(this.program, vertex);
    gl.attachShader(this.program, fragment);
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) throw new Error(`3D 셰이더 연결 실패: ${gl.getProgramInfoLog(this.program) || '지원하지 않는 장치입니다.'}`);
    for (const shader of this.shaders) gl.deleteShader(shader);
    this.shaders = [];
    gl.useProgram(this.program);
    this.attributes = ['aPosition', 'aNormal', 'aTangent', 'aUv'].map(name => gl.getAttribLocation(this.program, name));
    this.uniforms = Object.fromEntries(['uMatrix', 'uModel', 'uCamera', 'uLight', 'uBrightness', 'uRepeat', 'uSize', 'uNormalY', ...TEXTURES.map(([, name]) => name)].map(name => [name, gl.getUniformLocation(this.program, name)]));
    if (this.attributes.some(value => value < 0) || Object.values(this.uniforms).some(value => value === null)) throw new Error('3D 셰이더 입력을 연결할 수 없습니다.');
    for (let index = 0; index < 2; index++) {
      const buffer = gl.createBuffer();
      if (!buffer) throw new Error('3D 형상 메모리를 할당할 수 없습니다.');
      this.buffers.push(buffer);
    }
    for (let index = 0; index < TEXTURES.length; index++) {
      const texture = gl.createTexture();
      if (!texture) throw new Error('3D 텍스처 메모리를 할당할 수 없습니다.');
      this.textures.push(texture);
      gl.activeTexture(gl.TEXTURE0 + index);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.uniform1i(this.uniforms[TEXTURES[index][1]], index);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.clearColor(0.055, 0.07, 0.095, 1);
    this.checkError();
  }

  checkError() {
    const gl = this.gl;
    if (gl.isContextLost()) throw new Error('3D 그래픽 연결이 끊겼습니다. 복구를 기다리거나 2D 보기로 전환하세요.');
    if (gl.getError() !== gl.NO_ERROR) throw new Error('3D 그래픽 처리에 실패했습니다. 재시도하거나 2D 보기로 전환하세요.');
  }

  render(result, input, width) {
    if (this.disposed) throw new Error('종료된 3D 미리보기입니다.');
    const view = validateMaterialView(input), gl = this.gl;
    const size = Math.max(1, Math.min(1400, Math.round(width) || 1));
    if (this.canvas.width !== size || this.canvas.height !== size) this.canvas.width = this.canvas.height = size;
    gl.viewport(0, 0, size, size);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!result) return;
    if (!['image-up', 'image-down'].includes(result.mapInfo?.normal?.positiveY)) throw new Error('3D Normal 방향 정보가 없습니다. 맵을 다시 생성하세요.');
    gl.useProgram(this.program);
    if (this.shape !== view.shape) {
      const mesh = createPreviewMesh(view.shape);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[0]);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers[1]);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      this.count = mesh.indices.length;
      this.shape = view.shape;
    }
    if (this.result !== result) {
      if (!Number.isInteger(result.size) || result.size + 2 > gl.getParameter(gl.MAX_TEXTURE_SIZE)) throw new Error('이 장치에서 3D 맵 해상도를 지원하지 않습니다.');
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      for (let index = 0; index < TEXTURES.length; index++) {
        const pixels = padRepeatingMap(result.maps[TEXTURES[index][0]], result.size);
        gl.activeTexture(gl.TEXTURE0 + index);
        gl.bindTexture(gl.TEXTURE_2D, this.textures[index]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, result.size + 2, result.size + 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      }
      this.checkError();
      this.result = result;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[0]);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers[1]);
    for (let index = 0; index < this.attributes.length; index++) {
      gl.enableVertexAttribArray(this.attributes[index]);
      gl.vertexAttribPointer(this.attributes[index], index === 3 ? 2 : 3, gl.FLOAT, false, 44, [0, 12, 24, 36][index]);
    }
    const distance = previewCameraDistance(view.shape);
    gl.uniformMatrix4fv(this.uniforms.uMatrix, false, previewMatrix(1, distance));
    gl.uniformMatrix4fv(this.uniforms.uModel, false, modelRotation(view));
    gl.uniform3fv(this.uniforms.uCamera, [0, 0, distance]);
    gl.uniform3fv(this.uniforms.uLight, lightDirection(view.azimuth, view.elevation));
    gl.uniform1f(this.uniforms.uBrightness, view.brightness);
    gl.uniform1f(this.uniforms.uRepeat, view.repeat);
    gl.uniform1f(this.uniforms.uSize, result.size);
    // Use the displayed result's convention, even while the next Worker is busy.
    gl.uniform1f(this.uniforms.uNormalY, result.mapInfo.normal.positiveY === 'image-up' ? 1 : -1);
    if (view.shape === 'plane') gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
    this.checkError();
  }

  dispose(releaseContext = false) {
    const gl = this.gl;
    if (!this.disposed) {
      for (const texture of this.textures) gl.deleteTexture(texture);
      for (const buffer of this.buffers) gl.deleteBuffer(buffer);
      for (const shader of this.shaders) gl.deleteShader(shader);
      if (this.program) gl.deleteProgram(this.program);
      this.result = null;
      this.disposed = true;
    }
    if (releaseContext && !gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
