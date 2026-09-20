const FONT=`'JetBrains Mono','Fira Code','SF Mono','Cascadia Code',monospace`;
const C={bg:"#0d0f14",panel:"#141821",panelBorder:"#1e2433",input:"#0d0f14",inputBorder:"#2a3244",accent:"#4ea8de",accentDim:"#2b6b94",text:"#c9d1d9",textDim:"#9ca9ba",textBright:"#ecf0f5",export:"#2ea043",exportHover:"#3fb950"};
const OUTPUT_COLORS={height:"#4ea8de",normal:"#da7756",ao:"#b392f0",curvature:"#56d364",edge:"#d2a8ff",colorRamp:"#f0883e",packed:"#7c4dbd"};
const inputStyle={width:"100%",padding:"7px 10px",background:C.input,border:`1px solid ${C.inputBorder}`,borderRadius:4,color:C.text,fontSize:12,fontFamily:FONT,boxSizing:"border-box"};
const smallBtnStyle={padding:"7px 12px",background:C.inputBorder,border:"none",borderRadius:4,color:C.text,fontSize:11,fontFamily:FONT,cursor:"pointer"};

export { FONT, C, OUTPUT_COLORS, inputStyle, smallBtnStyle };
