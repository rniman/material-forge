"""Independently decode baseline PNGs and build contact sheets; requires Pillow."""
import hashlib
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
folder = root / (sys.argv[1] if len(sys.argv) > 1 else 'validation/m0/reference')
report = json.loads((folder / 'report.json').read_text(encoding='utf-8'))
for entry in report['outputs']:
    with Image.open(folder / entry['filename']) as im:
        assert im.size == (entry['size'], entry['size']), entry['filename']
        assert im.mode == 'RGBA', entry['filename']
        assert hashlib.sha256(im.tobytes()).hexdigest() == entry['rgbaSha256'], entry['filename']

cases = ['perlin', 'domain-warp', 'worley', 'brick', 'layer-filter']
maps = ['height', 'normal', 'ao', 'curvature', 'edge', 'colorRamp', 'rgba', 'packed']
sheet = Image.new('RGB', (len(maps) * 160, len(cases) * 190), '#202530')
draw = ImageDraw.Draw(sheet)
for row, case in enumerate(cases):
    for col, kind in enumerate(maps):
        with Image.open(folder / f'{case}-256-{kind}.png') as im:
            # Show RGB data without alpha compositing so data alpha does not hide the image.
            sheet.paste(im.convert('RGB').resize((152, 152)), (col * 160, row * 190 + 30))
        draw.text((col * 160 + 2, row * 190 + 2), f'{case}\n{kind}', fill='white')
sheet.save(folder / 'contact-sheet.png')

tiles = cases + ['worley-fractional', 'brick-odd', 'grid-rotated', 'perlin-fractional']
sheet = Image.new('RGB', (3 * 520, 3 * 540), '#202530')
draw = ImageDraw.Draw(sheet)
for index, case in enumerate(tiles):
    x, y = (index % 3) * 520, (index // 3) * 540
    draw.text((x + 3, y + 3), case, fill='white')
    with Image.open(folder / f'{case}-256-height.png') as im:
        for dy in range(2):
            for dx in range(2):
                sheet.paste(im.convert('RGB'), (x + dx * 256, y + 24 + dy * 256))
sheet.save(folder / 'tiled-sheet.png')

resolution = []
for case in ['perlin', 'layer-filter']:
    for kind in ['height', 'normal', 'ao']:
        with Image.open(folder / f'{case}-256-{kind}.png') as im:
            low = list(im.getdata())
        for size in [512, 1024, 2048]:
            with Image.open(folder / f'{case}-{size}-{kind}.png') as im:
                stride = size // 256
                high = [im.getpixel((x * stride, y * stride)) for y in range(256) for x in range(256)]
            errors = [abs(a[ch]-b[ch]) for a,b in zip(low,high) for ch in range(3)]
            resolution.append(dict(case=case,kind=kind,size=size,meanAbsoluteByteError=sum(errors)/len(errors),maxByteError=max(errors)))
(folder / 'inspection.json').write_text(json.dumps({'pngDecodeChecks':len(report['outputs']), 'resolutionComparison':resolution},indent=2)+'\n',encoding='utf-8')
print(f"Decoded and verified {len(report['outputs'])} PNGs; contact sheets and resolution comparisons saved.")
