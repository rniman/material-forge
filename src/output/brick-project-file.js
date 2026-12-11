import { createBrickProject, parseBrickProject, BRICK_PROJECT_MAX_BYTES } from '../settings/brick-project.js';
import { fileStem } from './names.js';
import { downloadBytes } from './download.js';

export const brickFileStem = output => fileStem({ textureName: output.name.trim() || 'material-forge-brick' });
export const brickMapFilename = (settings, map) => `${brickFileStem(settings.output)}_${map}_${settings.output.resolution}x${settings.output.resolution}_s${settings.geometry.seed}.png`;

export async function readBrickProjectFile(file) {
  if (file.size > BRICK_PROJECT_MAX_BYTES) throw new RangeError('재질 파일은 1MiB 이하여야 합니다.');
  return parseBrickProject(await file.text());
}

export function downloadBrickProject(settings, environment = globalThis) {
  const document = createBrickProject(settings);
  downloadBytes(JSON.stringify(document, null, 2) + '\n', `${brickFileStem(document.settings.output)}-project.json`, 'application/json;charset=utf-8', environment);
}
