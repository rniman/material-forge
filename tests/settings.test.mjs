import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../src/settings/defaults.js';
import { BUILTIN_PRESETS } from '../src/data/presets.js';
import { SETTINGS_RULES, SettingsError, createDocument, parseDocument, applyDocument, validateSettings, convertLegacyPreset, PRESET_STORAGE_KEY } from '../src/settings/schema.js';
import { toRenderParams } from '../src/settings/render-params.js';
import { renderOutput, generateBaseHeights } from '../src/core/render.js';
import { NOISE_GROUPS } from '../src/data/options.js';

test('Every saved field has a rule; defaults and all built-in presets are valid', () => {
  assert.deepEqual(Object.keys(SETTINGS_RULES).sort(), Object.keys(DEFAULTS).sort());
  assert.deepEqual(validateSettings(DEFAULTS), DEFAULTS);
  for (const preset of Object.values(BUILTIN_PRESETS)) assert.deepEqual(validateSettings(preset, {partial:true}), preset);
});
test('Project restore resets omitted fields, preserves complete settings and pixels', () => {
  const original = {...DEFAULTS, seed:-73, useBlend:true, filterEnabled:true, filterBlurAmt:2, useColorRamp:true};
  const document = parseDocument(JSON.stringify(createDocument(original)));
  const current = {...DEFAULTS, scale:50, invert:true};
  const restored = applyDocument(current, document);
  assert.deepEqual(restored, original);
  assert.deepEqual(renderOutput(toRenderParams(restored), 32), renderOutput(toRenderParams(original), 32));
  assert.equal(current.scale, 50);
  const sparse = {...document, settings:{seed:17}};
  assert.deepEqual(applyDocument(current,sparse), {...DEFAULTS, seed:17});
});
test('Legacy preset conversion is explicit, partial and keeps storage identity', () => {
  const legacy = {seed:99};
  const document = convertLegacyPreset(legacy);
  assert.deepEqual(document.settings, {...legacy,generatorMode:"legacy"});
  assert.equal(document.kind, 'preset');
  const state = {...DEFAULTS, scale:12};
  assert.deepEqual(applyDocument(state,document), {...state,seed:99,generatorMode:"legacy"});
  assert.deepEqual(legacy, {seed:99});
  assert.equal(PRESET_STORAGE_KEY, 'nf_presets');
});
test('Malformed values and documents are rejected before applying any state', () => {
  for (const value of [NaN, Infinity, -1, '6', null]) assert.throws(()=>validateSettings({scale:value}), SettingsError);
  for (const input of [{seed:1.2},{seed:2147483648},{octaves:2.3},{normalStrength:-1},{useBlend:'false'},{noiseType:'unknown'},{resolution:512},{textureName:'a'.repeat(257)}, JSON.parse('{"__proto__":{}}')]) {
    assert.throws(()=>validateSettings(input), SettingsError);
  }
  for (const text of ['{','null','[]',' '.repeat(1024*1024+1)]) assert.throws(()=>parseDocument(text),SettingsError);
  const valid = createDocument(DEFAULTS);
  for (const patch of [{kind:undefined},{kind:'unknown'},{settings:null},{formatVersion:0},{formatVersion:2},{generatorVersion:'future'},{format:'other'},{unexpected:1}]) {
    assert.throws(()=>parseDocument(JSON.stringify({...valid,...patch})),SettingsError);
  }
});
test('All existing source branches load without DOM/React and produce finite heights', () => {
  for (const {value:noiseType} of NOISE_GROUPS.flatMap(g=>g.options)) {
    for (const seamless of [false,true]) {
      const params=toRenderParams({...DEFAULTS,noiseType,seamless});
      const heights=generateBaseHeights(params,32);
      assert.ok(heights.every(value=>Number.isFinite(value)&&value>=0&&value<=1),noiseType);
      const pixels=renderOutput(params,32);
      assert.equal(pixels.length,32*32*4,noiseType);
      assert.ok(pixels.every(Number.isFinite),noiseType);
    }
  }
});
