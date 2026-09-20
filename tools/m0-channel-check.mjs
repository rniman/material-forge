// Small independent semantic checks complement the captured image hashes.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const html=fs.readFileSync(path.join(root,'validation/m0/source.html'),'utf8');
const core=html.slice(html.indexOf('const fade ='),html.indexOf('//  UI COMPONENTS'));
const api=process.argv.includes('--modules') ? {
  ...(await import('../src/core/render.js')),
  ...(await import('../src/core/color.js')),
  ...(await import('../src/data/ramps.js')),
} : new Function(`${core}\nreturn {renderOutput,renderChannelPacked,generateBaseHeights,applyColorRamp,RAMP_PRESETS};`)();
const settings=JSON.parse(fs.readFileSync(path.join(root,'validation/m0/cases.json'),'utf8')).cases[0].settings;
const p={...settings,filters:{enabled:false},blendParams:null};
const n=32,checks=[];
const check=(name,pass,detail={})=>checks.push({name,pass,...detail});
const maxError=(a,b)=>a.reduce((m,v,i)=>Math.max(m,Math.abs(v-b[i])),0);
const rgba=api.renderOutput({...p,channelMode:'rgba'},n);
const rgbaInv=api.renderOutput({...p,channelMode:'rgba',invert:true},n);
const rgbaErr=maxError(rgbaInv,rgba.map(v=>255-v));
check('RGBA inversion includes alpha, within quantization tolerance',rgbaErr<=1,{maxByteError:rgbaErr});
const h=api.generateBaseHeights(p,n);
const ramp=api.applyColorRamp(h.map(v=>1-v),n,api.RAMP_PRESETS[p.colorRampPreset]);
check('Color Ramp inversion samples reversed height',maxError(ramp,api.renderOutput({...p,outputType:'colorRamp',invert:true},n))===0);
const channels=sources=>sources.map(source=>({source,invert:false}));
const normal=api.renderOutput({...p,outputType:'normal'},n);
const packed=api.renderChannelPacked(p,n,channels(['normalR','normalG','normalB','height']));
let normalError=0;
for(let i=0;i<n*n;i++)for(let ch=0;ch<3;ch++)normalError=Math.max(normalError,Math.abs(normal[i*4+ch]-packed[i*4+ch]));
check('Normal+H RGB matches Normal within float quantization',normalError<=1,{maxByteError:normalError});
for(const [id,key,map] of [['normal-zero','normalStrength','normalR'],['ao-zero','aoIntensity','ao'],['curvature-zero','curvatureStrength','curvature']]){
  const pp={...p,[key]:0};
  const type=map==='normalR'?'normal':map;
  const single=api.renderOutput({...pp,outputType:type},n),pk=api.renderChannelPacked(pp,n,channels([map,map,map,'const1']));
  let error=0;for(let i=0;i<n*n;i++)error=Math.max(error,Math.abs(single[i*4]-pk[i*4]));
  check(`${id}: Packed matches single output`,error<=1,{maxByteError:error,knownIssue:true,note:'Function-level zero input probe; UI reachability must be checked separately.'});
}
const destination=path.resolve(root,process.argv[2]||'validation/m0/channel-checks.json');
if(!destination.startsWith(root+path.sep))throw Error('Output must stay within project.');
if(fs.existsSync(destination))throw Error('Refusing to overwrite recorded checks.');
fs.writeFileSync(destination,JSON.stringify({runtime:process.version,size:n,checks},null,2)+'\n');
console.log(JSON.stringify(checks,null,2));
if(checks.some(c=>!c.pass&&!c.knownIssue))process.exitCode=1;
