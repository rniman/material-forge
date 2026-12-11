import { validateMaterialPacking, PACKING_CHANNELS } from '../../settings/material-packing.js';

const sourceMap = source => source.startsWith('normal') ? ['normal', { normalR: 0, normalG: 1, normalB: 2 }[source]] : [source, 0];
const isConstant = source => ['metallic', 'const0', 'const1'].includes(source);

export function materialOutputDependencies(selected, packing) {
  const maps = new Set(selected);
  if (maps.delete('packed')) {
    for (const { source } of Object.values(packing.channels)) {
      if (!isConstant(source)) maps.add(sourceMap(source)[0]);
    }
  }
  return [...maps];
}

export function packMaterialMaps(maps, size, input) {
  if (!Number.isInteger(size) || size < 1 || size > 2048) throw new RangeError('패킹 해상도는 1~2048 정수여야 합니다.');
  const settings = validateMaterialPacking(input), length = size * size * 4;
  const descriptors = PACKING_CHANNELS.map(key => {
    const entry = settings.channels[key];
    if (isConstant(entry.source)) return { ...entry, value: entry.source === 'const1' ? 255 : 0 };
    const [map, component] = sourceMap(entry.source), pixels = maps?.[map];
    if (!(pixels instanceof Uint8Array || pixels instanceof Uint8ClampedArray) || pixels.length !== length) throw new TypeError(`패킹 소스 ${map}의 RGBA 크기가 잘못되었습니다.`);
    return { ...entry, pixels, component };
  });
  const packed = new Uint8ClampedArray(length);
  for (let offset = 0; offset < length; offset += 4) for (let c = 0; c < 4; c++) {
    const entry = descriptors[c], value = entry.pixels ? entry.pixels[offset + entry.component] : entry.value;
    packed[offset + c] = entry.invert ? 255 - value : value;
  }
  return packed;
}

// Alpha is data, never preview transparency. Inspection never changes export bytes.
export function packedPreviewPixels(pixels, channel = 'rgb') {
  if (!(pixels instanceof Uint8Array || pixels instanceof Uint8ClampedArray) || pixels.length % 4 || !['rgb', ...PACKING_CHANNELS].includes(channel)) throw new TypeError('패킹 미리보기 채널/데이터가 잘못되었습니다.');
  const result = new Uint8ClampedArray(pixels.length), index = PACKING_CHANNELS.indexOf(channel);
  for (let offset = 0; offset < pixels.length; offset += 4) {
    if (index < 0) result.set(pixels.subarray(offset, offset + 3), offset);
    else result[offset] = result[offset + 1] = result[offset + 2] = pixels[offset + index];
    result[offset + 3] = 255;
  }
  return result;
}
export function materialPackingInfo(input, normalInfo) {
  const settings = validateMaterialPacking(input);
  return { colorSpace: 'linear', meaning: 'four independent scalar data channels; alpha is data, not transparency', packingVersion: settings.version,
    channelLayout: Object.fromEntries(PACKING_CHANNELS.map(key => {
      const entry = settings.channels[key];
      const constant = ['const0', 'const1', 'metallic'].includes(entry.source) ? Number(entry.source === 'const1') : undefined;
      return [key, { ...entry, ...(constant === undefined ? {} : { constantValue: entry.invert ? 1 - constant : constant }),
        ...(entry.source.startsWith('normal') ? { sourceNormalAxes: { positiveX: normalInfo.positiveX, positiveY: normalInfo.positiveY, positiveZ: normalInfo.positiveZ } } : {}) }];
    })) };
}
