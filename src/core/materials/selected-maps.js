import { computeNormalMap, computeAO } from '../maps.js';
import { grayscaleToPixels } from '../render.js';

export function needsHeight(maps, settings) {
  return maps.includes('height')
    || (maps.includes('normal') && settings.normalStrength !== 0)
    || (maps.includes('ao') && settings.aoIntensity !== 0);
}

// Evaluate only requested outputs. Height, Normal and AO share the same Float32 samples.
export function renderMaterialMaps(requested, size, settings, seamless, height, baseColor, roughness) {
  const maps = {};
  const step = size / 256;
  for (const map of requested) {
    switch (map) {
      case 'baseColor':
        maps.baseColor = baseColor();
        break;
      case 'height':
        maps.height = grayscaleToPixels(height, size, false);
        break;
      case 'normal':
        if (settings.normalStrength === 0) {
          const pixels = new Uint8ClampedArray(size * size * 4).fill(255);
          // The existing normal encoder floors a zero tangent component to 127.
          for (let i = 0; i < pixels.length; i += 4) pixels[i] = pixels[i + 1] = 127;
          maps.normal = pixels;
        } else {
          maps.normal = computeNormalMap(height, size, settings.normalStrength, seamless, step, settings.normalY === 'up' ? -1 : 1);
        }
        break;
      case 'roughness':
        maps.roughness = roughness();
        break;
      case 'ao':
        maps.ao = settings.aoIntensity === 0
          ? new Uint8ClampedArray(size * size * 4).fill(255)
          : grayscaleToPixels(computeAO(height, size, settings.aoRadius, settings.aoIntensity, seamless, step), size, false);
        break;
      default:
        throw new TypeError(`지원하지 않는 재질 맵: ${map}`);
    }
  }
  return maps;
}
