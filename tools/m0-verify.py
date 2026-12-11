"""Read-only audit of M0 artifacts; optionally compare an independently regenerated run."""
import hashlib
import json
import math
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'validation/m0'


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def expected_outputs():
    names = set()
    for case in ['perlin', 'domain-warp', 'worley', 'brick', 'layer-filter']:
        for size in [256, 512, 1024, 2048]:
            kinds = ['height']
            if size == 256:
                kinds += ['normal', 'ao', 'curvature', 'edge', 'colorRamp']
                kinds += [f'{kind}-inverted' for kind in ['height', 'normal', 'ao', 'curvature', 'edge', 'colorRamp']]
                kinds += ['rgba', 'rgba-inverted', 'packed']
            elif case in ['perlin', 'layer-filter']:
                kinds += ['normal', 'ao']
            names.update(f'{case}-{size}-{kind}.png' for kind in kinds)
    return names


def audit(folder):
    report = json.loads((folder / 'report.json').read_text(encoding='utf-8'))
    require(report['fixtureSha256'] == sha((BASE / 'cases.json').read_bytes()), 'Fixture hash changed')
    names = [entry['filename'] for entry in report['outputs']]
    require(len(names) == len(set(names)), 'Duplicate output names')
    require(set(names) == expected_outputs(), 'Missing or unexpected output coverage')
    for entry in report['outputs']:
        file = folder / entry['filename']
        require(file.parent == folder, 'Unexpected output path')
        data = file.read_bytes()
        require(len(data) == entry['bytes'], f'File length mismatch: {file.name}')
        require(sha(data) == entry['pngSha256'], f'PNG hash mismatch: {file.name}')
        with Image.open(file) as im:
            im.verify()  # Includes PNG chunk integrity checks.
        with Image.open(file) as im:
            require(im.mode == 'RGBA', f'Wrong mode: {file.name}')
            require(im.size == (entry['size'], entry['size']), f'Wrong dimensions: {file.name}')
            require(sha(im.tobytes()) == entry['rgbaSha256'], f'Pixel hash mismatch: {file.name}')
        require(len(entry['renderMs']) == 2 and all(math.isfinite(v) and v >= 0 for v in entry['renderMs']), 'Invalid timing')
    checks = report['checks']
    require(len(checks) == 276, 'Incomplete check collection')
    require(len({c['name'] for c in checks}) == len(checks), 'Duplicate check names')
    require(sum(c['name'].endswith(': repeat') for c in checks) == 102, 'Incomplete repeat checks')
    failures = [c for c in checks if not c['pass']]
    require(all(c.get('knownIssue') for c in failures), 'Unexpected semantic failure')
    expected_summary = dict(outputs=102, passed=len(checks)-len(failures), failed=len(failures))
    require(report['summary'] == expected_summary, 'Summary does not match results')
    require(len(report['heights']) == 20 and len(report['seams']) == 9, 'Incomplete height/seam coverage')
    for entry in report['heights']:
        require(entry['nonFinite'] == 0 and 0 <= entry['min'] <= entry['max'] <= 1, 'Invalid height range')
    return report


reference = audit(BASE / 'reference')
result = {'referenceOutputsVerified': 102, 'sourceMatchesReference': sha((ROOT / 'material_forge.html').read_bytes()) == reference['sourceSha256'],
          'referenceKnownFailures': [c['name'] for c in reference['checks'] if not c['pass']]}
if len(sys.argv) > 1:
    folder = (ROOT / sys.argv[1]).resolve()
    candidate = audit(folder)
    before = {e['filename']: e['rgbaSha256'] for e in reference['outputs']}
    differences = [e['filename'] for e in candidate['outputs'] if e['rgbaSha256'] != before[e['filename']]]
    comparison = json.loads((folder / 'comparison.json').read_text(encoding='utf-8'))
    require(comparison['differences'] == differences and comparison['missing'] == [], 'Comparison report mismatch')
    result.update(candidateOutputsVerified=102, pixelDifferences=differences,
                  sameCheckResults=candidate['checks'] == reference['checks'],
                  sameHeightAndSeamResults=candidate['heights'] == reference['heights'] and candidate['seams'] == reference['seams'])
    require(not differences, 'Regenerated pixels differ from baseline')
    require(result['sameCheckResults'] and result['sameHeightAndSeamResults'], 'Check or diagnostic results changed')
print(json.dumps(result, indent=2))
