import { createJobRunner } from '../src/worker/jobs.js';
import { MATERIAL_TYPES } from '../src/settings/material-types.js';
import { MATERIAL_PRESETS } from '../src/data/material-presets.js';
import { DEFAULTS } from '../src/settings/defaults.js';
import { BUILTIN_PRESETS } from '../src/data/presets.js';
import { encodePng } from '../src/output/png-bytes.js';

export function choiceThumbnails() {
  const size = 96, runner = createJobRunner(), choices = {};
  const save = (key, pixels) => {
    choices[key] = 'data:image/png;base64,' + Buffer.from(encodePng(pixels, size)).toString('base64');
  };
  for (const type of MATERIAL_TYPES) {
    const kind = type === 'brick' ? 'material-preview' : type + '-material-preview';
    for (const preset of [null, ...(MATERIAL_PRESETS[type] || [])]) {
      const settings = preset ? { geometry: preset.geometry, mapSettings: preset.mapSettings } : {};
      const { maps } = runner.run({ kind, settings, size });
      // A little directional shading helps distinguish relief in small swatches.
      const pixels = maps.baseColor.slice();
      for (let i = 0; i < pixels.length; i += 4) {
        const light = 1 + (maps.normal[i + 1] - maps.normal[i]) / 230;
        for (let c = 0; c < 3; c++) pixels[i + c] *= light * (0.45 + 0.55 * maps.ao[i] / 255);
      }
      save(preset?.name ?? type, pixels);
    }
  }
  for (const { recipes } of BUILTIN_PRESETS) for (const recipe of recipes) {
    const settings = { ...DEFAULTS, ...recipe.settings };
    const { pixels } = runner.run({ kind: 'preview', settings, size });
    for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
    save(recipe.name, pixels);
  }
  return choices;
}
