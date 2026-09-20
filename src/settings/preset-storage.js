import { PRESET_STORAGE_KEY, validateSettings } from './schema.js';

export function readPresets(storage) {
  const raw = storage.getItem(PRESET_STORAGE_KEY);
  const value = raw === null ? {} : JSON.parse(raw);
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('프리셋 저장소 형식이 잘못되었습니다. 원본 데이터는 유지됩니다.');
  // Keep legacy entries intact; validate an entry only when it is applied.
  return value;
}

export function writePresets(storage, presets) {
  storage.setItem(PRESET_STORAGE_KEY, JSON.stringify(presets));
}

export function presetSettings(settings) {
  const clean = validateSettings(settings, { partial: true });
  // A reusable recipe should not rename a project or change its export size.
  const { textureName, resolution, ...recipe } = clean;
  return recipe;
}
