import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { NOISE_GROUPS } from '../src/data/options.js';
import { DEFAULTS } from '../src/settings/defaults.js';
import { toRenderParams } from '../src/settings/render-params.js';
import { sampleNoiseAt } from '../src/core/generate.js';
import { createRenderer } from '../src/core/cached-renderer.js';
import { createJobRunner } from '../src/worker/jobs.js';
import { EXAMPLES } from '../src/data/examples.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const folder=path.join(root,'validation/stability');await fs.mkdir(folder,{recursive:true});
const seams=[];
for(const {value:noiseType} of NOISE_GROUPS.flatMap(group=>group.options)) {
  for(const scale of [0.5,6,7,7.3,50])for(const patternAngle of [0,33])for(const octaves of [1,4])for(const lacunarity of [2,2.2]) {
    const params=toRenderParams({...DEFAULTS,noiseType,scale,patternAngle,octaves,lacunarity,seamless:true});
    let maxPeriodError=0,maxBoundaryJump=0,sumJump=0,maxInteriorStep=0;
    const step=1/256,epsilon=1e-6;
    for(let i=0;i<33;i++) {
      const t=(i+0.371)/33;
      for(const axis of ['x','y']) {
        const sample=coordinate=>axis==='x'?sampleNoiseAt(coordinate,t,params):sampleNoiseAt(t,coordinate,params);
        for(const u of [0,epsilon,-epsilon,0.13/scale,0.37/scale,0.73/scale])maxPeriodError=Math.max(maxPeriodError,Math.abs(sample(u)-sample(u+1)));
        const jump=Math.abs(sample(1-step)-sample(0));maxBoundaryJump=Math.max(maxBoundaryJump,jump);sumJump+=jump;
        for(const u of [0.17,0.43,0.71])maxInteriorStep=Math.max(maxInteriorStep,Math.abs(sample(u+step)-sample(u)));
      }
    }
    for(const value of [maxPeriodError,maxBoundaryJump,sumJump,maxInteriorStep])if(!Number.isFinite(value))throw new Error('Nonfinite seam measurement');
    seams.push({noiseType,scale,patternAngle,octaves,lacunarity,maxPeriodError,maxBoundaryJump,meanBoundaryJump:sumJump/66,maxInteriorStep});
  }
}
await fs.writeFile(path.join(folder,'seams.json'),JSON.stringify({method:'Raw source at 33 off-grid probes per axis; compare u/u+1 at 0, +/-1e-6 and 0.13/scale, 0.37/scale, 0.73/scale (avoid mortar masking); also boundary-neighbor jump (1/256) and interior steps. These samples are diagnostics, not a universal seamless proof. No filters/blend in this sweep.',cases:seams},null,2)+'\n');
if(seams.some(row=>row.maxPeriodError>1e-9))throw new Error('Periodicity regression');
console.log(`Recorded ${seams.length} seam configurations.`);
if(process.argv.includes('--seams-only'))process.exit(0);

const resolution=[];
for(const filterEnabled of [false,true]) {
  const renderer=createRenderer();
  const settings={...DEFAULTS,seamless:true,filterEnabled,filterBlurAmt:2,aoRadius:4};
  const params=toRenderParams(settings),references={};
  for(const size of [256,512,1024,2048])for(const outputType of ['height','normal','ao','curvature','edge']) {
    const p={...params,outputType},start=performance.now();const pixels=renderer.render(p,size);const ms=performance.now()-start;
    if(size===256)references[outputType]=pixels;
    let difference=0,count=0;
    for(let y=0;y<256;y++)for(let x=0;x<256;x++)for(let channel=0;channel<3;channel++) {
      difference+=Math.abs(pixels[((y*size/256)*size+x*size/256)*4+channel]-references[outputType][(y*256+x)*4+channel]);count++;
    }
    resolution.push({filterEnabled,size,outputType,ms,meanChannelDifferenceVs256AtSameUV:difference/count,rgbaSha256:createHash('sha256').update(pixels).digest('hex')});
    console.log(`${filterEnabled?'blur2':'plain'} ${size} ${outputType}: ${ms.toFixed(1)}ms`);
  }
}
if(resolution.some(row=>row.meanChannelDifferenceVs256AtSameUV!==0))throw new Error('UV resolution regression');
const sample=EXAMPLES.find(example=>example.id==='brick');
const output=createJobRunner().run({kind:'zip',settings:{...sample.settings,resolution:'256'},maps:['height','normal','ao','colorRamp','packed']});
await fs.writeFile(path.join(folder,'sample-output.zip'),output.bytes);
const report={date:new Date().toISOString(),environment:{node:process.version,os:os.release(),cpu:os.cpus()[0].model},method:`One timed cached-renderer call per size/map; height is reused across derived maps. Not browser/UI timing. ${DEFAULTS.generatorMode}: UV kernel offsets referenced to 256px, fixed tap count. Seamless Perlin, plain and blur2; compare identical UV coordinates, not image resampling.`,settings:{...DEFAULTS,seamless:true,filterBlurAmt:2,aoRadius:4},resolution};
await fs.writeFile(path.join(folder,'resolution.json'),JSON.stringify(report,null,2)+'\n');
console.log('Wrote resolution metrics and a five-map ZIP for independent decoding.');
