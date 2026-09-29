import test from 'node:test';
import assert from 'node:assert/strict';
import { currentMap, selectMap, resetParameters } from '../src/ui/map-actions.js';
import { DEFAULTS } from '../src/settings/defaults.js';
import { renderOutput } from '../src/core/render.js';
import { toRenderParams } from '../src/settings/render-params.js';

test('Map selections leave color ramp/packed and reset only their own group',()=>{
  let settings={...DEFAULTS,useColorRamp:true,useChannelPack:true,seed:567,scale:17};
  assert.equal(currentMap(settings),'packed');
  for(const map of ['height','normal','ao','curvature','edge','colorRamp','packed','height']){
    settings={...settings,...selectMap(map)};
    assert.equal(currentMap(settings),map);
    assert.equal(settings.seed,567);
    assert.equal(settings.scale,17);
    if(map==='height'){assert.equal(settings.useColorRamp,false);assert.equal(settings.useChannelPack,false);}
  }
  const reset={...settings,...resetParameters(DEFAULTS)};
  assert.equal(reset.seed,567);
  assert.equal(reset.scale,17);
  assert.equal(reset.generatorMode,DEFAULTS.generatorMode);
  assert.equal(reset.seamless,DEFAULTS.seamless);
});

test('Height selection after Color Ramp generates the original grayscale output',()=>{
  const colored={...DEFAULTS,useColorRamp:true,outputType:'height'};
  const selected={...colored,...selectMap('height')};
  const pixels=renderOutput(toRenderParams(selected),16);
  assert.deepEqual(pixels,renderOutput(toRenderParams({...DEFAULTS,useColorRamp:false,outputType:'height'}),16));
  for(let i=0;i<pixels.length;i+=4){assert.equal(pixels[i],pixels[i+1]);assert.equal(pixels[i+1],pixels[i+2]);}
});
