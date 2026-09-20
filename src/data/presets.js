const BUILTIN_PRESETS={
  "Rock":{noiseType:"perlin",scale:8,octaves:5,persistence:0.45,useFbm:true,useBlend:true,blend2Type:"worley",blendMode:"multiply",blendOpacity:0.6,blend2Scale:10,contrast:1.3},
  "Clouds":{noiseType:"domainWarp",scale:4,warpStrength:3,warpIterations:2,octaves:4,useFbm:true,gamma:1.5,contrast:0.8},
  "Cells":{noiseType:"worley",scale:12,worleyOutput:"f1",useFbm:false,invert:true},
  "Cracks":{noiseType:"worley",scale:10,worleyOutput:"f2-f1",useFbm:true,octaves:2,contrast:1.8},
  "Marble":{noiseType:"domainWarp",scale:6,warpStrength:5,warpIterations:3,octaves:5,useFbm:true,persistence:0.4},
  "Brick Wall":{noiseType:"brick",scale:6,patternMortar:0.06,patternRowOffset:0.5,useBlend:true,blend2Type:"perlin",blendMode:"overlay",blendOpacity:0.3,blend2Scale:12},
  "Tile Floor":{noiseType:"checker",scale:4,patternSoftness:0,useBlend:true,blend2Type:"perlin",blendMode:"overlay",blendOpacity:0.2,blend2Scale:20},
  "Fabric":{noiseType:"weave",scale:10,patternLineWidth:0.35,useBlend:true,blend2Type:"perlin",blendMode:"softLight",blendOpacity:0.4,blend2Scale:30},
  "Caustics":{noiseType:"worley",scale:8,worleyOutput:"f1",useFbm:true,octaves:3,persistence:0.4,invert:true,seamless:true,useBlend:true,blend2Type:"domainWarp",blendMode:"screen",blendOpacity:0.35,blend2Scale:6,contrast:1.4,gamma:1.3},
  "Wave":{noiseType:"perlin",scale:5,useFbm:true,octaves:4,persistence:0.4,lacunarity:2.2,seamless:true,outputType:"normal",normalStrength:3.0,contrast:0.9},
  "Foam":{noiseType:"worley",scale:14,worleyOutput:"f2-f1",useFbm:true,octaves:2,persistence:0.5,seamless:true,useBlend:true,blend2Type:"perlin",blendMode:"multiply",blendOpacity:0.4,blend2Scale:8,contrast:2.0,brightness:0.15,gamma:0.7},
  "Ripple":{noiseType:"concentric",scale:8,useBlend:true,blend2Type:"domainWarp",blendMode:"overlay",blendOpacity:0.5,blend2Scale:4,contrast:1.2},
};

export { BUILTIN_PRESETS };
