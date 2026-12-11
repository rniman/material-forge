import { clamp01 } from './math.js';
import { sampleHeight } from './filters.js';
// ySign=1 preserves the texture generator's image-down Y; -1 emits image-up Y.
function computeNormalMap(h, size, strength, seamless, step = 1, ySign = 1) {
  const data=new Uint8ClampedArray(size*size*4), w=seamless;
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const at=(dx,dy)=>sampleHeight(h,size,x+dx*step,y+dy*step,w);
    const tl=at(-1,-1),tc=at(0,-1),tr=at(1,-1);
    const ml=at(-1,0),mr=at(1,0);
    const bl=at(-1,1),bc=at(0,1),br=at(1,1);
    const dX=(tr+2*mr+br)-(tl+2*ml+bl),dY=(bl+2*bc+br)-(tl+2*tc+tr);
    const nx=-dX*strength,ny=-dY*strength*ySign,nz=1.0;
    const len=Math.sqrt(nx*nx+ny*ny+nz*nz);
    const idx=(y*size+x)*4;
    data[idx]=Math.floor((nx/len*0.5+0.5)*255);
    data[idx+1]=Math.floor((ny/len*0.5+0.5)*255);
    data[idx+2]=Math.floor((nz/len*0.5+0.5)*255);
    data[idx+3]=255;
  }
  return data;
}

function computeAO(h, size, radius, intensity, seamless, step = 1) {
  const out=new Float32Array(size*size),r=Math.max(1,Math.round(radius)),w=seamless;
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const center=h[y*size+x]; let sum=0,count=0;
    for(let dy=-r;dy<=r;dy++) for(let dx=-r;dx<=r;dx++){
      if(dx===0&&dy===0) continue;
      const diff=sampleHeight(h,size,x+dx*step,y+dy*step,w)-center;
      if(diff>0) sum+=diff; count++;
    }
    out[y*size+x]=clamp01(1.0-(sum/count)*intensity);
  }
  return out;
}

function computeCurvature(h, size, strength, seamless, step = 1) {
  const out=new Float32Array(size*size),w=seamless;
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const at=(dx,dy)=>sampleHeight(h,size,x+dx*step,y+dy*step,w);
    const c=h[y*size+x];
    out[y*size+x]=clamp01((at(-1,0)+at(1,0)+at(0,-1)+at(0,1)-4*c)*strength+0.5);
  }
  return out;
}

function computeEdge(h, size, strength, seamless, step = 1) {
  const curv=computeCurvature(h,size,strength,seamless,step);
  const out=new Float32Array(size*size);
  for(let i=0;i<curv.length;i++) out[i]=clamp01(1.0-curv[i]*2);
  return out;
}


export { computeNormalMap, computeAO, computeCurvature, computeEdge };
