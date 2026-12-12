import { BASE_MAPS } from './texture-output.js';
import { DEFAULTS } from './defaults.js';
import { NOISE_GROUPS, BLEND_MODE_OPTIONS } from '../data/options.js';
import { RAMP_PRESETS } from '../data/ramps.js';

export const FORMAT_VERSION = 1;
export const GENERATOR_VERSION = 'nf-v5';
export const V4_GENERATOR_VERSION = 'nf-v4-stable';
export const LEGACY_GENERATOR_VERSION = 'nf-v3-m0';
export const GENERATOR_VERSIONS = Object.freeze({
  v5: GENERATOR_VERSION, stable: V4_GENERATOR_VERSION, legacy: LEGACY_GENERATOR_VERSION,
});

export function modeForVersion(version) {
  return Object.keys(GENERATOR_VERSIONS).find(mode => GENERATOR_VERSIONS[mode] === version);
}

export const PRESET_STORAGE_KEY = 'nf_presets';
export const DOCUMENT_FORMAT = 'material-forge';
export const MAX_DOCUMENT_BYTES = 1024 * 1024;

const number = (min, max, integer = false) => ({ type: 'number', min, max, integer });
const enumeration = values => ({ type: 'enum', values });
const noiseTypes = NOISE_GROUPS.flatMap(group => group.options.map(option => option.value));
const packSources = ['height', 'ao', 'curvature', 'edge', 'normalR', 'normalG', 'normalB', 'const0', 'const1'];
export const SETTINGS_RULES = {
  generatorMode: enumeration(Object.keys(GENERATOR_VERSIONS)),
  noiseType: enumeration(noiseTypes), scale: number(0.5, 50), seed: number(-2147483648, 2147483647, true),
  octaves: number(1, 10, true), lacunarity: number(1, 4), persistence: number(0.1, 1),
  worleyOutput: enumeration(['f1', 'f2', 'f2-f1']), distanceMetric: enumeration(['euclidean', 'manhattan', 'chebyshev']),
  warpStrength: number(0.1, 8), warpIterations: number(1, 5, true),
  outputType: enumeration(BASE_MAPS),
  normalStrength: number(0, 20), aoRadius: number(1, 12, true), aoIntensity: number(0, 30), curvatureStrength: number(0, 40),
  brightness: number(-0.5, 0.5), contrast: number(0.1, 3), gamma: number(0.2, 3),
  blendMode: enumeration(BLEND_MODE_OPTIONS.map(option => option.value)), blendOpacity: number(0, 1),
  blend2Type: enumeration(noiseTypes), blend2Scale: number(0.5, 50), blend2Seed: number(-2147483648, 2147483647, true),
  colorRampPreset: enumeration(Object.keys(RAMP_PRESETS)),
  patternMortar: number(0.01, 0.2), patternRowOffset: number(0, 1), patternAngle: number(0, 360),
  patternLineWidth: number(0.02, 0.8), patternSoftness: number(0, 0.5), patternEdgeWidth: number(0.1, 0.8), patternDotSize: number(0.05, 0.5),
  filterBlurAmt: number(0, 8, true), filterSharpenAmt: number(0, 5), filterThreshold: number(0, 1), filterPosterizeSteps: number(0, 16, true),
  packR: enumeration(packSources), packG: enumeration(packSources), packB: enumeration(packSources), packA: enumeration(packSources),
  resolution: enumeration(['256', '512', '1024', '2048']), channelMode: enumeration(['grayscale', 'rgba']),
  textureName: { type: 'string', maxLength: 256 },
};
for (const [key, value] of Object.entries(DEFAULTS)) {
  if (typeof value === 'boolean') SETTINGS_RULES[key] = { type: 'boolean' };
}

export class SettingsError extends Error {
  constructor(message, field = '') {
    super(field ? `${field}: ${message}` : message);
    this.name = 'SettingsError';
    this.field = field;
  }
}

function requireObject(value, field) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    throw new SettingsError('객체가 필요합니다.', field);
  }
}

export function validateSettings(input, { partial = false } = {}) {
  requireObject(input, 'settings');
  const clean = partial ? {} : { ...DEFAULTS };
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(SETTINGS_RULES, key)) throw new SettingsError('알 수 없는 설정입니다.', key);
    const rule = SETTINGS_RULES[key];
    let valid = false;
    if (rule.type === 'boolean') valid = typeof value === 'boolean';
    if (rule.type === 'string') valid = typeof value === 'string' && value.length <= rule.maxLength;
    if (rule.type === 'enum') valid = rule.values.includes(value);
    if (rule.type === 'number') valid = typeof value === 'number' && Number.isFinite(value)
      && value >= rule.min && value <= rule.max && (!rule.integer || Number.isInteger(value));
    if (!valid) throw new SettingsError('자료형 또는 허용 범위를 벗어났습니다.', key);
    clean[key] = value;
  }
  return clean;
}

export function createDocument(settings, kind = 'project') {
  if (!['project', 'preset'].includes(kind)) throw new SettingsError('지원하지 않는 문서 종류입니다.');
  const clean = validateSettings(settings, { partial: kind === 'preset' });
  return {
    format: DOCUMENT_FORMAT,
    formatVersion: FORMAT_VERSION,
    generatorVersion: GENERATOR_VERSIONS[clean.generatorMode ?? DEFAULTS.generatorMode],
    kind,
    settings: clean,
  };
}

export function parseDocument(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > MAX_DOCUMENT_BYTES) {
    throw new SettingsError('설정 파일은 UTF-8 기준 1MiB 이하여야 합니다.');
  }
  let document;
  try { document = JSON.parse(text); } catch { throw new SettingsError('올바른 JSON 파일이 아닙니다.'); }
  requireObject(document, 'document');
  const keys = ['format', 'formatVersion', 'generatorVersion', 'kind', 'settings'];
  if (Object.keys(document).some(key => !keys.includes(key))) throw new SettingsError('알 수 없는 문서 필드입니다.');
  if (document.format !== DOCUMENT_FORMAT) throw new SettingsError('Material Forge 설정 파일이 아닙니다.');
  if (document.formatVersion !== FORMAT_VERSION) throw new SettingsError('지원하지 않는 포맷 버전입니다.');
  const generatorMode = modeForVersion(document.generatorVersion);
  if (!generatorMode) throw new SettingsError('지원하지 않는 생성기 버전입니다.');
  requireObject(document.settings, 'settings');
  if (document.settings.generatorMode !== undefined && document.settings.generatorMode !== generatorMode) throw new SettingsError('생성기 버전과 모드가 일치하지 않습니다.');
  if (!['project', 'preset'].includes(document.kind)) throw new SettingsError('문서 종류가 없거나 지원하지 않습니다.');
  return createDocument({...document.settings, generatorMode}, document.kind);
}

export function applyDocument(current, document) {
  // Validate the complete envelope before returning a new state; never mutate the current state.
  const validated = parseDocument(JSON.stringify(document));
  return validated.kind === 'project' ? validated.settings : { ...validateSettings(current), ...validated.settings };
}

// Explicit conversion for M2. This never reads or writes localStorage and never migrates it automatically.
export function convertLegacyPreset(settings) {
  return createDocument({generatorMode:'legacy', ...validateSettings(settings,{partial:true})}, 'preset');
}
