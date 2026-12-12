export const usesUvSampling = params => params.generatorMode === 'v5' || params.generatorMode === 'stable';

export function toRenderParams(settings) {
  const {noiseType,scale,seed,octaves,lacunarity,persistence,useFbm,seamless,worleyOutput,distanceMetric,warpStrength,warpIterations,outputType,normalStrength,aoRadius,aoIntensity,curvatureStrength,brightness,contrast,gamma,useBlend,blendMode,blendOpacity,blend2Type,blend2Scale,blend2Seed,useColorRamp,colorRampPreset,patternMortar,patternRowOffset,patternAngle,patternLineWidth,patternSoftness,patternEdgeWidth,patternDotSize,filterEnabled,filterBlurAmt,filterSharpenAmt,filterUseThreshold,filterThreshold,filterPosterizeSteps,useChannelPack,packR,packG,packB,packA,packInvR,packInvG,packInvB,packInvA,resolution,channelMode,invert,textureName} = settings;
const packChannels=[
    {source:packR,invert:packInvR},{source:packG,invert:packInvG},
    {source:packB,invert:packInvB},{source:packA,invert:packInvA}
  ];

  const actualOutput=(useColorRamp&&outputType==="height")?"colorRamp":outputType;
  return {
    generatorMode: settings.generatorMode ?? 'legacy',
    noiseType,scale,seed,octaves,lacunarity,persistence,useFbm,seamless,
    worleyOutput,distanceMetric,warpStrength,warpIterations,
    patternMortar,patternRowOffset,patternAngle,patternLineWidth,patternSoftness,patternEdgeWidth,patternDotSize,
    outputType:actualOutput,normalStrength,aoRadius,aoIntensity,curvatureStrength,
    brightness,contrast,gamma,channelMode,invert,useBlend,
    filters:filterEnabled?{enabled:true,blur:filterBlurAmt,sharpen:filterSharpenAmt,useThreshold:filterUseThreshold,threshold:filterThreshold,posterize:filterPosterizeSteps}:{enabled:false},
    blendParams:useBlend?{mode:blendMode,opacity:blendOpacity,
      layer2:{noiseType:blend2Type,scale:blend2Scale,seed:blend2Seed,octaves,lacunarity,persistence,useFbm,seamless,worleyOutput,distanceMetric,warpStrength,warpIterations,patternMortar,patternRowOffset,patternAngle,patternLineWidth,patternSoftness,patternEdgeWidth,patternDotSize}}:null,
    useColorRamp,colorRampPreset,
    useChannelPack,packChannels,
  };
}
