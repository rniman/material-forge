"""One-time, guarded extraction of the M0 source. Not part of the build."""
from pathlib import Path
import re
import hashlib

root = Path(__file__).resolve().parents[1]
raw = (root / 'noise_forge.html').read_bytes()
assert hashlib.sha256(raw).hexdigest() == 'fc83fe76a8c9ab7dce5f7da8f2ece2e2a99a1147b1c86e88fd287d2939c0142b'
html = raw.decode('utf-8').replace('\r\n', '\n')
assert not (root / 'src').exists(), 'Refusing to overwrite split sources'
(root / 'validation/m0/source.html').write_bytes(raw)


def part(start, end):
    return html[html.index(start):html.index(end, html.index(start))].strip() + '\n'


def write(name, text):
    dest = root / 'src' / name
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(text.strip() + '\n', encoding='utf-8', newline='\n')


def module(name, start, end, imports=''):
    text = part(start, end)
    # Keep arithmetic and function bodies unchanged; remove only trailing section headings.
    text = re.sub(r'\n// =+\n//[^\n]*\n(?:// =+\n)?\s*$', '\n', text)
    exports = re.findall(r'^(?:const|function)\s+(\w+)', text, re.M)
    write(name, imports + '\n' + text + '\nexport { ' + ', '.join(exports) + ' };')
    return exports


module('core/math.js', 'const fade =', 'function perlin2D')
noise = module('core/noise.js', 'function perlin2D', 'function smoothEdge',
    "import { fade, lerp, grad2D, grad4D, torusCoords } from './math.js';")
patterns = module('core/patterns.js', 'function smoothEdge', 'function sampleNoiseAt',
    "import { clamp01, lerp, TWO_PI } from './math.js';\nimport { hash2f } from './noise.js';")
module('core/generate.js', 'function sampleNoiseAt', 'const BLEND_FN=',
    "import { clamp01, getPermTable, torusCoords } from './math.js';\n"
    + 'import { ' + ', '.join(noise) + " } from './noise.js';\n"
    + 'import { ' + ', '.join(patterns) + " } from './patterns.js';")
module('core/filters.js', 'const BLEND_FN=', 'function computeNormalMap',
    "import { clamp01, lerp } from './math.js';")
module('core/maps.js', 'function computeNormalMap', 'const RAMP_PRESETS=',
    "import { clamp01 } from './math.js';\nimport { borderSample } from './filters.js';")
module('data/ramps.js', 'const RAMP_PRESETS=', 'function sampleRamp')
module('core/color.js', 'function sampleRamp', 'function grayscaleToPixels',
    "import { clamp01, lerp } from './math.js';")
module('core/render.js', 'function grayscaleToPixels', 'const FONT=',
    "import { generateHeightMap } from './generate.js';\n"
    "import { blendLayers, applyLevels, applyFilters } from './filters.js';\n"
    "import { computeNormalMap, computeAO, computeCurvature, computeEdge } from './maps.js';\n"
    "import { applyColorRamp } from './color.js';\nimport { RAMP_PRESETS } from '../data/ramps.js';")
module('settings/defaults.js', 'const DEFAULTS=', 'const BLEND_MODE_OPTIONS=')
module('data/presets.js', 'const BUILTIN_PRESETS=', 'const DEFAULTS=')
options = part('const NOISE_GROUPS=', 'const BUILTIN_PRESETS=') + part('const BLEND_MODE_OPTIONS=', 'const inputStyle=')
write('data/options.js', options + '\nexport { NOISE_GROUPS, BLEND_MODE_OPTIONS, PACK_PRESETS };')
theme = part('const FONT=', 'const NOISE_GROUPS=') + part('const inputStyle=', 'function Slider')
write('ui/theme.js', theme + '\nexport { FONT, C, OUTPUT_COLORS, inputStyle, smallBtnStyle };')
module('ui/controls.jsx', 'function Slider', 'function useDebouncedValue',
    "import React from 'react';\nimport { FONT, C, OUTPUT_COLORS, inputStyle, smallBtnStyle } from './theme.js';\nimport { RAMP_PRESETS } from '../data/ramps.js';")
