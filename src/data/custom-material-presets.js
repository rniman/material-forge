import { validateCustomWorkspace } from '../settings/custom-material.js';
import { validateCustomProjectSettings } from '../settings/custom-project.js';

export const CUSTOM_PRESET_VERSION = 'mf-custom-examples-v1';
const example = (id, label, description, geometry, mapSettings) => Object.freeze({
  id, label, description, settings: validateCustomWorkspace({ geometry: { ...geometry, generatorMode: 'stable' }, mapSettings }),
});

// Complete normalized recipes: another preset's enabled filters/maps cannot leak in.
export const CUSTOM_MATERIAL_PRESETS = Object.freeze([
  example('stone', 'Stone (돌)', 'Worley와 Warp를 섞은 거친 돌 표면.', {
    seed: 612, noiseType: 'worley', scale: 7, worleyOutput: 'f2-f1', useFbm: true, octaves: 3,
    persistence: 0.45, useBlend: true, blend2Type: 'domainWarp', blend2Scale: 5, blend2Seed: 918,
    blendMode: 'lerp', blendOpacity: 0.22, warpStrength: 1.1, warpIterations: 2,
    brightness: 0.05, contrast: 1.5, gamma: 1.2, filterEnabled: true, filterBlurAmt: 1, filterSharpenAmt: 0.3,
  }, {
    lowColor: '#343c40', highColor: '#aaa998', roughness: 0.82, roughnessVariation: 0.14,
    roughnessScale: 18, roughnessHeightInfluence: -0.12, normalStrength: 3, aoIntensity: 2,
  }),
  example('concrete', 'Concrete (콘크리트)', '미세 노이즈를 섞은 회색 무광 표면.', {
    seed: 202, noiseType: 'domainWarp', scale: 5.5, octaves: 4, warpStrength: 0.65, warpIterations: 2,
    useBlend: true, blend2Type: 'value', blend2Scale: 36, blend2Seed: 960, blendMode: 'softLight', blendOpacity: 0.4,
    brightness: 0.02, contrast: 1.4, filterEnabled: true, filterSharpenAmt: 0.35,
  }, {
    lowColor: '#76746f', highColor: '#b6b2a6', roughness: 0.9, roughnessVariation: 0.08,
    roughnessScale: 28, normalStrength: 1.1, aoIntensity: 0.8,
  }),
  example('tile', 'Tile (타일)', 'Grid 줄눈과 매끄러운 밝은 타일.', {
    seed: 404, noiseType: 'grid', scale: 4, patternLineWidth: 0.055, useFbm: false,
    useBlend: true, blend2Type: 'value', blend2Scale: 12, blend2Seed: 405, blendMode: 'multiply', blendOpacity: 0.04,
    filterEnabled: true, filterBlurAmt: 1,
  }, {
    lowColor: '#575b5e', highColor: '#e3e0d6', roughness: 0.35, roughnessVariation: 0.02,
    roughnessScale: 12, roughnessHeightInfluence: -0.5, normalStrength: 2.5, aoIntensity: 1.8,
  }),
]);

export function applyCustomMaterialPreset(current, id) {
  const preset = CUSTOM_MATERIAL_PRESETS.find(item => item.id === id);
  if (!preset) throw new TypeError('지원하지 않는 커스텀 예제입니다.');
  const settings = validateCustomProjectSettings(current);
  return validateCustomProjectSettings({ ...preset.settings, output: settings.output });
}
