import React, { useId, useState, useEffect, useContext, useRef } from 'react';
import { HistoryGesture } from './history.jsx';
import { parseNumericInput } from '../settings/numeric.js';
import { FONT, C, OUTPUT_COLORS, inputStyle, smallBtnStyle } from './theme.js';
import { RAMP_PRESETS } from '../data/ramps.js';
function NumericInput({label,value,onChange,min,max,integer=false,id}) {
  const [draft,setDraft]=useState(String(value));
  const [error,setError]=useState("");
  useEffect(()=>{setDraft(String(value));setError("");},[value]);
  const commit=()=>{
    try{const next=parseNumericInput(draft,min,max,integer);onChange(next);setDraft(String(next));setError("");}
    catch(problem){setError(problem.message);}
  };
  return <div>
    <input id={id} aria-label={label} type="number" min={min} max={max} step={integer?1:"any"}
      value={draft} aria-invalid={!!error} aria-describedby={error?`${id}-error`:undefined}
      onChange={event=>setDraft(event.target.value)} onBlur={commit}
      onKeyDown={event=>{
        if(event.key==="Enter"){event.preventDefault();commit();}
        if(event.key==="Escape"){setDraft(String(value));setError("");}
      }} style={{...inputStyle,width:110,fontSize:13}}/>
    {error&&<p id={`${id}-error`} role="alert" className="input-error">{error} Esc로 기존 값 복원</p>}
  </div>;
}
function Slider({label,value,onChange,min,max,step=1,defaultValue,integer=false}){
  const id=useId();
  const gesture=useContext(HistoryGesture);
  const keyHeld=useRef(false);
  const rangeKeys=["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End","PageUp","PageDown"];
  const finish=()=>{keyHeld.current=false;gesture.end();};
  return(<div style={{marginBottom:11}}>
    <div style={{display:"flex",justifyContent:"space-between",gap:6,alignItems:"center",marginBottom:3}}>
      <label htmlFor={id} style={{fontSize:14,color:C.text}}>{label}</label>
      <NumericInput id={`${id}-number`} label={`${label} 직접 입력`} value={value} onChange={onChange} min={min} max={max} integer={integer}/>
    </div>
    <div style={{display:"flex",gap:8}}>
      <input id={id} type="range" min={Math.min(min,value)} max={Math.max(max,value)} step={step} value={value}
        onPointerDown={event=>{gesture.begin();event.currentTarget.setPointerCapture(event.pointerId);}}
        onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} onBlur={finish}
        onKeyDown={event=>{if(rangeKeys.includes(event.key)&&!keyHeld.current){keyHeld.current=true;gesture.begin();}}}
        onKeyUp={event=>{if(rangeKeys.includes(event.key))finish();}}
        onChange={event=>onChange(Number(event.target.value))} style={{minWidth:0,flex:1,accentColor:C.accent,cursor:"pointer"}}/>
      {defaultValue!==undefined&&<button type="button" aria-label={`${label} 기본값 복원`} onClick={()=>onChange(defaultValue)}>↺</button>}
    </div>
  </div>);
}
function Select({label,value,onChange,options}){
  const id=useId();
  return(<div style={{marginBottom:11}}>
    {label&&<label htmlFor={id} style={{display:"block",fontSize:14,color:C.text,letterSpacing:"0.05em",textTransform:"uppercase",marginBottom:3}}>{label}</label>}
    <select id={id} value={value} onChange={e=>onChange(e.target.value)} style={{...inputStyle,cursor:"pointer"}}>
      {options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </div>);
}
function GroupedSelect({label,value,onChange,groups,ariaLabel}){
  const id=useId();
  return(<div style={{marginBottom:11}}>
    {label&&<label htmlFor={id} style={{display:"block",fontSize:14,color:C.text,letterSpacing:"0.05em",textTransform:"uppercase",marginBottom:3}}>{label}</label>}
    <select id={id} aria-label={label?undefined:ariaLabel} value={value} onChange={e=>onChange(e.target.value)} style={{...inputStyle,cursor:"pointer"}}>
      {groups.map(g=><optgroup key={g.label} label={g.label}>
        {g.options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
      </optgroup>)}
    </select>
  </div>);
}
function Toggle({label,value,onChange}){
  return(<button type="button" role="switch" aria-checked={value} onClick={()=>onChange(!value)} style={{display:"flex",alignItems:"center",gap:8,marginBottom:10,cursor:"pointer",fontSize:14,color:C.text,border:0,background:"transparent",fontFamily:FONT,textAlign:"left"}}>
    <span aria-hidden="true" style={{width:36,height:20,borderRadius:10,position:"relative",background:value?C.accent:C.inputBorder,transition:"background 0.2s",flexShrink:0}}>
      <span style={{width:16,height:16,borderRadius:8,background:"#fff",position:"absolute",top:2,left:value?18:2,transition:"left 0.2s"}}/>
    </span>{label}
  </button>);
}
function SectionHeader({children,collapsed,onToggle}){
  if(onToggle===undefined) return <div style={{fontSize:13,fontWeight:700,color:C.textBright,letterSpacing:"0.02em",textTransform:"uppercase",marginBottom:7,marginTop:22,borderBottom:`1px solid ${C.panelBorder}`,paddingBottom:10}}>{children}</div>;
  return <button type="button" aria-expanded={!collapsed} onClick={onToggle} style={{width:"100%",border:0,background:"transparent",fontFamily:FONT,textAlign:"left",fontSize:13,fontWeight:700,color:C.textBright,letterSpacing:"0.02em",textTransform:"uppercase",marginBottom:collapsed?4:7,marginTop:22,borderBottom:`1px solid ${C.panelBorder}`,paddingBottom:10,cursor:"pointer",display:"flex",justifyContent:"space-between",alignItems:"center",userSelect:"none"}}>
    <span>{children}</span>
    <span style={{fontSize:12,color:C.textDim,transition:"transform 0.2s",transform:collapsed?"rotate(-90deg)":"rotate(0deg)"}}>{"\u25BC"}</span>
  </button>;
}
function SeedInput({label,value,onChange}){
  const id=useId();
  return(<div style={{display:"flex",gap:6,marginBottom:10,alignItems:"flex-end"}}>
    <div style={{flex:1}}>
      <label htmlFor={id} style={{display:"block",fontSize:14,color:C.text,marginBottom:3}}>{label}</label>
      <NumericInput id={id} label={label} value={value} onChange={onChange} min={-2147483648} max={2147483647} integer/>
    </div>
    <button type="button" onClick={()=>onChange(Math.floor(Math.random()*99999))} style={smallBtnStyle} title="Seed 무작위 변경">무작위</button>
  </div>);
}
function OutputButton({val,label,active,onClick}){
  const bc=OUTPUT_COLORS[val];
  return <button type="button" aria-pressed={active} onClick={onClick} style={{padding:"8px 12px",border:`1px solid ${active?bc:C.inputBorder}`,borderRadius:4,background:active?bc:C.input,color:active?C.input:C.text,fontSize:13,fontFamily:FONT,cursor:"pointer",boxShadow:active?`inset 0 -3px 0 ${C.input}`:"none",fontWeight:active?700:400,transition:"all 0.15s"}}>{label}</button>;
}
function Tag({color,children}){
  return <span style={{fontSize:11,color,background:color+"18",padding:"3px 10px",borderRadius:3,border:`1px solid ${color}40`,fontFamily:FONT}}>{children}</span>;
}
function RampPreview({preset}){
  const ramp=RAMP_PRESETS[preset]; if(!ramp) return null;
  const stops=ramp.map(s=>`rgb(${s.r},${s.g},${s.b}) ${s.pos*100}%`).join(", ");
  return <div style={{height:16,borderRadius:3,marginBottom:10,border:`1px solid ${C.inputBorder}`,background:`linear-gradient(90deg, ${stops})`}}/>;
}
function ResetBtn({onClick,label}){
  return <button type="button" onClick={onClick} style={{width:"100%",padding:"4px",background:"transparent",border:`1px solid ${C.inputBorder}`,borderRadius:3,color:C.textDim,fontSize:13,fontFamily:FONT,cursor:"pointer",marginBottom:2,marginTop:2}}>{label||"초기화"}</button>;
}

export { NumericInput, Slider, Select, GroupedSelect, Toggle, SectionHeader, SeedInput, OutputButton, Tag, RampPreview, ResetBtn };