module('ui/hooks.js', 'function useDebouncedValue', 'const PREVIEW=',
    "import { useEffect, useState } from 'react';")

# Move the existing state-to-generator projection verbatim into a pure module.
settings_names = re.findall(r'^\s*const\[(\w+),set\w+\]=useState\(D\.', html, re.M)
expression = part('  const allParams=useMemo(()=>({', '  const debouncedParams=')
body = expression[expression.index('({') + 1:expression.index('}),[') + 1]
projection = 'export function toRenderParams(settings) {\n  const {' + ','.join(settings_names) + '} = settings;\n'
projection += part('  const packChannels=useMemo(()=>[', '  const allParams=useMemo')
projection = projection.replace('const packChannels=useMemo(()=>[', 'const packChannels=[').replace('],[packR,packG,packB,packA,packInvR,packInvG,packInvB,packInvA]);', '];')
projection += '  return ' + body + ';\n}\n'
write('settings/render-params.js', projection)

app = part('const PREVIEW=', 'ReactDOM.createRoot')
get_settings = part('  const getCurrentSettings=', '  const applyPreset=')
app = app.replace(get_settings, '')  # Leading indentation is retained by part stripping; replace below if needed.
app = app.replace('  ' + get_settings, '')
app = app.replace('  const allParams=useMemo(()=>(' + body + ')', '  ' + get_settings + '\n  const allParams=useMemo(()=>toRenderParams(getCurrentSettings())')

# Export helpers keep the original output naming and download paths.
filename = part('  const buildFilename=', '  const exportSingleMap=')
single = part('  const exportSingleMap=', '  const handleExport=')
write('output/png.js', "import { renderOutput } from '../core/render.js';\n"
    + 'export function createSingleMapExporter({textureName, noiseType, seed}) {\n'
    + filename + '\n' + single + '\nreturn exportSingleMap;\n}\n')
start = app.index('  const buildFilename=')
end = app.index('  const handleExport=', start)
app = app[:start] + '  const exportSingleMap=createSingleMapExporter({textureName,noiseType,seed});\n\n' + app[end:]
imports = """import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { DEFAULTS } from '../settings/defaults.js';
import { toRenderParams } from '../settings/render-params.js';
import { BUILTIN_PRESETS } from '../data/presets.js';
import { NOISE_GROUPS, BLEND_MODE_OPTIONS, PACK_PRESETS } from '../data/options.js';
import { renderOutput, renderChannelPacked } from '../core/render.js';
import { createSingleMapExporter } from '../output/png.js';
import { FONT, C, OUTPUT_COLORS, inputStyle, smallBtnStyle } from './theme.js';
import { Slider, Select, GroupedSelect, Toggle, SectionHeader, SeedInput, OutputButton, Tag, RampPreview, ResetBtn } from './controls.jsx';
import { useDebouncedValue } from './hooks.js';
"""
write('ui/app.jsx', imports + app + '\nexport { NoiseForgeFinal };')
write('main.jsx', "import React from 'react';\nimport { createRoot } from 'react-dom/client';\nimport { NoiseForgeFinal } from './ui/app.jsx';\n\ncreateRoot(document.getElementById('root')).render(<NoiseForgeFinal />);")
write('styles.css', re.search(r'<style>(.*?)</style>', html, re.S).group(1))
write('index.html', '''<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Material Forge - Procedural Texture &amp; Material Tool</title>
    <style>/* MATERIAL_FORGE_CSS */</style>
  </head>
  <body>
    <div id="root"></div>
    <noscript>Material Forge requires JavaScript to generate textures.</noscript>
    <!-- MATERIAL_FORGE_LICENSES -->
    <script>/* MATERIAL_FORGE_JS */</script>
  </body>
</html>''')
print('M0 archived; source modules extracted without changing generator arithmetic.')
