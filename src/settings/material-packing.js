import { BRICK_MAPS } from './brick-workspace.js';

export const MATERIAL_OUTPUT_MAPS = Object.freeze([...BRICK_MAPS, 'packed']);
export const PACKING_CHANNELS = Object.freeze(['r', 'g', 'b', 'a']);
export const PACKING_VERSION = 1;
export const MATERIAL_PACK_SOURCES = Object.freeze([
  { value: 'ao', label: 'AO' }, { value: 'roughness', label: 'Roughness' }, { value: 'height', label: 'Height' },
  { value: 'metallic', label: 'Metallic (비금속 0)' },
  { value: 'normalR', label: 'Normal.X (R)' }, { value: 'normalG', label: 'Normal.Y (G)' }, { value: 'normalB', label: 'Normal.Z (B)' },
  { value: 'const0', label: '상수 0' }, { value: 'const1', label: '상수 1' },
].map(Object.freeze));
const sourceNames = MATERIAL_PACK_SOURCES.map(item => item.value);
const channel = (source, invert = false) => Object.freeze({ source, invert });
const config = (r, g, b, a) => Object.freeze({ version: PACKING_VERSION, channels: Object.freeze({ r, g, b, a }) });
export const MATERIAL_PACK_PRESETS = Object.freeze([
  Object.freeze({ id: 'orm', label: 'ORM (AO / Roughness / Metallic)', description: 'R=AO · G=Roughness · B=Metallic 0 · A=1. 사용 엔진에서 각 채널을 해당 입력에 연결하세요.',
    settings: config(channel('ao'), channel('roughness'), channel('metallic'), channel('const1')) }),
  Object.freeze({ id: 'hdrp', label: 'Unity HDRP Mask Map', description: 'R=Metallic 0 · G=AO · B=Detail Mask 0 (디테일 비활성) · A=1−Roughness (Smoothness). HDRP Lit용이며 URP 구성과 구분하세요.',
    settings: config(channel('metallic'), channel('ao'), channel('const0'), channel('roughness', true)) }),
]);
export const MATERIAL_PACK_DEFAULTS = MATERIAL_PACK_PRESETS[0].settings;
function object(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw new TypeError(`${label}: 일반 객체가 필요합니다.`);
}
export function validateMaterialPacking(input = MATERIAL_PACK_DEFAULTS) {
  object(input, 'packing');
  if (Object.keys(input).some(key => !['version', 'channels'].includes(key)) || input.version !== PACKING_VERSION) throw new TypeError('지원하지 않는 패킹 버전/필드입니다.');
  object(input.channels, 'packing.channels');
  if (Object.keys(input.channels).length !== 4 || Object.keys(input.channels).some(key => !PACKING_CHANNELS.includes(key))) throw new TypeError('패킹에는 R/G/B/A 설정이 모두 필요합니다.');
  const channels = Object.fromEntries(PACKING_CHANNELS.map(key => {
    const entry = input.channels[key]; object(entry, `packing.${key}`);
    if (Object.keys(entry).some(name => !['source', 'invert'].includes(name)) || !sourceNames.includes(entry.source) || typeof entry.invert !== 'boolean') throw new TypeError(`${key.toUpperCase()} 패킹 소스/반전이 잘못되었습니다.`);
    return [key, channel(entry.source, entry.invert)];
  }));
  return Object.freeze({ version: PACKING_VERSION, channels: Object.freeze(channels) });
}
export const equalMaterialPacking = (a, b) => a.version === b.version && PACKING_CHANNELS.every(key => a.channels[key].source === b.channels[key].source && a.channels[key].invert === b.channels[key].invert);
export function packingPresetId(settings) {
  return MATERIAL_PACK_PRESETS.find(preset => equalMaterialPacking(preset.settings, settings))?.id || 'custom';
}
