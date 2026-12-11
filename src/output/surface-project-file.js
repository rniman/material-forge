import { SURFACE_TYPES, createSurfaceProject, parseSurfaceProject } from '../settings/surface-material.js';
import { BRICK_PROJECT_MAX_BYTES } from '../settings/brick-project.js';
import { fileStem } from './names.js';
import { downloadBytes } from './download.js';

export const surfaceFileStem = (material, output) => fileStem({ textureName: output.name.trim() || `material-forge-${material}` });
export const surfaceMapFilename = (material, settings, map) => `${surfaceFileStem(material, settings.output)}_${map}_${settings.output.resolution}x${settings.output.resolution}_s${settings.geometry.seed}.png`;
export const SURFACE_FILE_OPTIONS = Object.freeze(Object.fromEntries(SURFACE_TYPES.map(material => [material, Object.freeze({
  createProject: settings => createSurfaceProject(material, settings),
  readProject: async file => {
    if (file.size > BRICK_PROJECT_MAX_BYTES) throw new RangeError('재질 파일은 1MiB 이하여야 합니다.');
    return parseSurfaceProject(material, await file.text());
  },
  save: (settings, environment = globalThis) => {
    const document = createSurfaceProject(material, settings);
    downloadBytes(JSON.stringify(document, null, 2) + '\n', `${surfaceFileStem(material, document.settings.output)}-project.json`, 'application/json;charset=utf-8', environment);
  },
  pngKind: `${material}-material-png`, zipKind: `${material}-material-zip`,
})])));
