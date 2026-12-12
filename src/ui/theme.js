const FONT=`system-ui,-apple-system,'Segoe UI','Malgun Gothic',sans-serif`;
const C={bg:"#101216",panel:"#191C22",panelBorder:"#343A45",input:"#252A32",inputBorder:"#627189",accent:"#78AEF5",accentDim:"#78AEF5",text:"#E8EBF0",textDim:"#A0A9B8",textBright:"#ffffff",export:"#24733c",exportHover:"#2c8648"};
const OUTPUT_COLORS={baseColor:"#ffbb70",roughness:"#76df9b",height:"#78AEF5",normal:"#ffab85",ao:"#cbb0ff",curvature:"#76df9b",edge:"#e0b5ff",colorRamp:"#ffbb70",packed:"#cbb0ff"};
const inputStyle={width:"100%",padding:"8px 10px",background:C.input,border:`1px solid ${C.inputBorder}`,borderRadius:6,color:C.text,fontSize:14,fontFamily:FONT,boxSizing:"border-box"};
const smallBtnStyle={padding:"8px 12px",background:C.input,border:`1px solid ${C.inputBorder}`,borderRadius:6,color:C.text,fontSize:13,fontFamily:FONT,cursor:"pointer"};

export { FONT, C, OUTPUT_COLORS, inputStyle, smallBtnStyle };
