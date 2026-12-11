"""Independently verify the generated sample archive/PNGs using Python's stdlib."""
import hashlib
import json
from pathlib import Path
import struct
import sys
import zipfile
import zlib

folder = Path(__file__).resolve().parents[1] / 'validation' / 'm4-output'
node_report = json.loads((folder / 'report.json').read_text(encoding='utf-8'))
checks = []
with zipfile.ZipFile(folder / 'sample.zip') as archive:
    assert archive.testzip() is None, 'ZIP CRC failure'
    names = archive.namelist()
    assert len(names) == 7 and all('/' not in name and '\\' not in name for name in names)
    project = json.loads(archive.read('project.json'))
    assert project == node_report['document']
    manifest = json.loads(archive.read('manifest.json'))
    for expected in node_report['pngs']:
        data = archive.read(expected['filename'])
        assert data[:8] == b'\x89PNG\r\n\x1a\n'
        offset, compressed, ended = 8, [], False
        while offset < len(data):
            length = struct.unpack_from('>I', data, offset)[0]
            kind = data[offset + 4:offset + 8]
            payload = data[offset + 8:offset + 8 + length]
            crc = struct.unpack_from('>I', data, offset + 8 + length)[0]
            assert crc == zlib.crc32(kind + payload) & 0xffffffff
            if kind == b'IHDR':
                width, height, depth, color_type, compression, filtering, interlace = struct.unpack('>IIBBBBB', payload)
                assert (width, height, depth, color_type, compression, filtering, interlace) == (256, 256, 8, 6, 0, 0, 0)
            if kind == b'IDAT':
                compressed.append(payload)
            if kind == b'IEND':
                ended = True
            offset += length + 12
        assert ended and offset == len(data)
        rows = zlib.decompress(b''.join(compressed))
        stride = width * 4 + 1
        assert len(rows) == height * stride
        pixels = bytearray()
        for y in range(height):
            assert rows[y * stride] == 0
            pixels.extend(rows[y * stride + 1:(y + 1) * stride])
        assert all(alpha == 255 for alpha in pixels[3::4])
        digest = hashlib.sha256(pixels).hexdigest()
        assert digest == expected['rgbaSha256']
        assert data == (folder / (expected['map'] + '.png')).read_bytes()
        assert manifest['files'][expected['map']]['filename'] == expected['filename']
        checks.append({'map': expected['map'], 'size': width, 'rgbaSha256': digest, 'pngCrcVerified': True})

result = {'python': sys.version, 'zipCrcVerified': True, 'projectMatches': True, 'pngs': checks}
(folder / 'python-report.json').write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
print('Verified ZIP CRC, project JSON and five RGBA PNGs with Python zipfile/struct/zlib.')
