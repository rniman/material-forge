import { zipSync, strToU8 } from 'fflate';
import { validateSettings, createDocument } from '../settings/schema.js';
import { toRenderParams } from '../settings/render-params.js';
import { createRenderer } from '../core/cached-renderer.js';
import { encodePng } from '../output/png-bytes.js';
import { fileStem, mapFilename } from '../output/names.js';

export const OUTPUT_MAPS=['height','normal','ao','curvature','edge','colorRamp','packed'];

export function createJobRunner(limit) {
  const renderer=createRenderer(limit);
  function run(job,progress=()=>{}) {
    const settings=validateSettings(job.settings), params=toRenderParams(settings);
    if(job.kind==='preview') {
      if(![96,256].includes(job.size))throw new Error('미리보기 해상도가 잘못되었습니다.');
      progress({stage:'미리보기 계산',done:0,total:1});
      const start=performance.now();
      const pixels=renderer.render(params,job.size,settings.useChannelPack).slice();
      return {kind:'preview',pixels,size:job.size,ms:performance.now()-start};
    }
    if(!['png','zip'].includes(job.kind))throw new Error('지원하지 않는 출력 작업입니다.');
    const maps=job.maps;
    if(!Array.isArray(maps)||!maps.length||maps.length>7||new Set(maps).size!==maps.length||maps.some(map=>!OUTPUT_MAPS.includes(map)))throw new Error('출력 맵 선택이 잘못되었습니다.');
    if(job.kind==='png'&&maps.length!==1)throw new Error('단일 PNG에는 맵 하나를 선택하세요.');
    const size=Number(settings.resolution),files={},total=maps.length*2+1;
    const stem=fileStem(settings);
    for(const [index,map] of maps.entries()) {
      progress({stage:`${map} 계산`,done:index*2,total});
      const pixels=renderer.render({...params,outputType:map==='packed'?params.outputType:map},size,map==='packed');
      progress({stage:`${map} PNG 인코딩`,done:index*2+1,total});
      const filename=mapFilename(settings,map,size);
      const bytes=encodePng(pixels,size);
      if(job.kind==='png')return {kind:'download',bytes,filename,type:'image/png'};
      files[filename]=bytes;
    }
    files['project.json']=strToU8(JSON.stringify(createDocument(settings),null,2)+'\n');
    files['manifest.json']=strToU8(JSON.stringify({maps,size,channelMode:settings.channelMode,invert:settings.invert,packChannels:params.packChannels,
      notes:'Height/반전 Height는 Roughness/Smoothness가 아닙니다. Normal Invert는 R/G 반전입니다. 생성기 모드와 강도 기준은 project.json 및 도움말을 참조하세요. 호환 v3의 Packed 상수 제한은 유지됩니다.'},null,2));
    progress({stage:'ZIP 묶기',done:maps.length*2,total});
    const bytes=zipSync(files,{level:0,mtime:new Date(2000,0,1)});
    return {kind:'download',bytes,filename:`${stem}_${size}x${size}_s${settings.seed}.zip`,type:'application/zip'};
  }
  return {run,renderer};
}
