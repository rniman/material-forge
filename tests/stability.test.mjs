import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS } from '../src/settings/defaults.js';
import { createDocument, parseDocument, applyDocument, convertLegacyPreset } from '../src/settings/schema.js';
import { toRenderParams } from '../src/settings/render-params.js';
import { renderOutput, renderChannelPacked } from '../src/core/render.js';
import { createRenderer } from '../src/core/cached-renderer.js';
import { sampleNoiseAt } from '../src/core/generate.js';
import { NOISE_GROUPS } from '../src/data/options.js';

test('Generator versions roundtrip, reject conflicting mode, and preserve old sparse presets',()=>{
  for(const generatorMode of ['legacy','stable','v5']){
    const settings={...DEFAULTS,generatorMode,seamless:true,noiseType:'worley',scale:7,lacunarity:2.2};
    const doc=createDocument(settings);
    const restored=applyDocument(DEFAULTS,parseDocument(JSON.stringify(doc)));
    assert.deepEqual(restored,settings);
    assert.deepEqual(renderOutput(toRenderParams(restored),32),renderOutput(toRenderParams(settings),32));
    assert.throws(()=>parseDocument(JSON.stringify({...doc,settings:{generatorMode:generatorMode==='legacy'?'stable':'legacy'}})));
  }
  for(const bad of [null,[],23,''])assert.throws(()=>convertLegacyPreset(bad));
  const old={format:'material-forge',formatVersion:1,generatorVersion:'nf-v3-m0',kind:'preset',settings:{seed:23}};
  const applied=applyDocument({...DEFAULTS,scale:17},old);
  assert.equal(applied.generatorMode,'legacy');assert.equal(applied.scale,17);
  assert.equal(convertLegacyPreset({seed:23}).generatorVersion,'nf-v3-m0');
  assert.equal(convertLegacyPreset({...DEFAULTS,generatorMode:'stable'}).generatorVersion,'nf-v4-stable');
  assert.equal(convertLegacyPreset({...DEFAULTS}).generatorVersion,'nf-v5');
});

test('Stable Packed constants cover all RGBA channels and inversion; legacy bytes remain intact',()=>{
  for(const source of ['const0','const1'])for(const invert of [false,true]){
    const params=toRenderParams(DEFAULTS),channels=Array.from({length:4},()=>({source,invert}));
    const pixels=renderChannelPacked(params,16,channels);
    const expected=(source==='const1')!==invert?255:0;
    assert.ok(pixels.every(v=>v===expected),`${source}/${invert}`);
  }
  const old=toRenderParams({...DEFAULTS,generatorMode:'legacy'});
  for(const invert of [false,true])assert.deepEqual([...renderChannelPacked(old,1,Array.from({length:4},()=>({source:'const0',invert})))],[0,0,0,255]);
});

test('Stable Packed normal components preserve exact single-map bytes, including zero strength and inversion',()=>{
  for(const strength of [0,4,20])for(const invert of [false,true]){
    const params=toRenderParams({...DEFAULTS,seamless:true,normalStrength:strength});
    const normal=renderOutput({...params,outputType:'normal'},32);
    const channels=['normalR','normalG','normalB','const1'].map(source=>({source,invert}));
    const packed=renderChannelPacked(params,32,channels);
    for(let i=0;i<normal.length;i++)assert.equal(packed[i],invert?255-normal[i]:normal[i]);
  }
  for(const kind of ['ao','curvature','edge']){
    const params=toRenderParams({...DEFAULTS,aoIntensity:0,curvatureStrength:0});
    const single=renderOutput({...params,outputType:kind},16);
    const packed=renderChannelPacked(params,16,Array.from({length:4},()=>({source:kind,invert:false})));
    for(let i=0;i<16*16;i++)for(let c=0;c<4;c++)assert.equal(packed[i*4+c],single[i*4]);
  }
});

test('Stable source periodicity covers 21 sources, fractional scales, rotation and noninteger octaves',()=>{
  for(const {value:noiseType} of NOISE_GROUPS.flatMap(g=>g.options))for(const scale of [0.5,6,7,7.3,50]){
    const params=toRenderParams({...DEFAULTS,noiseType,scale,seamless:true,patternAngle:33,lacunarity:2.2});
    for(const u of [-0.371,1e-6,0.137,0.619,1.000001])for(const v of [0.231,0.793]){
      const a=sampleNoiseAt(u,v,params);
      assert.ok(Number.isFinite(a)&&a>=0&&a<=1,noiseType);
      for(const [x,y] of [[u+1,v],[u,v-1]])assert.ok(Math.abs(a-sampleNoiseAt(x,y,params))<1e-9,`${noiseType}/${scale}`);
    }
  }
  // Value continuity and first derivative across the seam for continuous sources.
  for(const noiseType of ['perlin','value','worley','domainWarp','gradientLinear','gradientRadial','gradientDiamond','concentric']){
    const p=toRenderParams({...DEFAULTS,noiseType,scale:7.3,seamless:true,patternAngle:33,lacunarity:2.2});
    for(const axis of [0,1])for(const t of [0.231,0.793]){
      const f=u=>axis?sampleNoiseAt(t,u,p):sampleNoiseAt(u,t,p),e=1e-6;
      assert.ok(Math.abs(f(-e)-f(e))<0.002,noiseType);
      assert.ok(Math.abs((f(e)-f(0))/e-(f(0)-f(-e))/e)<0.5,noiseType);
    }
  }
});

test('Stable UV kernels preserve sampled 256/512 map bytes with blend, blur and sharpen',()=>{
  const renderer=createRenderer();
  for(const filterEnabled of [false,true]){
    const params=toRenderParams({...DEFAULTS,seamless:true,useBlend:true,blend2Scale:7.3,filterEnabled,filterBlurAmt:2,filterSharpenAmt:0.4});
    for(const outputType of ['height','normal','ao','curvature','edge']){
      const a=renderer.render({...params,outputType},256),b=renderer.render({...params,outputType},512);
      for(let y=0;y<256;y++)for(let x=0;x<256;x++)for(let c=0;c<4;c++)assert.equal(a[(y*256+x)*4+c],b[(y*2*512+x*2)*4+c],`${filterEnabled}/${outputType}/${x}/${y}`);
    }
  }
  const p=toRenderParams({...DEFAULTS,noiseType:'worley',scale:7.3,seamless:true});
  const stable=renderer.render(p,32),old=renderer.render({...p,generatorMode:'legacy'},32);
  assert.notDeepEqual(stable,old);
  assert.deepEqual(old,renderOutput({...p,generatorMode:'legacy'},32));
});
