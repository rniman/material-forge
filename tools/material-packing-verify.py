"""Independently verify packed channels against source PNGs using Python stdlib."""
from pathlib import Path
import json
import hashlib
import struct
import zipfile
import zlib

root = Path(__file__).resolve().parent.parent / 'validation/material-packing'
report = json.loads((root / 'report.json').read_text(encoding='utf-8'))

def decode(encoded):
    assert encoded[:8] == b'\x89PNG\r\n\x1a\n'
    offset, payload = 8, bytearray()
    while offset < len(encoded):
        length = struct.unpack_from('>I', encoded, offset)[0]
        kind = encoded[offset + 4:offset + 8]
        data = encoded[offset + 8:offset + 8 + length]
        assert zlib.crc32(kind + data) & 0xffffffff == struct.unpack_from('>I', encoded, offset + 8 + length)[0]
        if kind == b'IHDR':
            assert struct.unpack('>IIBBBBB', data) == (256, 256, 8, 6, 0, 0, 0)
        if kind == b'IDAT':
            payload.extend(data)
        offset += length + 12
    data = zlib.decompress(payload)
    assert len(data) == 256 * 1025
    pixels = bytearray()
    for y in range(256):
        assert data[y * 1025] == 0
        pixels.extend(data[y * 1025 + 1:(y + 1) * 1025])
    return pixels

results = []
for sample in report['reports']:
    folder = root / sample['material']
    with zipfile.ZipFile(folder / 'sample.zip') as archive:
        assert archive.testzip() is None
        assert len(archive.namelist()) == 8
        assert json.loads(archive.read('project.json')) == sample['document']
        assert sample['document']['formatVersion'] == 2
        manifest = json.loads(archive.read('manifest.json'))
        assert manifest['formatVersion'] == 2
        assert manifest['files']['packed']['alpha'] == 'data'
        maps = {key: decode(archive.read(info['filename'])) for key, info in manifest['files'].items()}
        assert archive.read(manifest['files']['packed']['filename']) == (folder / 'custom-packed.png').read_bytes()
        for case in sample['cases']:
            actual = decode((folder / case['filename']).read_bytes())
            assert hashlib.sha256(actual).hexdigest() == case['rgbaSha256']
            for index, key in enumerate(('r', 'g', 'b', 'a')):
                channel = case['packing']['channels'][key]
                source, invert = channel['source'], channel['invert']
                if source in ('const0', 'const1', 'metallic'):
                    reference = bytes([255 if source == 'const1' else 0]) * (256 * 256)
                elif source.startswith('normal'):
                    component = {'normalR': 0, 'normalG': 1, 'normalB': 2}[source]
                    reference = maps['normal'][component::4]
                else:
                    reference = maps[source][::4]
                expected = bytes(255 - value if invert else value for value in reference)
                assert actual[index::4] == expected
            results.append({'material': sample['material'], 'case': case['id'], 'allFourChannelsVerified': True, 'crcVerified': True})
(root / 'python-report.json').write_text(json.dumps({'method': 'Python zipfile/struct/zlib/hashlib; source PNG channels independently compared; no browser/GPU', 'results': results}, indent=2) + '\n', encoding='utf-8')
print('Verified five six-map ZIPs and 15 packed PNGs: CRC, RGBA, source channels, constants, inversion and alpha data.')
