const NOISE_GROUPS=[
  {label:"Noise",options:[
    {value:"perlin",label:"Perlin"},{value:"value",label:"Value"},
    {value:"worley",label:"Worley / Cellular"},{value:"domainWarp",label:"Domain Warping"}]},
  {label:"Pattern",options:[
    {value:"brick",label:"Brick"},{value:"checker",label:"Checker"},
    {value:"hexagon",label:"Hexagon"},{value:"grid",label:"Grid"},
    {value:"stripes",label:"Stripes"},{value:"weave",label:"Weave"},
    {value:"dots",label:"Dots"},{value:"scales",label:"Scales"},
    {value:"crosshatch",label:"Crosshatch"},{value:"scratches",label:"Scratches"},
    {value:"herringbone",label:"Herringbone"},{value:"spiral",label:"Spiral"},
    {value:"truchet",label:"Truchet"}]},
  {label:"Gradient",options:[
    {value:"gradientLinear",label:"Linear"},{value:"gradientRadial",label:"Radial"},
    {value:"gradientDiamond",label:"Diamond"},{value:"concentric",label:"Concentric Rings"}]},
];
const BLEND_MODE_OPTIONS=[
  {value:"multiply",label:"Multiply"},{value:"add",label:"Add"},
  {value:"screen",label:"Screen"},{value:"overlay",label:"Overlay"},
  {value:"subtract",label:"Subtract"},{value:"difference",label:"Difference"},
  {value:"softLight",label:"Soft Light"},{value:"lerp",label:"Lerp (Mix)"},
];

const PACK_PRESETS=[
  ["UE5 ORM",{r:"ao",g:"height",b:"const0",a:"const1"}],
  ["Unity Mask",{r:"const0",g:"ao",b:"const0",a:"height",ia:true}],
  ["HN-AO-CV",{r:"height",g:"ao",b:"curvature",a:"const1"}],
  ["Normal+H",{r:"normalR",g:"normalG",b:"normalB",a:"height"}],
];

export { NOISE_GROUPS, BLEND_MODE_OPTIONS, PACK_PRESETS };
