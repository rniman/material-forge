import { clamp01, lerp } from './math.js';
function sampleRamp(ramp, t) {
  t=clamp01(t);
  if(t<=ramp[0].pos) return ramp[0];
  if(t>=ramp[ramp.length-1].pos) return ramp[ramp.length-1];
  for(let i=0;i<ramp.length-1;i++){
    if(t>=ramp[i].pos&&t<=ramp[i+1].pos){
      const f=(t-ramp[i].pos)/(ramp[i+1].pos-ramp[i].pos);
      return{r:Math.round(lerp(f,ramp[i].r,ramp[i+1].r)),g:Math.round(lerp(f,ramp[i].g,ramp[i+1].g)),b:Math.round(lerp(f,ramp[i].b,ramp[i+1].b))};
    }
  }
  return ramp[ramp.length-1];
}

function applyColorRamp(h, size, ramp) {
  const data=new Uint8ClampedArray(size*size*4);
  for(let i=0;i<size*size;i++){const c=sampleRamp(ramp,h[i]);const idx=i*4;data[idx]=c.r;data[idx+1]=c.g;data[idx+2]=c.b;data[idx+3]=255;}
  return data;
}


export { sampleRamp, applyColorRamp };
