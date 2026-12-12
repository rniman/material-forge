import { fade, lerp, grad2D, grad4D, torusCoords } from './math.js';
function perlin2D(x, y, perm) {
  const xi = Math.floor(x) & 255, yi = Math.floor(y) & 255;
  const xf = x - Math.floor(x), yf = y - Math.floor(y);
  const u = fade(xf), v = fade(yf);
  const aa = perm[perm[xi]+yi], ab = perm[perm[xi]+yi+1];
  const ba = perm[perm[xi+1]+yi], bb = perm[perm[xi+1]+yi+1];
  return lerp(v, lerp(u, grad2D(aa,xf,yf), grad2D(ba,xf-1,yf)),
                 lerp(u, grad2D(ab,xf,yf-1), grad2D(bb,xf-1,yf-1)));
}

function perlin4D(x, y, z, w, perm) {
  const xi=Math.floor(x)&255, yi=Math.floor(y)&255, zi=Math.floor(z)&255, wi=Math.floor(w)&255;
  const xf=x-Math.floor(x), yf=y-Math.floor(y), zf=z-Math.floor(z), wf=w-Math.floor(w);
  const fu=fade(xf), fv=fade(yf), fs=fade(zf), ft=fade(wf);
  const P=perm, h=(a,b,c,d)=>P[P[P[P[a]+b]+c]+d], g=grad4D, L=lerp;
  const v0000=g(h(xi,yi,zi,wi),xf,yf,zf,wf), v1000=g(h(xi+1,yi,zi,wi),xf-1,yf,zf,wf);
  const v0100=g(h(xi,yi+1,zi,wi),xf,yf-1,zf,wf), v1100=g(h(xi+1,yi+1,zi,wi),xf-1,yf-1,zf,wf);
  const v0010=g(h(xi,yi,zi+1,wi),xf,yf,zf-1,wf), v1010=g(h(xi+1,yi,zi+1,wi),xf-1,yf,zf-1,wf);
  const v0110=g(h(xi,yi+1,zi+1,wi),xf,yf-1,zf-1,wf), v1110=g(h(xi+1,yi+1,zi+1,wi),xf-1,yf-1,zf-1,wf);
  const v0001=g(h(xi,yi,zi,wi+1),xf,yf,zf,wf-1), v1001=g(h(xi+1,yi,zi,wi+1),xf-1,yf,zf,wf-1);
  const v0101=g(h(xi,yi+1,zi,wi+1),xf,yf-1,zf,wf-1), v1101=g(h(xi+1,yi+1,zi,wi+1),xf-1,yf-1,zf,wf-1);
  const v0011=g(h(xi,yi,zi+1,wi+1),xf,yf,zf-1,wf-1), v1011=g(h(xi+1,yi,zi+1,wi+1),xf-1,yf,zf-1,wf-1);
  const v0111=g(h(xi,yi+1,zi+1,wi+1),xf,yf-1,zf-1,wf-1), v1111=g(h(xi+1,yi+1,zi+1,wi+1),xf-1,yf-1,zf-1,wf-1);
  const x1=L(fu,v0000,v1000),x2=L(fu,v0100,v1100),x3=L(fu,v0010,v1010),x4=L(fu,v0110,v1110);
  const x5=L(fu,v0001,v1001),x6=L(fu,v0101,v1101),x7=L(fu,v0011,v1011),x8=L(fu,v0111,v1111);
  return L(ft, L(fs, L(fv,x1,x2), L(fv,x3,x4)), L(fs, L(fv,x5,x6), L(fv,x7,x8)));
}

function valueNoise2D(x, y, perm) {
  const xi=Math.floor(x)&255, yi=Math.floor(y)&255;
  const xf=x-Math.floor(x), yf=y-Math.floor(y);
  const u=fade(xf), v=fade(yf);
  return lerp(v, lerp(u, perm[perm[xi]+yi]/255, perm[perm[xi+1]+yi]/255),
                 lerp(u, perm[perm[xi]+yi+1]/255, perm[perm[xi+1]+yi+1]/255));
}

