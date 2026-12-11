"""Verify the three dedicated samples with Python standard-library ZIP/PNG CRCs."""
from pathlib import Path
import hashlib
import json
import struct
import zipfile
import zlib

root = Path(__file__).resolve().parent.parent / 'validation/dedicated-materials'
results = []
for material in ('stone', 'concrete', 'tile'):
    folder = root / material
    report = json.loads((folder / 'report.json').read_text(encoding='utf-8'))
    maps = []
    with zipfile.ZipFile(folder / 'sample.zip') as archive:
        assert archive.testzip() is None
        assert len(archive.namelist()) == 7
        assert json.loads(archive.read('project.json')) == report['document']
        manifest = json.loads(archive.read('manifest.json'))
        assert manifest['material'] == material
        for reference in report['maps']:
            name = reference['map']
            encoded = archive.read(manifest['files'][name]['filename'])
            assert encoded == (folder / f'{name}.png').read_bytes()
            assert encoded[:8] == b'\x89PNG\r\n\x1a\n'
            offset, payload = 8, bytearray()
            while offset < len(encoded):
                length = struct.unpack_from('>I', encoded, offset)[0]
                kind = encoded[offset + 4:offset + 8]
                data = encoded[offset + 8:offset + 8 + length]
                checksum = struct.unpack_from('>I', encoded, offset + 8 + length)[0]
                assert zlib.crc32(kind + data) & 0xffffffff == checksum
                if kind == b'IHDR':
                    assert struct.unpack('>IIBBBBB', data) == (256, 256, 8, 6, 0, 0, 0)
                if kind == b'IDAT':
                    payload.extend(data)
                offset += length + 12
            scanlines = zlib.decompress(payload)
            assert len(scanlines) == 256 * 1025
            pixels = bytearray()
            for y in range(256):
                assert scanlines[y * 1025] == 0
                pixels.extend(scanlines[y * 1025 + 1:(y + 1) * 1025])
            assert all(alpha == 255 for alpha in pixels[3::4])
            digest = hashlib.sha256(pixels).hexdigest()
            assert digest == reference['rgbaSha256']
            maps.append({'map': name, 'rgbaSha256': digest, 'pngCrcVerified': True, 'alpha255': True})
    results.append({'material': material, 'zipCrcVerified': True, 'maps': maps})
(root / 'python-report.json').write_text(json.dumps({'method': 'Python zipfile/struct/zlib/hashlib; no browser/GPU', 'results': results}, indent=2) + '\n', encoding='utf-8')
print('Verified three ZIPs and all 15 PNG CRCs, dimensions, RGBA, alpha and hashes.')
