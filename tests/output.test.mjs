import test from 'node:test';
import assert from 'node:assert/strict';
import { createSingleMapExporter, exportPackedMap } from '../src/output/png.js';
import { DEFAULTS } from '../src/settings/defaults.js';
import { toRenderParams } from '../src/settings/render-params.js';
import { renderOutput, renderChannelPacked } from '../src/core/render.js';

test('Extracted PNG helpers preserve filenames, dimensions, pixel routing and callbacks (mock DOM)', async () => {
  const saved=Object.fromEntries(['document','ImageData','URL'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  const calls=[],revoked=[];
  let canvas,anchor;
  const replacements={
    document:{createElement(type){
      if(type==='canvas') {
        canvas={width:0,height:0,getContext(){return {putImageData(image){canvas.image=image;}};},toBlob(callback,mime){assert.equal(mime,'image/png');callback({mock:true});}};
        return canvas;
      }
      assert.equal(type,'a');
      anchor={click(){calls.push({filename:anchor.download,width:canvas.width,height:canvas.height,pixels:canvas.image.data});}};
      return anchor;
    }},
    ImageData:class {constructor(data,width,height){this.data=data;this.width=width;this.height=height;}},
    URL:{createObjectURL(){return 'blob:mock';},revokeObjectURL(url){revoked.push(url);}},
  };
  for(const [key,value] of Object.entries(replacements))Object.defineProperty(globalThis,key,{configurable:true,value});
  try {
    const p=toRenderParams({...DEFAULTS,invert:true,channelMode:'rgba'}), n=16;
    const meta={textureName:' test ',noiseType:'perlin',seed:42};
    const single=createSingleMapExporter(meta);
    for(const outputType of ['height','normal','ao','curvature','edge']) {
      const params={...p,outputType};
      await single(params,n,outputType);
      const call=calls.at(-1);
      assert.equal(call.filename,`test_perlin_${outputType}_16x16_s42.png`);
      assert.equal(call.width,n);assert.equal(call.height,n);
      assert.deepEqual(call.pixels,renderOutput(params,n));
    }
    let completed=false;
    await exportPackedMap(p,n,p.packChannels,meta,()=>{completed=true;});
    assert.ok(completed);
    assert.equal(calls.at(-1).filename,'test_packed_heiaocurc1_16x16_s42.png');
    assert.deepEqual(calls.at(-1).pixels,renderChannelPacked(p,n,p.packChannels));
    assert.equal(revoked.length,6);
  } finally {
    for(const [key,descriptor] of Object.entries(saved)){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }
});

test('PNG encoding, canvas and asynchronous download failures reject instead of hanging (mock DOM)', async () => {
  const saved=Object.fromEntries(['document','ImageData','URL'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  let mode='null', revoked=0;
  const replacements={
    ImageData:class {},
    URL:{createObjectURL(){return 'blob:failure';},revokeObjectURL(){revoked++;}},
    document:{createElement(type){
      if(type==='a')return {click(){throw Error('download blocked');}};
      return {getContext(){return mode==='context'?null:{putImageData(){}};},
        toBlob(callback){queueMicrotask(()=>callback(mode==='null'?null:{}));}};
    }},
  };
  for(const [key,value] of Object.entries(replacements))Object.defineProperty(globalThis,key,{configurable:true,value});
  try {
    const params=toRenderParams(DEFAULTS), meta={textureName:'',noiseType:'perlin',seed:42};
    const single=createSingleMapExporter(meta);
    await assert.rejects(single(params,8,'height'),/PNG/);
    mode='context';await assert.rejects(single(params,8,'height'),/Canvas/);
    mode='click';await assert.rejects(single(params,8,'height'),/blocked/);
    await assert.rejects(exportPackedMap(params,8,params.packChannels,meta),/blocked/);
    assert.equal(revoked,2);
  } finally {
    for(const [key,descriptor] of Object.entries(saved)){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }
});
