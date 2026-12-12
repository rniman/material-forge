import {
  BRICK_PROJECT_DEFAULTS,
  validateBrickProjectSettings,
  equalBrickProjectSettings,
} from '../settings/brick-project.js';
import {
  CUSTOM_PROJECT_DEFAULTS,
  validateCustomProjectSettings,
  equalCustomProjectSettings,
} from '../settings/custom-project.js';
import { CUSTOM_FILE_OPTIONS } from '../output/custom-project-file.js';
import {
  SURFACE_DEFINITIONS,
  validateSurfaceProjectSettings,
  equalSurfaceSettings,
} from '../settings/surface-material.js';
import { SURFACE_FILE_OPTIONS } from '../output/surface-project-file.js';

// Stable file options keep each generator's file session alive across renders.
const surfaces = Object.fromEntries(
  Object.entries(SURFACE_DEFINITIONS).map(([type, definition]) => [
    type,
    {
      title: definition.title,
      defaults: definition.defaults,
      validate: (input) => validateSurfaceProjectSettings(type, input),
      equal: equalSurfaceSettings,
      previewKind: type + '-material-preview',
      fileOptions: SURFACE_FILE_OPTIONS[type],
      surface: true,
    },
  ]),
);

export const MATERIAL_WORKSPACES = Object.freeze({
  brick: {
    title: '벽돌',
    defaults: BRICK_PROJECT_DEFAULTS,
    validate: validateBrickProjectSettings,
    equal: equalBrickProjectSettings,
    previewKind: 'material-preview',
    fileOptions: { pngKind: 'material-png', zipKind: 'material-zip' },
  },
  ...surfaces,
  custom: {
    title: '커스텀',
    defaults: CUSTOM_PROJECT_DEFAULTS,
    validate: validateCustomProjectSettings,
    equal: equalCustomProjectSettings,
    previewKind: 'custom-material-preview',
    fileOptions: CUSTOM_FILE_OPTIONS,
  },
});
