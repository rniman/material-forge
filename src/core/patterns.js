import { clamp01, lerp, TWO_PI } from './math.js';
import { hash2f } from './noise.js';
import { cellRandom } from './materials/seed.js';
function smoothEdge(x,w){return w<=0?1.0:clamp01(x/w);}

function patternBrick(u, v, scale, mortarW, rowOffset) {
  const x=u*scale,y=v*scale,row=Math.floor(y);
  const bx=(x+((row%2===0)?0:rowOffset))%1.0, by=y%1.0;
  const mx=mortarW, my=mortarW*0.7;
  if(bx<mx||bx>1.0-mx||by<my||by>1.0-my) return 0.0;
  return 1.0;
}

function patternChecker(u, v, scale, softness) {
  const x=u*scale, y=v*scale;
  if(!softness||softness<=0) return((Math.floor(x)+Math.floor(y))%2===0)?1.0:0.0;
  const fx=x%1.0, fy=y%1.0, s=softness*0.5;
  const sx=smoothEdge(fx,s)*smoothEdge(1.0-fx,s);
  const sy=smoothEdge(fy,s)*smoothEdge(1.0-fy,s);
  const base=((Math.floor(x)+Math.floor(y))%2===0)?1.0:0.0;
  return lerp(sx*sy,0.5,base);
}

function patternHexagon(u, v, scale, edgeW) {
  const sx=u*scale*1.7320508, sy=v*scale;
  const row=Math.floor(sy/1.5);
  const hx=(sx+((row%2===0)?0:0.8660254))%1.7320508, hy=sy%1.5;
  const dx=Math.abs(hx-0.8660254), dy=Math.abs(hy-0.75);
  const dist=Math.sqrt(dx*dx+dy*dy);
  const e=edgeW||0.45;
  return clamp01((e-dist)/(e*0.2));
}

// A tiled ramp rises through the centre and returns smoothly across the seam.
function tiledRamp(t) {
  const phase = 1 - Math.abs(((t + 0.75) % 1) * 2 - 1);
  return phase * phase * (3 - 2 * phase);
}

function patternGradientLinear(u, v, angle, seamless = false) {
  const direction = angle % 360;
  const x = seamless ? tiledRamp(u) : u, y = seamless ? tiledRamp(v) : v;
  // Keep the perpendicular axis exactly constant at cardinal angles.
  if (direction === 0) return x;
  if (direction === 90) return y;
  if (direction === 180) return 1 - x;
  if (direction === 270) return 1 - y;
  const rad = direction * Math.PI / 180;
  const dx = Math.cos(rad), dy = Math.sin(rad);
  // Project about the centre, normalized by the full projected width of the square.
  return clamp01(0.5 + ((x - 0.5) * dx + (y - 0.5) * dy) / (Math.abs(dx) + Math.abs(dy)));
}

export function legacyGradientLinear(u, v, angle) {
  const rad=angle*Math.PI/180;
  return clamp01(u*Math.cos(rad)+v*Math.sin(rad));
}

function patternGradientRadial(u, v) {
  const dx=u-0.5, dy=v-0.5;
  return clamp01(1.0-Math.sqrt(dx*dx+dy*dy)*2.0);
}

function patternGradientDiamond(u, v) {
  return clamp01(1.0-(Math.abs(u-0.5)+Math.abs(v-0.5)));
}

function patternConcentric(u, v, scale) {
  const dx=u-0.5, dy=v-0.5;
  return(Math.sin(Math.sqrt(dx*dx+dy*dy)*scale*TWO_PI)*0.5+0.5);
}

function patternGrid(u, v, scale, lineWidth, angle) {
  const rad=angle*Math.PI/180;
  const rx=u*Math.cos(rad)+v*Math.sin(rad), ry=-u*Math.sin(rad)+v*Math.cos(rad);
  const fx=Math.abs(((rx*scale)%1.0+1.0)%1.0-0.5)*2.0;
  const fy=Math.abs(((ry*scale)%1.0+1.0)%1.0-0.5)*2.0;
  return(fx<lineWidth||fy<lineWidth)?0.0:1.0;
}

function patternStripes(u, v, scale, lineWidth, angle) {
  const rad=angle*Math.PI/180;
  const t=u*Math.cos(rad)+v*Math.sin(rad);
  const f=Math.abs(((t*scale)%1.0+1.0)%1.0-0.5)*2.0;
  return f<lineWidth?0.0:1.0;
}

