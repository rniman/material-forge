import { stableKey } from '../core/cache.js';
import { BRICK_MAPS } from './brick-workspace.js';

export function materialSaveStatus(settings, { checkpointKey = null, checkpointSource = null } = {}) {
  if (checkpointKey === null) return { state: 'new', label: '프로젝트 저장 전', detail: '새로고침 전에 프로젝트 JSON을 저장하세요.' };
  const dirty = stableKey(settings) !== checkpointKey, opened = checkpointSource === 'open';
  return {
    state: dirty ? 'dirty' : 'clean',
    label: opened ? (dirty ? '파일을 연 뒤 변경됨' : '연 파일과 같음') : (dirty ? '저장 후 변경됨' : '저장 요청 후 변경 없음'),
    detail: opened ? '마지막으로 연 프로젝트 설정과 비교합니다.' : 'JSON 다운로드 요청 시점의 설정 기준입니다. 파일은 브라우저 다운로드 목록에서 확인하세요.',
  };
}

export const materialPreviewSettings = settings => ({ geometry: settings.geometry, mapSettings: settings.mapSettings });
const cloneJson = value => JSON.parse(JSON.stringify(value));

// Only complete maps matching the current settings may become a reference.
// Copy buffers so neither future generation nor a consumer can overwrite A.
export function captureMaterialReference(settings, result, kind) {
  if (!result || result.size !== 256 || result.kind !== kind || result.key !== JSON.stringify(materialPreviewSettings(settings))) {
    throw new Error('현재 설정의 256px 계산이 완료된 뒤 비교 기준을 보관하세요.');
  }
  const maps = {};
  for (const key of BRICK_MAPS) {
    const pixels = result.maps?.[key];
    if (!(pixels instanceof Uint8ClampedArray || pixels instanceof Uint8Array) || pixels.length !== 256 * 256 * 4) {
      throw new Error('비교 기준의 맵 5종을 확인할 수 없습니다. 재질 생성을 재시도하세요.');
    }
    maps[key] = new Uint8ClampedArray(pixels);
  }
  return { settings: cloneJson(settings), result: { ...result, maps, mapInfo: cloneJson(result.mapInfo) } };
}

// A project edit selects B immediately, before the React effect clears the key.
export function materialComparisonView(reference, referenceKey, settings, result) {
  const isReference = !!reference && referenceKey !== null && referenceKey === stableKey(settings);
  return { isReference, settings: isReference ? reference.settings : settings, result: isReference ? reference.result : result };
}
