import { usesUvSampling } from '../settings/render-params.js';
import { clamp01, getPermTable, torusCoords } from './math.js';
import { perlin2D, perlin4D, valueNoise2D, valueNoise4D, hash2f, worleyCore, fbm2D, fbm4D, domainWarp } from './noise.js';
import { smoothEdge, patternBrick, patternChecker, patternHexagon, patternGradientLinear, legacyGradientLinear, patternGradientRadial, patternGradientDiamond, patternConcentric, patternGrid, patternStripes, patternWeave, patternDots, patternScales, patternCrosshatch, patternScratches, patternHerringbone, patternSpiral, patternTruchet } from './patterns.js';
function sampleRaw(u, v, params) {
  const {noiseType,scale,seed,octaves,lacunarity,persistence,useFbm,worleyOutput,distanceMetric,warpStrength,warpIterations,seamless,patternMortar,patternRowOffset,patternAngle,patternLineWidth,patternSoftness,patternEdgeWidth,patternDotSize}=params;
  const perm=getPermTable(seed);

  // Pattern generators
  if(noiseType==="brick") return patternBrick(u,v,scale,patternMortar,patternRowOffset);
  if(noiseType==="checker") return patternChecker(u,v,scale,patternSoftness);
  if(noiseType==="hexagon") return patternHexagon(u,v,scale,patternEdgeWidth);
  if(noiseType==="gradientLinear") return params.generatorMode === 'v5'
    ? patternGradientLinear(u, v, patternAngle, seamless)
    : legacyGradientLinear(u, v, patternAngle);
  if(noiseType==="gradientRadial") return patternGradientRadial(u,v);
  if(noiseType==="gradientDiamond") return patternGradientDiamond(u,v);
  if(noiseType==="concentric") return patternConcentric(u,v,scale);
  if(noiseType==="grid") return patternGrid(u,v,scale,patternLineWidth,patternAngle);
  if(noiseType==="stripes") return patternStripes(u,v,scale,patternLineWidth,patternAngle);
  if(noiseType==="weave") return patternWeave(u,v,scale,patternLineWidth);
  if(noiseType==="dots") return patternDots(u,v,scale,patternDotSize);
  if(noiseType==="scales") return patternScales(u,v,scale);
  if(noiseType==="crosshatch") return patternCrosshatch(u,v,scale,patternLineWidth,patternAngle);
  if(noiseType==="scratches") return patternScratches(u,v,scale,3,patternAngle,seed);
  if(noiseType==="herringbone") return patternHerringbone(u,v,scale,patternLineWidth);
  if(noiseType==="spiral") return patternSpiral(u,v,scale);
  if(noiseType==="truchet") return patternTruchet(u, v, scale, seed, params.generatorMode === 'v5' ? undefined : hash2f);

  // Noise generators
  if(noiseType==="perlin"){
    let val;
    if(seamless){const[tx,ty,tz,tw]=torusCoords(u,v,scale);val=useFbm?fbm4D(perlin4D,tx,ty,tz,tw,octaves,lacunarity,persistence,perm):perlin4D(tx,ty,tz,tw,perm);}
    else{const sx=u*scale,sy=v*scale;val=useFbm?fbm2D(perlin2D,sx,sy,octaves,lacunarity,persistence,perm):perlin2D(sx,sy,perm);}
    return val*0.5+0.5;
  }
  if(noiseType==="value"){
    let val;
    if(seamless){const[tx,ty,tz,tw]=torusCoords(u,v,scale);val=useFbm?fbm4D(valueNoise4D,tx,ty,tz,tw,octaves,lacunarity,persistence,perm):valueNoise4D(tx,ty,tz,tw,perm);}
    else{const sx=u*scale,sy=v*scale;val=useFbm?fbm2D(valueNoise2D,sx,sy,octaves,lacunarity,persistence,perm):valueNoise2D(sx,sy,perm);}
    return val;
  }
  if(noiseType==="worley"){
    const ws=scale*0.5;
    const sampleW=(freq)=>{
      const wrap=seamless?Math.max(1,Math.ceil(ws*freq)):0;
      const frequency=seamless&&usesUvSampling(params)?wrap:ws*freq;
      const wx=u*frequency,wy=v*frequency;
      return worleyCore(wx,wy,seed,distanceMetric,worleyOutput,wrap,params.generatorMode === 'v5');
    };
    if(useFbm){let val=0,amp=1,freq=1,maxV=0;for(let o=0;o<octaves;o++){val+=sampleW(freq)*amp;maxV+=amp;amp*=persistence;freq*=lacunarity;}return val/maxV;}
    return sampleW(1);
  }
  if(noiseType==="domainWarp"){
    const sx=u*scale,sy=v*scale;
    return domainWarp(sx,sy,warpStrength,warpIterations,perm,octaves,lacunarity,persistence,seamless,u,v,scale)*0.5+0.5;
  }
  return 0;
}

function sampleNoiseAt(u, v, params) {
  if(!usesUvSampling(params)||!params.seamless) return sampleRaw(u,v,params);
  // Fractional UV makes arbitrary integer tile shifts deterministic.
  // Remove shift-induced floating noise before hard pattern comparisons.
  const periodic=value=>(Math.round((((value%1)+1)%1)*1e12)/1e12)%1;
  u=periodic(u); v=periodic(v);
  if (params.generatorMode === 'v5' && params.noiseType === 'gradientLinear') return sampleRaw(u, v, params);
  if(['perlin','value','worley','domainWarp'].includes(params.noiseType)) return sampleRaw(u,v,params);
  // Match values and first derivatives at the tile boundary using shifted copies.
  // Hard mask edges remain hard; this is periodic blending, not a new geometric layout.
  const sx=u*u*(3-2*u),sy=v*v*(3-2*v);
  const a=sampleRaw(u,v,params)*sx+sampleRaw(u+1,v,params)*(1-sx);
  const b=sampleRaw(u,v+1,params)*sx+sampleRaw(u+1,v+1,params)*(1-sx);
  return a*sy+b*(1-sy);
}

function generateHeightMap(params, size) {
  const heights=new Float32Array(size*size);
  for(let py=0;py<size;py++){const v=py/size;for(let px=0;px<size;px++){heights[py*size+px]=clamp01(sampleNoiseAt(px/size,v,params));}}
  return heights;
}


export { sampleNoiseAt, generateHeightMap };
