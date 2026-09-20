const DEFAULTS={
  generatorMode:"stable",
  noiseType:"perlin",scale:6,seed:42,octaves:4,lacunarity:2.0,persistence:0.5,useFbm:true,seamless:false,
  worleyOutput:"f1",distanceMetric:"euclidean",warpStrength:2.0,warpIterations:2,
  outputType:"height",normalStrength:4.0,aoRadius:4,aoIntensity:8.0,curvatureStrength:10.0,
  brightness:0,contrast:1.0,gamma:1.0,
  useBlend:false,blendMode:"multiply",blendOpacity:0.5,blend2Type:"worley",blend2Scale:8,blend2Seed:777,
  useColorRamp:false,colorRampPreset:"terrain",
  patternMortar:0.05,patternRowOffset:0.5,patternAngle:0,patternLineWidth:0.1,patternSoftness:0,patternEdgeWidth:0.45,patternDotSize:0.3,
  filterEnabled:false,filterBlurAmt:0,filterSharpenAmt:0,filterUseThreshold:false,filterThreshold:0.5,filterPosterizeSteps:0,
  useChannelPack:false,packR:"height",packG:"ao",packB:"curvature",packA:"const1",
  packInvR:false,packInvG:false,packInvB:false,packInvA:false,
  resolution:"1024",channelMode:"grayscale",invert:false,textureName:"",
};

export { DEFAULTS };
