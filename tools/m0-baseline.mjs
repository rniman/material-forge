// M0: execute only the existing pure generator code, never React, DOM or browser APIs.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const useModules = process.argv.includes('--modules');
const html = fs.readFileSync(path.join(root, useModules ? 'material_forge.html' : 'validation/m0/source.html'), 'utf8');
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
function section(start, end) {
  const a = html.indexOf(start), b = html.indexOf(end, a);
  if (a < 0 || b <= a) throw Error(`Source boundary missing: ${start}`);
  return html.slice(a, b);
}
const source = useModules ? '' : section('const fade =', '//  UI COMPONENTS');
const defaults = useModules ? '' : section('const DEFAULTS=', 'const BLEND_MODE_OPTIONS=');
const api = useModules ? {
  ...(await import('../src/core/render.js')),
  ...(await import('../src/core/generate.js')),
  ...(await import('../src/core/maps.js')),
  ...(await import('../src/settings/defaults.js')),
} : new Function(`${source}\n${defaults}\nreturn {DEFAULTS,generateBaseHeights,renderOutput,renderChannelPacked,sampleNoiseAt,computeAO,computeCurvature,computeEdge};`)();
const projectParams = useModules ? (await import('../src/settings/render-params.js')).toRenderParams : null;
const baseline = path.join(root, 'validation/m0');
const fixturePath = path.join(baseline, 'cases.json');
const writeJSON = (p, value) => fs.writeFileSync(p, JSON.stringify(value, null, 2) + '\n');
if (process.argv.includes('--init')) {
  if (fs.existsSync(fixturePath)) throw Error('Fixed cases already exist; do not regenerate baseline settings.');
  fs.mkdirSync(baseline, { recursive: true });
  const definitions = [
    ['perlin', { seamless: true }],
    ['domain-warp', { noiseType: 'domainWarp', seamless: true, scale: 4, warpStrength: 3, warpIterations: 2, octaves: 4 }],
    ['worley', { noiseType: 'worley', seamless: true, scale: 10, worleyOutput: 'f2-f1', octaves: 3 }],
    ['brick', { noiseType: 'brick', seamless: true, scale: 6, patternMortar: 0.06, useBlend: true, blend2Type: 'perlin', blendMode: 'overlay', blendOpacity: 0.3, blend2Scale: 12 }],
    ['layer-filter', { seamless: true, useBlend: true, blend2Type: 'worley', blend2Scale: 8, blendOpacity: 0.6, contrast: 1.3, filterEnabled: true, filterBlurAmt: 2, filterSharpenAmt: 0.4, filterPosterizeSteps: 8 }],
  ];
  writeJSON(fixturePath, { fixtureVersion: 1, sourceSha256: hash(html), resolutions: [256,512,1024,2048], cases: definitions.map(([id, overrides]) => ({ id, settings: { ...api.DEFAULTS, ...overrides } })) });
  console.log('Fixed full settings written. These are test fixtures, not an application project format.');
  process.exit(0);
}
const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
const outArg = process.argv.indexOf('--out');
if (outArg < 0 || !process.argv[outArg + 1]) throw Error('Usage: node tools/m0-baseline.mjs --out validation/m0/run-name');
const out = path.resolve(root, process.argv[outArg + 1]);
if (!out.startsWith(root + path.sep) || fs.existsSync(out)) throw Error('Use a new output directory within the project.');
fs.mkdirSync(out, { recursive: true });
function params(s) {
  if (projectParams) return projectParams(s);
  return { ...s, outputType: s.useColorRamp && s.outputType === 'height' ? 'colorRamp' : s.outputType,
    filters: s.filterEnabled ? { enabled:true, blur:s.filterBlurAmt, sharpen:s.filterSharpenAmt, useThreshold:s.filterUseThreshold, threshold:s.filterThreshold, posterize:s.filterPosterizeSteps } : {enabled:false},
    blendParams: s.useBlend ? {mode:s.blendMode, opacity:s.blendOpacity, layer2:{...s,noiseType:s.blend2Type,scale:s.blend2Scale,seed:s.blend2Seed}} : null };
}
const crcTable = Uint32Array.from({length:256}, (_, n) => { for(let k=0;k<8;k++) n=n&1?0xedb88320^(n>>>1):n>>>1; return n>>>0; });
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type),data]); let crc=0xffffffff;
  for(const b of body) crc=crcTable[(crc^b)&255]^(crc>>>8);
  const result=Buffer.alloc(data.length+12);result.writeUInt32BE(data.length);body.copy(result,4);result.writeUInt32BE((crc^0xffffffff)>>>0,result.length-4);return result;
}
function png(pixels, n) {
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(n);ihdr.writeUInt32BE(n,4);ihdr[8]=8;ihdr[9]=6;
  const scan=Buffer.alloc(n*(n*4+1));
  for(let y=0;y<n;y++) Buffer.from(pixels.buffer,pixels.byteOffset+y*n*4,n*4).copy(scan,y*(n*4+1)+1);
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(scan)),chunk('IEND',Buffer.alloc(0))]);
}
function stats(values) {
  let min=Infinity,max=-Infinity,sum=0,nonFinite=0;
  for(const v of values){if(!Number.isFinite(v)){nonFinite++;continue;} min=Math.min(min,v);max=Math.max(max,v);sum+=v;}
  return {min,max,mean:sum/values.length,nonFinite};
}
function boundaries(h,n) {
  let seamX=0,seamY=0,nearX=0,nearY=0;
  for(let i=0;i<n;i++){
    seamX+=Math.abs(h[i*n]-h[i*n+n-1]);seamY+=Math.abs(h[i]-h[(n-1)*n+i]);
    nearX+=(Math.abs(h[i*n+1]-h[i*n])+Math.abs(h[i*n+n-1]-h[i*n+n-2]))/2;
    nearY+=(Math.abs(h[n+i]-h[i])+Math.abs(h[(n-1)*n+i]-h[(n-2)*n+i]))/2;
  }
  return {seamX:seamX/n,seamY:seamY/n,nearX:nearX/n,nearY:nearY/n};
}
const report={capturedAt:new Date().toISOString(),sourceSha256:hash(html),fixtureSha256:hash(fs.readFileSync(fixturePath)),environment:{runtime:process.version,v8:process.versions.v8,os:os.type(),release:os.release(),arch:os.arch(),cpu:os.cpus()[0]?.model,logicalProcessors:os.cpus().length,memoryGiB:Math.round(os.totalmem()/2**30),browser:'not executed: local file URL blocked by browser tool policy'},method:'One untimed 64px warm-up per case; two timed render calls per entry, in one Node process. PNG encoding, file IO and hashing excluded. Not browser/UI/export timing.',outputs:[],heights:[],checks:[],seams:[]};
const check=(name,pass,detail={})=>report.checks.push({name,pass,...detail});
function capture(id,p,n,kind,channels) {
  const render=()=>channels?api.renderChannelPacked(p,n,channels):api.renderOutput(p,n);
  const times=[];let pixels,firstHash;
  for(let i=0;i<2;i++){const t=performance.now();pixels=render();times.push(performance.now()-t);const h=hash(pixels);if(i===0)firstHash=h;else check(`${id}/${n}/${kind}: repeat`,h===firstHash);}
  const filename=`${id}-${n}-${kind}.png`;const bytes=png(pixels,n);fs.writeFileSync(path.join(out,filename),bytes);
  check(`${id}/${n}/${kind}: dimensions`,pixels.length===n*n*4);
  report.outputs.push({id,size:n,kind,filename,renderMs:times,rgbaSha256:hash(pixels),pngSha256:hash(bytes),bytes:bytes.length});
  return pixels;
}
const pack=[{source:'height',invert:false},{source:'ao',invert:true},{source:'normalB',invert:false},{source:'const1',invert:false}];
for(const c of fixture.cases){
  const p=params(c.settings);api.renderOutput(p,64);
  for(const n of fixture.resolutions){
    const h=api.generateBaseHeights(p,n),hs=stats(h);report.heights.push({id:c.id,size:n,...hs,boundaries:boundaries(h,n)});
    check(`${c.id}/${n}: finite height in range`,hs.nonFinite===0&&hs.min>=0&&hs.max<=1);
    capture(c.id,p,n,'height');
    // Full map set at preview resolution; resolution-sensitive maps also at all sizes for Perlin and filters.
    if(n===256 || c.id==='perlin' || c.id==='layer-filter'){
      const maps=n===256?['normal','ao','curvature','edge','colorRamp']:['normal','ao'];
      for(const type of maps) capture(c.id,{...p,outputType:type},n,type);
    }
    if(n===256){
      for(const type of ['height','normal','ao','curvature','edge','colorRamp']){
        const normal=api.renderOutput({...p,outputType:type},n);
        const inverted=capture(c.id,{...p,outputType:type,invert:true},n,`${type}-inverted`);
        if(type!=='colorRamp'){
          let error=0;
          for(let i=0;i<normal.length;i++){
            const ch=i%4,expected=ch===3?255:type==='normal'&&ch===2?normal[i]:255-normal[i];
            error=Math.max(error,Math.abs(expected-inverted[i]));
          }
          check(`${c.id}: ${type} inversion`,error<=(type==='normal'?0:1),{maxByteError:error});
        }
      }
      const rgba=capture(c.id,{...p,channelMode:'rgba'},n,'rgba');
      let rgbaError=0;
      for(let ch=0;ch<4;ch++){
        const single=api.renderOutput({...p,seed:p.seed+ch*1000},n);
        for(let i=0;i<n*n;i++)rgbaError=Math.max(rgbaError,Math.abs(rgba[i*4+ch]-single[i*4]));
      }
      check(`${c.id}: RGBA seed offsets`,rgbaError===0,{maxByteError:rgbaError});
      capture(c.id,{...p,channelMode:'rgba',invert:true},n,'rgba-inverted');
      const packed=capture(c.id,p,n,'packed',pack);
      const hh=api.renderOutput(p,n),aa=api.renderOutput({...p,outputType:'ao',invert:true},n),nn=api.renderOutput({...p,outputType:'normal'},n);
      let packError=0;
      for(let i=0;i<n*n;i++){const k=i*4;packError=Math.max(packError,Math.abs(packed[k]-hh[k]),Math.abs(packed[k+1]-aa[k]),Math.abs(packed[k+2]-nn[k+2]),Math.abs(packed[k+3]-255));}
      check(`${c.id}: packed channel semantics`,packError<=1,{maxByteError:packError});
      for(const [name,fn] of [['ao',()=>api.computeAO(h,n,p.aoRadius,p.aoIntensity,p.seamless)],['curvature',()=>api.computeCurvature(h,n,p.curvatureStrength,p.seamless)],['edge',()=>api.computeEdge(h,n,p.curvatureStrength,p.seamless)]]){const s=stats(fn());check(`${c.id}: ${name} finite float`,s.nonFinite===0&&s.min>=0&&s.max<=1,s);}
    }
    console.log(`${c.id} ${n} captured`);
    writeJSON(path.join(out,'report.json'),report);
  }
}
// Probe actual sampler periodicity at shifted coordinates, not equality of first/last pixels.
const variants=[...fixture.cases.map(c=>({id:c.id,settings:c.settings})),
  {id:'worley-fractional',settings:{...fixture.cases[2].settings,scale:7,lacunarity:2.2}},
  {id:'brick-odd',settings:{...fixture.cases[3].settings,scale:5,useBlend:false}},
  {id:'grid-rotated',settings:{...api.DEFAULTS,noiseType:'grid',seamless:true,patternAngle:33}},
  {id:'perlin-fractional',settings:{...fixture.cases[0].settings,scale:7.3,lacunarity:2.2,octaves:5}}];
