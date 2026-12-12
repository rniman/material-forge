import { usesUvSampling } from '../settings/render-params.js';
import { generateHeightMap } from './generate.js';
import { blendLayers, applyLevels, applyFilters } from './filters.js';
import { computeNormalMap, computeAO, computeCurvature, computeEdge } from './maps.js';
import { applyColorRamp } from './color.js';
import { RAMP_PRESETS } from '../data/ramps.js';
function grayscaleToPixels(h, size, invert) {
  const data=new Uint8ClampedArray(size*size*4);
  for(let i=0;i<size*size;i++){let v=h[i];if(invert)v=1-v;const b=Math.floor(v*255),idx=i*4;data[idx]=b;data[idx+1]=b;data[idx+2]=b;data[idx+3]=255;}
  return data;
}

function invertNormalMap(data) {
  const out=new Uint8ClampedArray(data.length);
  for(let i=0;i<data.length;i+=4){out[i]=255-data[i];out[i+1]=255-data[i+1];out[i+2]=data[i+2];out[i+3]=255;}
  return out;
}

function generateBaseHeights(params, size) {
  let heights=generateHeightMap(params, size);
  if(params.useBlend&&params.blendParams){
    const h2=generateHeightMap({...params,...params.blendParams.layer2},size);
    heights=blendLayers(heights,h2,params.blendParams.mode,params.blendParams.opacity);
  }
  heights=applyLevels(heights,params.brightness,params.contrast,params.gamma);
  heights=applyFilters(heights,size,params.filters,params.seamless,usesUvSampling(params));
  return heights;
}

function renderOutput(params, size, context) {
  const getHeight=context?context.height:generateBaseHeights;
  const derived=(kind,create)=>context?context.derived(params,size,kind,create):create();
  const{outputType,normalStrength,aoRadius,aoIntensity,curvatureStrength,channelMode,invert,useColorRamp,colorRampPreset,seamless}=params;
  const heights=getHeight(params,size);
  const step=usesUvSampling(params)?size/256:1;

  if(outputType==="normal"){const n=derived("normal",()=>computeNormalMap(heights,size,normalStrength,seamless,step));return invert?invertNormalMap(n):n;}
  if(outputType==="ao") return grayscaleToPixels(derived("ao",()=>computeAO(heights,size,aoRadius,aoIntensity,seamless,step)),size,invert);
  if(outputType==="curvature") return grayscaleToPixels(derived("curvature",()=>computeCurvature(heights,size,curvatureStrength,seamless,step)),size,invert);
  if(outputType==="edge") return grayscaleToPixels(derived("edge",()=>computeEdge(heights,size,curvatureStrength,seamless,step)),size,invert);
  if(outputType==="colorRamp"){
    const ramp=RAMP_PRESETS[colorRampPreset]||RAMP_PRESETS.grayscale;
    const src=invert?heights.map(v=>1-v):heights;
    return applyColorRamp(src,size,ramp);
  }
  if(channelMode==="rgba"){
    const data=new Uint8ClampedArray(size*size*4);
    const h2=getHeight({...params,seed:params.seed+1000},size);
    const h3=getHeight({...params,seed:params.seed+2000},size);
    const h4=getHeight({...params,seed:params.seed+3000},size);
    for(let i=0;i<size*size;i++){let r=heights[i],g=h2[i],b=h3[i],a=h4[i];if(invert){r=1-r;g=1-g;b=1-b;a=1-a;}const idx=i*4;data[idx]=Math.floor(r*255);data[idx+1]=Math.floor(g*255);data[idx+2]=Math.floor(b*255);data[idx+3]=Math.floor(a*255);}
    return data;
  }
  return grayscaleToPixels(heights,size,invert);
}

function renderChannelPacked(params, size, channels, context) {
  // Compute base heights once, derive all maps from it
  const heights=context?context.height(params,size):generateBaseHeights(params,size);
  const stable=usesUvSampling(params),step=stable?size/256:1;
  const fallback=(value,defaultValue)=>stable?(value??defaultValue):(value||defaultValue);
  const effective={...params,normalStrength:fallback(params.normalStrength,4),aoRadius:fallback(params.aoRadius,4),aoIntensity:fallback(params.aoIntensity,8),curvatureStrength:fallback(params.curvatureStrength,10)};
  const derived=(kind,create)=>context?context.derived(effective,size,kind,create):create();
  const{normalStrength,aoRadius,aoIntensity,curvatureStrength,seamless}=effective;

  // Lazy-compute derived maps only when needed
  const cache={};
  const getMap=(key)=>{
    if(cache[key]) return cache[key];
    if(key==="height") return cache[key]=heights;
    if(key==="ao") return cache[key]=derived("ao",()=>computeAO(heights,size,aoRadius,aoIntensity,seamless,step));
    if(key==="curvature") return cache[key]=derived("curvature",()=>computeCurvature(heights,size,curvatureStrength,seamless,step));
    if(key==="edge") return cache[key]=derived("edge",()=>computeEdge(heights,size,curvatureStrength,seamless,step));
    if(key==="normal") return cache[key]=derived("normal",()=>computeNormalMap(heights,size,normalStrength,seamless,step));
    return null;
  };

  const getFloatChannel=(source)=>{
    if(source==="const0") return stable?new Float32Array(size*size):null;
    if(source==="const1"){const d=new Float32Array(size*size);d.fill(1);return d;}
    if(source==="normalR"||source==="normalG"||source==="normalB"){
      const n=getMap("normal");
      const ch=source==="normalR"?0:source==="normalG"?1:2;
      const out=new Float32Array(size*size);
      for(let i=0;i<size*size;i++) out[i]=n[i*4+ch]/255;
      return out;
    }
    return getMap(source)||heights;
  };

  const chData=channels.map(ch=>{
    let d=getFloatChannel(ch.source);
    if(d&&ch.invert){const inv=new Float32Array(d.length);for(let i=0;i<d.length;i++) inv[i]=1-d[i];return inv;}
    return d;
  });

  const data=new Uint8ClampedArray(size*size*4);
  const quantize=(channel,value)=>stable&&channels[channel].source.startsWith('normal')?Math.round(value*255):Math.floor(value*255);
  for(let i=0;i<size*size;i++){
    const idx=i*4;
    data[idx]=quantize(0,chData[0]?chData[0][i]:0);
    data[idx+1]=quantize(1,chData[1]?chData[1][i]:0);
    data[idx+2]=quantize(2,chData[2]?chData[2][i]:0);
    data[idx+3]=quantize(3,chData[3]?chData[3][i]:1);
  }
  return data;
}


export { grayscaleToPixels, invertNormalMap, generateBaseHeights, renderOutput, renderChannelPacked };
