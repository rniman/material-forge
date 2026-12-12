import { createCustomProject, parseCustomProject } from '../settings/custom-project.js';
import { BRICK_PROJECT_MAX_BYTES } from '../settings/brick-project.js';
import { fileStem } from './names.js';
import { downloadBytes } from './download.js';

export const customFileStem = output => fileStem({ textureName: output.name.trim() || 'material-forge-custom' });
export const customMapFilename = (settings, map) => `${customFileStem(settings.output)}_${map}_${settings.output.resolution}x${settings.output.resolution}_s${settings.geometry.seed}.png`;
export async function readCustomProjectFile(file) {
  if (file.size > BRICK_PROJECT_MAX_BYTES) throw new RangeError('재질 파일은 1MiB 이하여야 합니다.');
  return parseCustomProject(await file.text());
}
// v4 readers validate every geometry key and only know the version in the envelope.
export function serializeCustomProject(document) {
  const { settings } = document;
  const { generatorMode, ...geometry } = settings.geometry;
  const saved = generatorMode === 'stable' ? { ...document, settings: { ...settings, geometry } } : document;
  return JSON.stringify(saved, null, 2) + '\n';
}
export function downloadCustomProject(settings, environment = globalThis) {
  const document = createCustomProject(settings);
  downloadBytes(serializeCustomProject(document), `${customFileStem(document.settings.output)}-project.json`, 'application/json;charset=utf-8', environment);
}
export const CUSTOM_FILE_OPTIONS = Object.freeze({ createProject: createCustomProject, readProject: readCustomProjectFile, save: downloadCustomProject,
  pngKind: 'custom-material-png', zipKind: 'custom-material-zip' });