for(const c of variants){const p=params(c.settings);let maxX=0,maxY=0;
  for(let j=0;j<37;j++){const u=(j+0.37)/37,v=((j*13)%37+0.61)/37,a=api.sampleNoiseAt(u,v,p);maxX=Math.max(maxX,Math.abs(a-api.sampleNoiseAt(u+1,v,p)));maxY=Math.max(maxY,Math.abs(a-api.sampleNoiseAt(u,v+1,p)));}
  const h=api.generateBaseHeights(p,256);report.seams.push({id:c.id,settings:c.settings,maxShiftX:maxX,maxShiftY:maxY,boundaries:boundaries(h,256),note:'Source sampler shift plus final height boundary-neighbor measurements; not a blanket Seamless certification.'});
  if(!fixture.cases.some(x=>x.id===c.id))fs.writeFileSync(path.join(out,`${c.id}-256-height.png`),png(api.renderOutput(p,256),256));
}
const p=params(fixture.cases[0].settings);
for(const inverted of [false,true]){
  const ch=Array.from({length:4},()=>({source:'const0',invert:inverted}));
  const pixels=api.renderChannelPacked(p,16,ch);
  check(`packed const0 invert=${inverted}`,pixels.every(v=>v===(inverted?255:0)),{firstPixel:Array.from(pixels.slice(0,4)),expected:inverted?[255,255,255,255]:[0,0,0,0],knownIssue:true});
}
report.packChannels=pack;
report.summary={outputs:report.outputs.length,passed:report.checks.filter(c=>c.pass).length,failed:report.checks.filter(c=>!c.pass).length};
writeJSON(path.join(out,'report.json'),report);
const reference=path.join(baseline,'reference/report.json');
if(fs.existsSync(reference)&&path.resolve(out)!==path.dirname(reference)){
  const previous=JSON.parse(fs.readFileSync(reference,'utf8'));
  const differences=report.outputs.filter(x=>previous.outputs.find(y=>y.filename===x.filename)?.rgbaSha256!==x.rgbaSha256).map(x=>x.filename);
  writeJSON(path.join(out,'comparison.json'),{referenceSourceSha256:previous.sourceSha256,sourceSha256:report.sourceSha256,differences,missing:previous.outputs.filter(x=>!report.outputs.some(y=>y.filename===x.filename)).map(x=>x.filename)});
  if (differences.length || previous.outputs.length !== report.outputs.length) process.exitCode=1;
}
console.log(JSON.stringify(report.summary));
if(report.checks.some(c=>!c.pass&&!c.knownIssue))process.exitCode=1;