function valueNoise4D(x, y, z, w, perm) {
  const P=perm, h=(a,b,c,d)=>P[P[P[P[a&255]+(b&255)]+(c&255)]+(d&255)]/255;
  const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),wi=Math.floor(w);
  const xf=x-xi,yf=y-yi,zf=z-zi,wf=w-wi;
  const fu=fade(xf),fv=fade(yf),fs=fade(zf),ft=fade(wf),L=lerp;
  const c=[];
  for(let dw=0;dw<2;dw++) for(let dz=0;dz<2;dz++) for(let dy=0;dy<2;dy++) for(let dx=0;dx<2;dx++)
    c.push(h(xi+dx,yi+dy,zi+dz,wi+dw));
  const x1=L(fu,c[0],c[1]),x2=L(fu,c[2],c[3]),x3=L(fu,c[4],c[5]),x4=L(fu,c[6],c[7]);
  const x5=L(fu,c[8],c[9]),x6=L(fu,c[10],c[11]),x7=L(fu,c[12],c[13]),x8=L(fu,c[14],c[15]);
  return L(ft, L(fs, L(fv,x1,x2), L(fv,x3,x4)), L(fs, L(fv,x5,x6), L(fv,x7,x8)));
}

function hash2f(ix, iy, seed) {
  let h = ix*374761393+iy*668265263+seed*1274126177;
  h = ((h^(h>>13))*1274126177)|0;
  return ((h^(h>>16))>>>0)/4294967296;
}

function worleyCore(x, y, seed, metric, output, cellWrap, exact = true) {
  const xi=Math.floor(x), yi=Math.floor(y);
  let d1=1e10, d2=1e10;
  // After 3x3, an unvisited feature is at least one cell plus the
  // distance to the closest edge away. Two features are always within
  // Manhattan distance 2 (own cell and neighbour across that edge).
  for (let radius = 1; radius <= 2; radius++) {
    if (radius === 2) {
      if (!exact) break;
      const fx = x - xi, fy = y - yi;
      if ((output === 'f1' ? d1 : d2) <= 1 + Math.min(fx, 1 - fx, fy, 1 - fy)) break;
    }
    for (let dx=-radius;dx<=radius;dx++) for (let dy=-radius;dy<=radius;dy++) {
      if (radius === 2 && Math.abs(dx) < 2 && Math.abs(dy) < 2) continue;
      const cx=xi+dx, cy=yi+dy;
      const wcx=cellWrap?((cx%cellWrap)+cellWrap)%cellWrap:cx;
      const wcy=cellWrap?((cy%cellWrap)+cellWrap)%cellWrap:cy;
      const px=cx+hash2f(wcx,wcy,seed), py=cy+hash2f(wcx,wcy,seed+7919);
      const ddx=x-px, ddy=y-py;
      let dist;
      if(metric==="manhattan") dist=Math.abs(ddx)+Math.abs(ddy);
      else if(metric==="chebyshev") dist=Math.max(Math.abs(ddx),Math.abs(ddy));
      else dist=Math.sqrt(ddx*ddx+ddy*ddy);
      if(dist<d1){d2=d1;d1=dist;} else if(dist<d2) d2=dist;
    }
  }
  return output==="f2"?d2:output==="f2-f1"?d2-d1:d1;
}

// ---- fBm ----
function fbm2D(fn, x, y, oct, lac, pers, ...extra) {
  let v=0,a=1,f=1,m=0;
  for(let i=0;i<oct;i++){v+=fn(x*f,y*f,...extra)*a;m+=a;a*=pers;f*=lac;}
  return v/m;
}
function fbm4D(fn, x, y, z, w, oct, lac, pers, perm) {
  let v=0,a=1,f=1,m=0;
  for(let i=0;i<oct;i++){v+=fn(x*f,y*f,z*f,w*f,perm)*a;m+=a;a*=pers;f*=lac;}
  return v/m;
}

function domainWarp(x, y, str, iter, perm, oct, lac, pers, seamless, u, v, scale) {
  let px=x, py=y;
  if (seamless) {
    const [tx,ty,tz,tw]=torusCoords(u,v,scale);
    let ox=0,oy=0;
    for(let i=0;i<iter;i++){
      ox=fbm4D(perlin4D,tx+ox,ty+ox,tz+5.2,tw+1.3,oct,lac,pers,perm);
      oy=fbm4D(perlin4D,tx+oy+3.7,ty+oy+7.1,tz,tw,oct,lac,pers,perm);
      ox*=str; oy*=str;
    }
    return fbm4D(perlin4D,tx+ox,ty+oy,tz,tw,oct,lac,pers,perm);
  }
  for(let i=0;i<iter;i++){
    const ox=fbm2D(perlin2D,px,py,oct,lac,pers,perm);
    const oy=fbm2D(perlin2D,px+5.2,py+1.3,oct,lac,pers,perm);
    px=x+ox*str; py=y+oy*str;
  }
  return fbm2D(perlin2D,px,py,oct,lac,pers,perm);
}


export { perlin2D, perlin4D, valueNoise2D, valueNoise4D, hash2f, worleyCore, fbm2D, fbm4D, domainWarp };
