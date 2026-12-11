export const MATERIAL_VERTEX_SHADER = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec3 aTangent;
attribute vec2 aUv;
uniform mat4 uMatrix;
uniform mat4 uModel;
varying mediump vec3 vPosition;
varying mediump vec3 vNormal;
varying mediump vec3 vTangent;
varying mediump vec2 vUv;
void main() {
  vec4 world = uModel * vec4(aPosition, 1.0);
  vPosition = world.xyz;
  vNormal = mat3(uModel) * aNormal;
  vTangent = mat3(uModel) * aTangent;
  vUv = aUv;
  gl_Position = uMatrix * world;
}`;

// Compact nonmetal GGX preview: directional light + diffuse ambient estimate.
// Base Color alone is sRGB decoded; data maps stay linear. AO affects ambient.
export const MATERIAL_FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#define GGX_EPSILON 0.000001
#else
precision mediump float;
#define GGX_EPSILON 0.0001
#endif
uniform sampler2D uBaseColor;
uniform sampler2D uNormal;
uniform sampler2D uRoughness;
uniform sampler2D uAo;
uniform vec3 uLight;
uniform vec3 uCamera;
uniform float uBrightness;
uniform float uRepeat;
uniform float uSize;
uniform float uNormalY;
varying mediump vec3 vPosition;
varying mediump vec3 vNormal;
varying mediump vec3 vTangent;
varying mediump vec2 vUv;
vec3 linearColor(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}
vec3 displayColor(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}
void main() {
  vec2 uv = (fract(vUv * uRepeat) * uSize + 1.0) / (uSize + 2.0);
  vec3 base = linearColor(texture2D(uBaseColor, uv).rgb);
  vec3 mapped = texture2D(uNormal, uv).xyz * 2.0 - 1.0;
  mapped.y *= uNormalY;
  vec3 geometric = normalize(vNormal);
  vec3 tangent = normalize(vTangent - geometric * dot(vTangent, geometric));
  vec3 bitangent = cross(geometric, tangent);
  vec3 n = normalize(tangent * mapped.x + bitangent * mapped.y + geometric * mapped.z);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(uCamera - vPosition);
  vec3 l = normalize(uLight);
  // Avoid normalize(0) with the light directly behind the camera-facing normal.
  vec3 h = (v + l) / max(length(v + l), 0.0001);
  float nv = max(dot(n, v), 0.001);
  float nl = max(dot(n, l), 0.0);
  float nh = max(dot(n, h), 0.0);
  float vh = max(dot(v, h), 0.0);
  float roughness = clamp(texture2D(uRoughness, uv).r, 0.08, 1.0);
  float alpha = roughness * roughness;
  float a2 = alpha * alpha;
  float d = nh * nh * (a2 - 1.0) + 1.0;
  // Divide before squaring to avoid a tiny d*d underflow on mediump devices.
  float ratio = alpha / max(d, GGX_EPSILON);
  float distribution = ratio * ratio / 3.14159265;
  float k = (roughness + 1.0) * (roughness + 1.0) / 8.0;
  float visibility = (nv / (nv * (1.0 - k) + k)) * (nl / (nl * (1.0 - k) + k));
  vec3 fresnel = vec3(0.04) + vec3(0.96) * pow(1.0 - vh, 5.0);
  vec3 specular = distribution * visibility * fresnel / max(4.0 * nv * nl, 0.001);
  vec3 diffuse = (vec3(1.0) - fresnel) * base / 3.14159265;
  float ao = texture2D(uAo, uv).r;
  vec3 radiance = uBrightness * ((diffuse + specular) * nl + base * 0.13 * ao);
  // Reinhard display mapping, followed by linear -> sRGB encoding.
  gl_FragColor = vec4(displayColor(radiance / (vec3(1.0) + radiance)), 1.0);
}`;