function patternWeave(u, v, scale, lineWidth) {
  const x=u*scale, y=v*scale;
  const fx=(x%1.0+1.0)%1.0, fy=(y%1.0+1.0)%1.0;
  const lw=lineWidth*0.5;
  const hStripe=(fy>0.5-lw&&fy<0.5+lw);
  const vStripe=(fx>0.5-lw&&fx<0.5+lw);
  if(!hStripe&&!vStripe) return 0.0;
  if(hStripe&&vStripe) return((Math.floor(x)+Math.floor(y))%2===0)?0.7:1.0;
  return 0.85;
}

function patternDots(u, v, scale, dotSize) {
  const x=(u*scale)%1.0, y=(v*scale)%1.0;
  const dx=x-0.5, dy=y-0.5;
  const dist=Math.sqrt(dx*dx+dy*dy);
  const r=dotSize||0.3;
  return clamp01((r-dist)/(r*0.15));
}

function patternScales(u, v, scale) {
  const x=u*scale, y=v*scale;
  const row=Math.floor(y);
  const ox=(row%2===0)?0:0.5;
  const cx=Math.floor(x+ox)+0.5-ox, cy=row+1.0;
  const dx=(u*scale-cx), dy=(v*scale-cy);
  const dist=Math.sqrt(dx*dx+dy*dy*4.0);
  return clamp01(1.0-dist*1.2);
}

function patternCrosshatch(u, v, scale, lineWidth, angle) {
  const a1=angle*Math.PI/180, a2=(angle+90)*Math.PI/180;
  const t1=u*Math.cos(a1)+v*Math.sin(a1);
  const t2=u*Math.cos(a2)+v*Math.sin(a2);
  const f1=Math.abs(((t1*scale)%1.0+1.0)%1.0-0.5)*2.0;
  const f2=Math.abs(((t2*scale)%1.0+1.0)%1.0-0.5)*2.0;
  const s1=f1<lineWidth?0.0:1.0;
  const s2=f2<lineWidth?0.0:1.0;
  return s1*s2;
}

function patternScratches(u, v, scale, density, angle, seed) {
  const rad=angle*Math.PI/180;
  const ru=u*Math.cos(rad)+v*Math.sin(rad), rv=-u*Math.sin(rad)+v*Math.cos(rad);
  const x=ru*scale, y=rv*scale*density;
  let val=1.0;
  const row=Math.floor(y);
  for(let dy=-1;dy<=1;dy++){
    const r=row+dy;
    const h1=hash2f(r,0,seed), h2=hash2f(r,1,seed), h3=hash2f(r,2,seed);
    const sx=h1*scale, sw=0.3+h2*0.7, si=0.5+h3*0.5;
    const lx=x-sx;
    if(lx>0&&lx<sw){
      const fy=Math.abs((y-r)-0.5)*2.0;
      if(fy<0.15) val=Math.min(val,1.0-si*(1.0-fy/0.15));
    }
  }
  return clamp01(val);
}

function patternHerringbone(u, v, scale, lineWidth) {
  const x=u*scale, y=v*scale;
  const row=Math.floor(y), col=Math.floor(x);
  const fx=x-col, fy=y-row;
  const flip=(row+col)%2===0;
  const lw=lineWidth||0.1;
  // Diagonal stripe direction alternates per cell
  const d=flip?(fx+fy):(fx+(1.0-fy));
  const f=Math.abs((d%1.0+1.0)%1.0-0.5)*2.0;
  return f<lw?0.0:1.0;
}

function patternSpiral(u, v, scale) {
  const dx=u-0.5, dy=v-0.5;
  const angle=Math.atan2(dy,dx);
  const dist=Math.sqrt(dx*dx+dy*dy);
  const t=(angle/TWO_PI+0.5+dist*scale);
  return(Math.sin(t*TWO_PI)*0.5+0.5);
}

function patternTruchet(u, v, scale, seed, random = cellRandom) {
  const x=u*scale, y=v*scale;
  const cx=Math.floor(x), cy=Math.floor(y);
  const fx=x-cx, fy=y-cy;
  // Random flip per cell based on hash
  const flip=random(cx,cy,seed)>0.5;
  const ax=flip?fx:1.0-fx;
  // Distance to quarter-circle arcs at two corners
  const d1=Math.sqrt(ax*ax+fy*fy);
  const d2=Math.sqrt((1.0-ax)*(1.0-ax)+(1.0-fy)*(1.0-fy));
  const arc1=Math.abs(d1-0.5);
  const arc2=Math.abs(d2-0.5);
  const d=Math.min(arc1,arc2);
  return clamp01(1.0-d*8.0);
}

export { smoothEdge, patternBrick, patternChecker, patternHexagon, patternGradientLinear, patternGradientRadial, patternGradientDiamond, patternConcentric, patternGrid, patternStripes, patternWeave, patternDots, patternScales, patternCrosshatch, patternScratches, patternHerringbone, patternSpiral, patternTruchet };
