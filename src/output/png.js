import { renderOutput, renderChannelPacked } from '../core/render.js';
export function formatFilename(mapType, res, {textureName, noiseType, seed}) {
  const prefix=textureName.trim()?textureName.trim()+"_":"";
  return `${prefix}${noiseType}_${mapType}_${res}x${res}_s${seed}.png`;
}
function downloadPixels(pixels,res,filename,onComplete=()=>{}) {
  return new Promise((resolve,reject)=>{
    const canvas=document.createElement("canvas");canvas.width=res;canvas.height=res;
    const context=canvas.getContext("2d");
    if(!context)throw new Error("Canvas 2D를 사용할 수 없습니다.");
    context.putImageData(new ImageData(pixels,res,res),0,0);
    canvas.toBlob(blob=>{
      let url;
      try {
        if(!blob)throw new Error("PNG 인코딩에 실패했습니다. 해상도를 낮춰 다시 시도하세요.");
        url=URL.createObjectURL(blob);
        const anchor=document.createElement("a");anchor.href=url;anchor.download=filename;
        anchor.click();onComplete();resolve();
      } catch(error){reject(error);}
      finally{if(url)URL.revokeObjectURL(url);}
    },"image/png");
  });
}

export function createSingleMapExporter(meta) {
  return async(params,res,mapType)=>downloadPixels(renderOutput(params,res),res,formatFilename(mapType,res,meta));
}

export async function exportPackedMap(params,res,packChannels,{textureName,seed},onComplete) {
  const prefix=textureName.trim()?textureName.trim()+"_":"";
  const chLabel=packChannels.map(ch=>ch.source.replace("const","c").substring(0,3)).join("");
  return downloadPixels(renderChannelPacked(params,res,packChannels),res,`${prefix}packed_${chLabel}_${res}x${res}_s${seed}.png`,onComplete);
}
