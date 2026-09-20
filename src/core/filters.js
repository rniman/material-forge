import { clamp01, lerp } from './math.js';
const BLEND_FN={
  multiply:(a,b)=>a*b, add:(a,b)=>clamp01(a+b), screen:(a,b)=>1-(1-a)*(1-b),
  overlay:(a,b)=>a<0.5?2*a*b:1-2*(1-a)*(1-b), subtract:(a,b)=>clamp01(a-b),
  difference:(a,b)=>Math.abs(a-b), softLight:(a,b)=>b<0.5?a-(1-2*b)*a*(1-a):a+(2*b-1)*(Math.sqrt(a)-a),
};

function blendLayers(h1, h2, mode, opacity) {
  const out=new Float32Array(h1.length);
  if(mode==="lerp"){for(let i=0;i<h1.length;i++)out[i]=lerp(opacity,h1[i],h2[i]);}
  else{const fn=BLEND_FN[mode]||BLEND_FN.multiply;for(let i=0;i<h1.length;i++)out[i]=lerp(opacity,h1[i],fn(h1[i],h2[i]));}
  return out;
}

function applyLevels(h, brightness, contrast, gamma) {
  const out=new Float32Array(h.length), inv=1.0/gamma;
  for(let i=0;i<h.length;i++){let v=(h[i]-0.5)*contrast+0.5+brightness;out[i]=clamp01(Math.pow(clamp01(v),inv));}
  return out;
}

// ============================================================
//  FILTERS
// ============================================================

const borderSample=(coord,max,wrap)=>wrap?((coord%max)+max)%max:Math.max(0,Math.min(max-1,coord));

function sampleHeight(h,size,x,y,wrap) {
  const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
  const x0=borderSample(ix,size,wrap),y0=borderSample(iy,size,wrap);
  if(fx===0&&fy===0)return h[y0*size+x0];
  const x1=borderSample(ix+1,size,wrap),y1=borderSample(iy+1,size,wrap);
  return (h[y0*size+x0]*(1-fx)+h[y0*size+x1]*fx)*(1-fy)
    +(h[y1*size+x0]*(1-fx)+h[y1*size+x1]*fx)*fy;
}

// Fixed tap count at 256px-reference UV offsets, separable to bound blur cost.
function filterReferenceBlur(h,size,radius,seamless) {
  if(radius<=0)return h;
  const r=Math.max(1,Math.round(radius)),step=size/256,n=2*r+1;
  const tmp=new Float32Array(h.length),out=new Float32Array(h.length);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let sum=0;for(let d=-r;d<=r;d++)sum+=sampleHeight(h,size,x+d*step,y,seamless);
    tmp[y*size+x]=sum/n;
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let sum=0;for(let d=-r;d<=r;d++)sum+=sampleHeight(tmp,size,x,y+d*step,seamless);
    out[y*size+x]=sum/n;
  }
  return out;
}

function filterBlur(h, size, radius, seamless) {
  if(radius<=0) return h;
  const out=new Float32Array(h.length);
  const r=Math.max(1,Math.round(radius));
  const w=seamless;
  const kernel=1.0/((2*r+1)*(2*r+1));
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    let sum=0;
    for(let dy=-r;dy<=r;dy++) for(let dx=-r;dx<=r;dx++){
      const sx=borderSample(x+dx,size,w),sy=borderSample(y+dy,size,w);
      sum+=h[sy*size+sx];
    }
    out[y*size+x]=sum*kernel;
  }
  return out;
}

function filterSharpen(h, size, amount, seamless) {
  if(amount<=0) return h;
  const blurred=filterBlur(h,size,1,seamless);
  const out=new Float32Array(h.length);
  for(let i=0;i<h.length;i++) out[i]=clamp01(h[i]+(h[i]-blurred[i])*amount);
  return out;
}

function filterThreshold(h, threshold) {
  const out=new Float32Array(h.length);
  for(let i=0;i<h.length;i++) out[i]=h[i]>=threshold?1.0:0.0;
  return out;
}

function filterPosterize(h, steps) {
  if(steps<=1) return h;
  const out=new Float32Array(h.length);
  const s=steps-1;
  for(let i=0;i<h.length;i++) out[i]=Math.round(h[i]*s)/s;
  return out;
}

function applyFilters(h, size, filters, seamless, reference = false) {
  let out=h;
  if(!filters||!filters.enabled) return out;
  if(filters.blur>0) out=(reference?filterReferenceBlur:filterBlur)(out,size,filters.blur,seamless);
  if(filters.sharpen>0) {
    if(reference){const blurred=filterReferenceBlur(out,size,1,seamless);out=out.map((v,i)=>clamp01(v+(v-blurred[i])*filters.sharpen));}
    else out=filterSharpen(out,size,filters.sharpen,seamless);
  }
  if(filters.useThreshold) out=filterThreshold(out,filters.threshold);
  if(filters.posterize>0) out=filterPosterize(out,filters.posterize);
  return out;
}

export { BLEND_FN, blendLayers, applyLevels, borderSample, sampleHeight, filterBlur, filterSharpen, filterThreshold, filterPosterize, applyFilters };
