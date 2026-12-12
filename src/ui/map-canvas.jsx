import React, { useEffect, useRef } from 'react';
import { packMaterialMaps, packedPreviewPixels } from '../core/materials/packing.js';

export function MapCanvas({ result, map, packing, channel = 'rgb', tiled = false, label, onError }) {
  const canvas = useRef(null);
  useEffect(() => {
    if (!canvas.current || !result) return;
    try {
      const { maps, size } = result;
      const count = tiled ? 2 : 1;
      const node = canvas.current;
      node.width = node.height = size * count;
      const context = node.getContext('2d');
      if (!context) throw new Error('Canvas 2D를 사용할 수 없습니다.');
      const pixels = map === 'packed' ? packedPreviewPixels(packMaterialMaps(maps, size, packing), channel) : maps[map];
      const frame = new ImageData(pixels, size, size);
      for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) context.putImageData(frame, x * size, y * size);
      onError?.('');
    } catch (error) {
      onError?.('미리보기 표시 실패 · ' + error.message);
    }
  }, [result, map, packing, channel, tiled, onError]);
  return <canvas ref={canvas} className={label ? 'preview-image' : 'map-swatch'}
    aria-hidden={!label || undefined} aria-label={label}>{label}</canvas>;
}
