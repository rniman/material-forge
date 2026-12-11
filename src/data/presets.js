import { DEFAULTS } from '../settings/defaults.js';

// Keep the project's seeds, compatibility mode and file options on every application.
const { seed, blend2Seed, generatorMode, resolution, textureName, ...recipeDefaults } = DEFAULTS;
const recipe = (name, settings) => ({ name, settings: { ...recipeDefaults, ...settings } });

export const BUILTIN_PRESETS = [
  {
    group: '영역·효과 마스크',
    recipes: [
      recipe('구름 농도', { noiseType: 'domainWarp', scale: 4, warpStrength: 3, gamma: 1.1, contrast: 1.8 }),
      recipe('중심 감쇠', { noiseType: 'gradientRadial', useFbm: false }),
      recipe('동심원 파동', { noiseType: 'concentric', scale: 8, useBlend: true, blend2Type: 'domainWarp', blend2Scale: 4, blendMode: 'overlay', contrast: 1.2 }),
      recipe('도트 스텐실', { noiseType: 'dots', scale: 8, patternDotSize: 0.32, useFbm: false }),
    ],
  },
  {
    group: '표면 디테일 마스크',
    recipes: [
      recipe('가는 균열', { noiseType: 'worley', scale: 14, worleyOutput: 'f2-f1', useFbm: false, seamless: true, gamma: 3, contrast: 2, brightness: 0.5, invert: true }),
      recipe('방향성 긁힘', { noiseType: 'scratches', scale: 5, patternAngle: 16, useFbm: false, gamma: 0.6, invert: true }),
      recipe('직물 짜임', { noiseType: 'weave', scale: 10, patternLineWidth: 0.35, useBlend: true, blend2Type: 'perlin', blend2Scale: 30, blendMode: 'softLight', blendOpacity: 0.4 }),
    ],
  },
  {
    group: '셰이더 입력',
    recipes: [
      recipe('물결 Normal', { noiseType: 'perlin', scale: 5, persistence: 0.4, lacunarity: 2.2, seamless: true, outputType: 'normal', normalStrength: 3, contrast: 0.9 }),
      recipe('디졸브 노이즈 4채널', { noiseType: 'perlin', scale: 5, octaves: 3, seamless: true, contrast: 1.8, channelMode: 'rgba' }),
    ],
  },
];
