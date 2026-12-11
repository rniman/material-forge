import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';

export function decodeRgbaPng(bytes) {
  const buffer = Buffer.from(bytes), chunks = [], size = buffer.readUInt32BE(16);
  assert.deepEqual([...buffer.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(buffer.readUInt32BE(20), size); assert.equal(buffer[24], 8); assert.equal(buffer[25], 6);
  for (let offset = 8; offset < buffer.length;) {
    const length = buffer.readUInt32BE(offset);
    if (buffer.toString('ascii', offset + 4, offset + 8) === 'IDAT') chunks.push(buffer.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  const rows = inflateSync(Buffer.concat(chunks)), pixels = new Uint8ClampedArray(size * size * 4);
  assert.equal(rows.length, size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    const offset = y * (size * 4 + 1); assert.equal(rows[offset], 0);
    pixels.set(rows.subarray(offset + 1, offset + 1 + size * 4), y * size * 4);
  }
  return { size, pixels };
}
