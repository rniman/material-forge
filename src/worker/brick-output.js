import { zipSync, strToU8 } from 'fflate';
import { validateBrickProject } from '../settings/brick-project.js';
import { BRICK_MAPS } from '../settings/brick-workspace.js';
import { generateBrickMaterial } from '../core/materials/brick-maps.js';
import { encodePng } from '../output/png-bytes.js';
import { brickFileStem, brickMapFilename } from '../output/brick-project-file.js';
import { validateCustomProject } from '../settings/custom-project.js';
import { generateCustomMaterial } from '../core/materials/custom.js';
import { customFileStem, customMapFilename, serializeCustomProject } from '../output/custom-project-file.js';
import { isSurfaceMaterial, validateSurfaceProject } from '../settings/surface-material.js';
import { generateSurfaceMaterial } from '../core/materials/surface.js';
import { surfaceFileStem, surfaceMapFilename } from '../output/surface-project-file.js';
import { MATERIAL_OUTPUT_MAPS } from '../settings/material-packing.js';
import { packMaterialMaps, materialPackingInfo, materialOutputDependencies } from '../core/materials/packing.js';

export function runBrickExport(job, progress = () => {}, custom = false, material = custom ? 'custom' : 'brick') {
  const surface = isSurfaceMaterial(material);
  const pngKind = surface ? `${material}-material-png` : custom ? 'custom-material-png' : 'material-png', zipKind = surface ? `${material}-material-zip` : custom ? 'custom-material-zip' : 'material-zip';
  if (![pngKind, zipKind].includes(job.kind)) throw new TypeError('지원하지 않는 재질 출력 작업입니다.');
  // Validate/copy the whole snapshot before callbacks or computation can intervene.
  const document = surface ? validateSurfaceProject(material, job.document) : (custom ? validateCustomProject : validateBrickProject)(job.document), settings = document.settings;
  const filenameFor = map => surface ? surfaceMapFilename(material, settings, map) : (custom ? customMapFilename : brickMapFilename)(settings, map);
  const stem = surface ? surfaceFileStem(material, settings.output) : (custom ? customFileStem : brickFileStem)(settings.output);
  const selected = job.kind === pngKind ? [job.map] : settings.output.maps;
  if (!selected.length || selected.some(map => !MATERIAL_OUTPUT_MAPS.includes(map))) throw new TypeError('출력할 재질 맵을 선택하세요.');
  const size = settings.output.resolution, total = selected.length + 2;
  const required = materialOutputDependencies(selected, settings.output.packing);
  progress({ stage: required.length ? `${material} · ${required.join(', ')} 계산` : '상수 채널 패킹', done: 0, total });
  const { maps, mapInfo } = !required.length ? { maps: {}, mapInfo: {} }
    : surface ? generateSurfaceMaterial(material, settings.geometry, size, settings.mapSettings, required)
    : (custom ? generateCustomMaterial : generateBrickMaterial)(settings.geometry, size, settings.mapSettings, required);
  const descriptionsInfo = { ...mapInfo };
  if (selected.includes('packed')) {
    maps.packed = packMaterialMaps(maps, size, settings.output.packing);
    descriptionsInfo.packed = materialPackingInfo(settings.output.packing, mapInfo.normal);
  }
  for (const map of BRICK_MAPS) if (!selected.includes(map)) delete maps[map];
  const files = {}, descriptions = {};
  let png;
  for (const [index, map] of selected.entries()) {
    progress({ stage: `${map} PNG 인코딩`, done: index + 1, total });
    const filename = filenameFor(map), bytes = encodePng(maps[map], size);
    delete maps[map];
    if (job.kind === pngKind) png = { kind: 'download', bytes, filename, type: 'image/png' };
    else files[filename] = bytes;
    descriptions[map] = { filename, ...descriptionsInfo[map], channels: 'RGBA8', alpha: map === 'packed' ? 'data' : 255 };
  }
  if (png) {
    progress({ stage: 'PNG 준비 완료', done: total, total });
    return png;
  }
  files['project.json'] = strToU8(custom ? serializeCustomProject(document) : JSON.stringify(document, null, 2) + '\n');
  files['manifest.json'] = strToU8(JSON.stringify({
    format: 'material-forge-material-manifest', formatVersion: 2, material: document.material,
    generatorVersion: document.generatorVersion, geometryVersion: document.geometryVersion,
    size, maps: selected, files: descriptions, metallic: 0,
    notes: 'Base Color는 sRGB, 나머지는 선형 데이터입니다. AO는 높이 기반 추정치입니다. Normal을 포함했다면 files.normal에서 방향을 확인하세요. PNG에 색 공간 프로필을 넣지 않으므로 가져오기 설정을 맞추세요.',
  }, null, 2) + '\n');
  progress({ stage: 'ZIP 묶기', done: selected.length + 1, total });
  const bytes = zipSync(files, { level: 0, mtime: new Date(2000, 0, 1) });
  progress({ stage: 'ZIP 준비 완료', done: total, total });
  return { kind: 'download', bytes, filename: `${stem}_${size}x${size}_s${settings.geometry.seed}.zip`, type: 'application/zip' };
}
