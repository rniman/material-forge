export const fileStem=settings=>(settings.textureName.trim()||'material-forge').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/g,'').slice(0,80)||'material-forge';
export const mapFilename=(settings,map,size=Number(settings.resolution))=>`${fileStem(settings)}_${map}_${size}x${size}_s${settings.seed}.png`;
