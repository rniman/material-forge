import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFAULTS } from '../src/settings/defaults.js';
import { NOISE_GROUPS } from '../src/data/options.js';
import { generateHeightMap } from '../src/core/generate.js';

test('Source controls match generator inputs across every source and layer', async()=>{
  await build({entryPoints:['src/ui/source-controls.jsx'],bundle:true,packages:'external',platform:'node',format:'cjs',jsx:'automatic',outfile:'.cache/source-controls-test.cjs'});
  const {SourceControls,SourceVersion,usesSeed,usesScale}=createRequire(import.meta.url)('../.cache/source-controls-test.cjs');
  for (const custom of [true, false]) {
    const html = renderToStaticMarkup(React.createElement(SourceVersion, { custom, value: DEFAULTS.generatorMode, onChange() {} }));
    assert.match(html, /<option value="v5" selected=""/);
    assert.match(html, /<option value="stable"/);
    assert.equal(html.includes('<option value="legacy"'), !custom);
    assert.ok(html.includes(custom ? '형태 생성기 버전' : '생성기'));
  }
  for(const {options} of NOISE_GROUPS)for(const {value:type} of options){
    for(const layer2 of [false,true]){
      const settings={...DEFAULTS,noiseType:type,blend2Type:type,useBlend:layer2,useFbm:false};
      const html=renderToStaticMarkup(React.createElement(SourceControls,{settings,layer2,field:()=>()=>{}}));
      assert.equal(html.includes('aria-label="'+(layer2?'Layer 2 ':'')+'Seed"'),usesSeed(type),type);
      assert.equal(html.includes((layer2?'Layer 2 ':'')+'Scale 직접 입력'),usesScale(type),type);
      assert.equal(html.includes('Enable fBm'),['perlin','value','worley'].includes(type),type);
      if(type==='domainWarp'){assert.match(html,/Octaves/);assert.doesNotMatch(html,/<fieldset[^>]*disabled/);}
      if(['perlin','value','worley'].includes(type))assert.match(html,/<fieldset[^>]*disabled/);
      if(layer2)assert.match(html,/공유/);
    }
    const params={...DEFAULTS,noiseType:type,seamless:false};
    const base=generateHeightMap(params,24);
    if(!usesSeed(type))assert.deepEqual(generateHeightMap({...params,seed:9876},24),base,`${type}: hidden seed must be irrelevant`);
    if(!usesScale(type))assert.deepEqual(generateHeightMap({...params,scale:17},24),base,`${type}: hidden scale must be irrelevant`);
  }
});
