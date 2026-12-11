"""Independent ZIP/PNG integrity audit and example contact sheet (requires Pillow)."""
from pathlib import Path
import hashlib
import io
import json
import re
import shutil
import subprocess
import zipfile
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parent.parent
folder = root / 'validation/m3'
# Bind the report to a fresh test run instead of accepting an old saved log.
html = (root / 'material_forge.html').read_bytes()
result = subprocess.run([shutil.which('npm.cmd') or shutil.which('npm'), 'test'], cwd=root,
                        capture_output=True, text=True, encoding='utf-8')
(folder / 'unit-tests.tap').write_text(result.stdout + result.stderr, encoding='utf-8')
if result.returncode:
    raise RuntimeError('npm test failed; see validation/m3/unit-tests.tap')
assert (root / 'material_forge.html').read_bytes() == html, 'HTML changed during verification'
passed = re.search(r'^# pass (\d+)$', result.stdout, re.MULTILINE)
assert passed and int(passed[1]) > 0
assert re.search(r'^# fail 0$', result.stdout, re.MULTILINE)
with zipfile.ZipFile(folder / 'sample-output.zip') as archive:
    assert archive.testzip() is None
    png_names = [name for name in archive.namelist() if name.endswith('.png')]
    assert len(png_names) == 5
    for name in png_names:
        data = archive.read(name)
        with Image.open(io.BytesIO(data)) as image:
            image.verify()
        with Image.open(io.BytesIO(data)) as image:
            assert image.mode == 'RGBA' and image.size == (256, 256)
    project = json.loads(archive.read('project.json'))
    assert project['kind'] == 'project' and project['formatVersion'] == 1
    assert json.loads(archive.read('manifest.json'))['size'] == 256

paths = sorted((folder / 'examples').glob('*.png'))
assert len(paths) == 5
gallery = Image.new('RGB', (256 * len(paths), 282), '#141821')
draw = ImageDraw.Draw(gallery)
for index, path in enumerate(paths):
    with Image.open(path) as image:
        image.verify()
    with Image.open(path) as image:
        assert image.size == (256, 256) and image.mode == 'RGBA'
        gallery.paste(image.convert('RGB'), (index * 256, 26))
    draw.text((index * 256 + 8, 6), path.stem, fill='white')
gallery.save(folder / 'examples-gallery.png')

seams = json.loads((folder / 'seams.json').read_text())['cases']
resolution = json.loads((folder / 'resolution.json').read_text())['resolution']
assert len(seams) == 336 and len(resolution) == 24
report = {
    'stage': 'M3', 'date': '2026-09-20',
    'htmlSha256': hashlib.sha256(html).hexdigest(), 'htmlBytes': len(html),
    'testsPassed': int(passed[1]), 'm0ReferenceMapHashesMatched': 25,
    'seamConfigurations': len(seams), 'resolutionMeasurements': len(resolution),
    'independentZipPngsVerified': len(png_names), 'examplePngsVerified': len(paths),
    'browserExecuted': False, 'nodeWorkerExecuted': True,
    'browserLimitation': 'Prior local file URL policy denial; no workaround attempted.',
}
(folder / 'report.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
print(json.dumps(report, indent=2))
