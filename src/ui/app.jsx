import React, { useState, useEffect, useRef } from 'react';
import { DEFAULTS } from '../settings/defaults.js';
import { BUILTIN_PRESETS } from '../data/presets.js';
import { BLEND_MODE_OPTIONS, PACK_PRESETS } from '../data/options.js';
import { inspectChannel } from '../core/channels.js';
import { WorkerClient } from '../worker/client.js';
import { downloadBytes } from '../output/download.js';
import { useWorkerPreview } from './worker-preview.js';
import { mapFilename } from '../output/names.js';
import { FONT, C, OUTPUT_COLORS, inputStyle, smallBtnStyle } from './theme.js';
import { Slider, Select, Toggle, SectionHeader, OutputButton, Tag, RampPreview, ResetBtn } from './controls.jsx';

import { HELP_TEXT, WORKSPACE_HELP } from '../data/help.js';
import { Guide } from './guide.jsx';
import { SourceControls } from './source-controls.jsx';
import { currentMap, selectMap, resetParameters } from './map-actions.js';
import { seamlessAdvice } from '../data/guidance.js';
import { applyDocument, convertLegacyPreset } from '../settings/schema.js';
import { readPresets, writePresets, presetSettings } from '../settings/preset-storage.js';
import { readSettingsFile, downloadSettings } from '../output/settings-file.js';
import { HistoryGesture, useSettingsHistory } from './history.jsx';
const PREVIEW=256;

function NoiseForgeFinal({initialSections={},active=true,onPaneChange}={}){
  const D=DEFAULTS;
  const history=useSettingsHistory(D);
  const settings=history.state.present;
  const field=(key)=>value=>history.change(current=>({[key]:typeof value === "function"?value(current[key]):value}));
  const noiseType=settings.noiseType;
  const useFbm=settings.useFbm;
  const seamless=settings.seamless, setSeamless=field("seamless");
  const outputType=settings.outputType, setOutputType=field("outputType");
  const normalStrength=settings.normalStrength, setNormalStrength=field("normalStrength");
  const aoRadius=settings.aoRadius, setAoRadius=field("aoRadius");
  const aoIntensity=settings.aoIntensity, setAoIntensity=field("aoIntensity");
  const curvatureStrength=settings.curvatureStrength, setCurvatureStrength=field("curvatureStrength");
  const brightness=settings.brightness, setBrightness=field("brightness");
  const contrast=settings.contrast, setContrast=field("contrast");
  const gamma=settings.gamma, setGamma=field("gamma");
  const useBlend=settings.useBlend, setUseBlend=field("useBlend");
  const blendMode=settings.blendMode, setBlendMode=field("blendMode");
  const blendOpacity=settings.blendOpacity, setBlendOpacity=field("blendOpacity");
  const blend2Type=settings.blend2Type, setBlend2Type=field("blend2Type");
  const setBlend2Scale=field("blend2Scale");
  const setBlend2Seed=field("blend2Seed");
  const useColorRamp=settings.useColorRamp, setUseColorRamp=field("useColorRamp");
  const colorRampPreset=settings.colorRampPreset, setColorRampPreset=field("colorRampPreset");
  const filterEnabled=settings.filterEnabled, setFilterEnabled=field("filterEnabled");
  const filterBlurAmt=settings.filterBlurAmt, setFilterBlurAmt=field("filterBlurAmt");
  const filterSharpenAmt=settings.filterSharpenAmt, setFilterSharpenAmt=field("filterSharpenAmt");
  const filterUseThreshold=settings.filterUseThreshold, setFilterUseThreshold=field("filterUseThreshold");
  const filterThreshold=settings.filterThreshold, setFilterThreshold=field("filterThreshold");
  const filterPosterizeSteps=settings.filterPosterizeSteps, setFilterPosterizeSteps=field("filterPosterizeSteps");
  const useChannelPack=settings.useChannelPack, setUseChannelPack=field("useChannelPack");
  const packR=settings.packR, setPackR=field("packR");
  const packG=settings.packG, setPackG=field("packG");
  const packB=settings.packB, setPackB=field("packB");
  const packA=settings.packA, setPackA=field("packA");
  const packInvR=settings.packInvR, setPackInvR=field("packInvR");
  const packInvG=settings.packInvG, setPackInvG=field("packInvG");
  const packInvB=settings.packInvB, setPackInvB=field("packInvB");
  const packInvA=settings.packInvA, setPackInvA=field("packInvA");
  const resolution=settings.resolution, setResolution=field("resolution");
  const channelMode=settings.channelMode, setChannelMode=field("channelMode");
  const invert=settings.invert, setInvert=field("invert");
  const textureName=settings.textureName, setTextureName=field("textureName");
  // UI state
  const[exporting,setExporting]=useState(false);
  const preview=useWorkerPreview(settings,history.interacting,active);
  useEffect(()=>{if(!active)history.end();},[active,history.end]);
  const genTime=preview.result?.ms||0;
  const [viewChannel,setViewChannel]=useState("rgba");
  const [selectedMaps,setSelectedMaps]=useState(["height","normal","ao","curvature","edge"]);
  const [exportStatus,setExportStatus]=useState(null);
  const exportClient=useRef(null);
  const exportSequence=useRef(0);
  useEffect(()=>()=>exportClient.current?.dispose(),[]);
  const[exportHover,setExportHover]=useState(false);
  const[batchHover,setBatchHover]=useState(false);
  const[tiledPreview,setTiledPreview]=useState(false);
  const[previewSize,setPreviewSize]=useState(400);
  useEffect(()=>{
    if(!active)return;
    const onKey=(event)=>{
      if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.isComposing)return;
      const target=event.target;
      if(target.isContentEditable||target.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])'))return;
      if(!["-","+","="].includes(event.key))return;
      event.preventDefault();
      setPreviewSize(size=>Math.max(200,Math.min(700,size+(event.key==="-"?-50:50))));
    };
    window.addEventListener("keydown",onKey);
    return()=>window.removeEventListener("keydown",onKey);
  },[active]);
  const[displaySize,setDisplaySize]=useState(null);
  const[panelWidth,setPanelWidth]=useState(290);
  const dragging=useRef(false);
  const [storageState]=useState(()=>{
    try{return {presets:readPresets(globalThis.localStorage),error:""};}
    catch(error){return {presets:{},error:`프리셋 읽기 실패: ${error.message} 원본은 유지됩니다. JSON 저장을 이용하세요.`};}
  });
  const[presets,setPresets]=useState(storageState.presets);
  const[notice,setNotice]=useState(storageState.error);
  const[reading,setReading]=useState(false);
  const fileRef=useRef(null);
  const importToken=useRef(0);
  const[presetName,setPresetName]=useState("");
  const[collapsed,setCollapsed]=useState({blend:true,levels:true,filters:true,ramp:true,pack:true,presets:true,...initialSections});
  const canvasRef=useRef(null);
  const tileRef=useRef(null);

  const tog=(key)=>setCollapsed(p=>({...p,[key]:!p[key]}));

  useEffect(()=>{
    const onMove=(e)=>{if(!dragging.current)return;setPanelWidth(Math.max(290,Math.min(600,e.clientX)));};
    const onUp=()=>{dragging.current=false;document.body.style.cursor="";document.body.style.userSelect="";};
    document.addEventListener("mousemove",onMove);
    document.addEventListener("mouseup",onUp);
    return()=>{document.removeEventListener("mousemove",onMove);document.removeEventListener("mouseup",onUp);};
  },[]);

  const actualOutput=(useColorRamp&&outputType==="height")?"colorRamp":outputType;
  const displayedMap=currentMap(settings);

  useEffect(()=>{
    const element=tiledPreview&&seamless?tileRef.current:canvasRef.current;
    if(!element)return;
    const measure=()=>setDisplaySize(Math.round(element.getBoundingClientRect().width));
    measure();
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(measure):null;
    observer?.observe(element);
    window.addEventListener('resize',measure);
    return()=>{observer?.disconnect();window.removeEventListener('resize',measure);};
  },[tiledPreview,seamless,previewSize,panelWidth,active]);

  const getCurrentSettings=()=>settings;

  useEffect(()=>{
    const canvas=canvasRef.current,result=preview.result;if(!canvas||!result)return;
    const size=result.size;
    canvas.width=size;canvas.height=size;
    const context=canvas.getContext("2d");
    if(!context){setNotice("미리보기 Canvas 2D를 사용할 수 없습니다.");return;}
    context.putImageData(new ImageData(inspectChannel(result.pixels,viewChannel),size,size),0,0);
    if(tileRef.current)tileRef.current.style.backgroundImage=`url(${canvas.toDataURL()})`;
  },[preview.result,viewChannel,tiledPreview,seamless]);

  // Each export captures settings; later edits only change the preview.
  const buildFilename=(mapType,res)=>mapFilename(settings,mapType,res);
  const runExport=async(kind,maps)=>{
    if(exportClient.current?.pending)return;
    const current=++exportSequence.current;
    if(!exportClient.current)exportClient.current=new WorkerClient();
    setExporting(true);setExportStatus({stage:"출력 준비",done:0,total:maps.length*2+1});
    try {
      const result=await exportClient.current.request({kind,maps,settings},status=>{if(current===exportSequence.current)setExportStatus(status);});
      if(current!==exportSequence.current)return;
      downloadBytes(result.bytes,result.filename,result.type);
      setExportStatus(null);setNotice(`${result.filename} 다운로드를 요청했습니다. 시작 시점 설정으로 출력했습니다.`);
    }catch(error){
      if(current===exportSequence.current){setExportStatus(null);setNotice(error.name==="AbortError"?"출력을 취소했습니다.":`출력 실패: ${error.message} 설정을 유지했습니다. 재시도하거나 해상도를 낮추세요.`);}
    }finally{if(current===exportSequence.current)setExporting(false);}
  };
  const cancelExport=()=>{
    exportSequence.current++;exportClient.current?.cancel();setExporting(false);setExportStatus(null);setNotice("출력을 취소했습니다. 다시 출력할 수 있습니다.");
  };
  const handleExport=()=>runExport("png",[displayedMap]);
  const handleBatchExport=()=>runExport("zip",selectedMaps);
  const handlePackExport=()=>runExport("png",["packed"]);

  // ---- Preset helpers ----

  const applyBuiltinPreset = recipe => {
    history.end();
    history.change(recipe.settings);
    setViewChannel("rgba");
    setNotice(`${recipe.name} 적용. Undo로 이전 설정을 복원할 수 있습니다.`);
  };
  const applySavedPreset=p=>{
    try{history.change(convertLegacyPreset(p).settings);setNotice("프리셋 적용: 포함된 설정만 변경했습니다.");}
    catch(error){setNotice(`프리셋 적용 실패: ${error.message} 기존 작업을 유지합니다.`);}
  };
  const persist=(next)=>{
    try{
      if(storageState.error) throw new Error("읽지 못한 저장소를 덮어쓸 수 없습니다. JSON으로 백업하세요.");
      writePresets(globalThis.localStorage,next);
      setPresets(next);setNotice("브라우저 프리셋 저장 완료.");return true;
    }catch(error){setNotice(`프리셋 저장 실패: ${error.message} JSON 저장을 이용하세요.`);return false;}
  };
  const savePreset=(name)=>{
    if(!name.trim()){setNotice("프리셋 이름을 입력하세요.");return;}
    if(persist({...presets,[name.trim()]:getCurrentSettings()}))setPresetName("");
  };
  const deletePreset=(name)=>{const next={...presets};delete next[name];persist(next);};
  const saveJson=(kind,values=kind==="preset"?presetSettings(settings):settings,legacy=false)=>{
    try{downloadSettings(legacy?convertLegacyPreset(values).settings:values,kind);setNotice("JSON 다운로드를 요청했습니다. 브라우저의 다운로드 목록을 확인하세요.");}
    catch(error){setNotice(`JSON 저장 실패: ${error.message}`);}
  };
  const openJson=async(event)=>{
    const file=event.target.files?.[0];event.target.value="";
    if(!file)return;
    const token=++importToken.current;
    setReading(true);setNotice("JSON 파일 읽는 중…");
    try{
      const document=await readSettingsFile(file);
      if(token!==importToken.current)return;
      // Resolve against the latest state when reading ends, including intervening edits.
      history.end();
      history.change(current=>applyDocument(current,document),true);
      setNotice(document.kind==="project"?"프로젝트 전체를 복원했습니다. Undo로 되돌릴 수 있습니다.":"프리셋에 포함된 설정만 적용했습니다. Undo로 되돌릴 수 있습니다.");
    }catch(error){if(token===importToken.current)setNotice(`JSON 열기 실패: ${error.message} 기존 작업을 유지합니다.`);}
    finally{if(token===importToken.current)setReading(false);}
  };
  useEffect(()=>{
    if(!active)return;
    const onKey=(event)=>{
      if(!(event.ctrlKey||event.metaKey)||event.altKey||event.isComposing)return;
      const target=event.target;
      if(target.closest?.('input,textarea,select,[contenteditable="true"]'))return;
      const key=event.key.toLowerCase();
      if(key==="z"||key==="y"){
        event.preventDefault();
        if(key==="y"||event.shiftKey)history.redo();else history.undo();
      }
    };
    window.addEventListener("keydown",onKey);
    return()=>window.removeEventListener("keydown",onKey);
  },[history.undo,history.redo,active]);

  const openExportSettings = () => {
    setCollapsed(current => ({ ...current, xport: false }));
    onPaneChange?.('settings');
    requestAnimationFrame(() => document.getElementById('texture-name')?.focus());
  };

  const tagColor=useChannelPack?OUTPUT_COLORS.packed:(OUTPUT_COLORS[actualOutput]||C.accent);

  return(
    <HistoryGesture.Provider value={{begin:history.begin,end:history.end}}>
    <main className="workspace texture-workspace" style={{display:"flex",height:"100vh",width:"100vw",background:C.bg,fontFamily:FONT,color:C.text,overflow:"hidden"}}>
      <div className="settings-panel" style={{width:panelWidth,minWidth:290,maxWidth:600,height:"100%",background:C.panel,borderRight:"none",overflowY:"auto",padding:"12px 14px",boxSizing:"border-box"}}>

        <header className="material-brand">
          <h2 className="workspace-role-title">{WORKSPACE_HELP.texture.name}</h2>
          <span className="material-badge">{settings.generatorMode==="stable"?"안정화 v4":"호환 v3"}</span>
        </header>
        <section className="project-actions" aria-label="프로젝트와 이력">
          <button type="button" onClick={()=>fileRef.current.click()} disabled={reading}>열기 (JSON)</button>
          <input ref={fileRef} type="file" aria-label="프로젝트 또는 프리셋 JSON" accept=".json,application/json" hidden onChange={openJson}/>
          <button type="button" onClick={()=>saveJson("project")}>프로젝트 저장</button>
          <details className="project-more"><summary>이력·기타</summary><div>
          <button type="button" onClick={()=>saveJson("preset")}>프리셋 JSON 저장</button>
          <button type="button" disabled={!history.state.past.length} onClick={history.undo}>실행 취소 (Undo)</button>
          <button type="button" disabled={!history.state.future.length} onClick={history.redo}>다시 실행 (Redo)</button>
          <button type="button" onClick={openExportSettings}>PNG 출력으로 이동</button>
          <button type="button" onClick={()=>history.change(DEFAULTS,true)}>전체 초기화</button>
          </div></details>
        </section>
        <SectionHeader collapsed={collapsed.presets} onToggle={()=>tog("presets")}>프리셋 (Presets)</SectionHeader>
        {!collapsed.presets&&<>
        <p className="control-help">내장 프리셋은 소스부터 출력 맵까지 함께 적용합니다. Seed·생성기 모드·파일 이름·해상도는 유지합니다.</p>
        {BUILTIN_PRESETS.map(({ group, recipes }) => <fieldset key={group} className="preset-group">
          <legend>{group}</legend>
          <div>{recipes.map(recipe => <button type="button" key={recipe.name} onClick={() => applyBuiltinPreset(recipe)}>{recipe.name}</button>)}</div>
        </fieldset>)}
        {Object.keys(presets).length>0&&<>
          <div style={{fontSize:12,color:C.textDim,marginBottom:6}}>저장한 프리셋</div>
          <div style={{display:"flex",flexDirection:"column",gap:4,marginBottom:8}}>
            {Object.keys(presets).map(name=>
              <div key={name} style={{display:"flex",gap:4,alignItems:"center"}}>
                <button type="button" onClick={()=>applySavedPreset(presets[name])}
                  style={{flex:1,padding:"4px 8px",border:`1px solid ${C.accent}40`,borderRadius:3,background:C.accent+"10",color:C.accent,fontSize:12,fontFamily:FONT,cursor:"pointer",textAlign:"left"}}>{name}</button>
                <button type="button" onClick={()=>saveJson("preset",presets[name],true)} aria-label={`${name} JSON 저장`}>JSON</button>
                <button type="button" aria-label={`${name} 삭제`} onClick={()=>deletePreset(name)}
                  style={{padding:"4px 6px",border:`1px solid ${C.inputBorder}`,borderRadius:3,background:"transparent",color:C.textDim,fontSize:12,fontFamily:FONT,cursor:"pointer"}}>삭제</button>
              </div>)}
          </div>
        </>}
        <div style={{display:"flex",gap:4,marginBottom:4}}>
          <input type="text" aria-label="프리셋 이름" value={presetName} onChange={e=>setPresetName(e.target.value)} placeholder="프리셋 이름"
            style={{...inputStyle,flex:1,fontSize:12}}/>
          <button type="button" onClick={()=>savePreset(presetName)}
            style={{...smallBtnStyle,fontSize:12}}>저장</button>
        </div></>}

        {notice&&<p role="status" className="operation-status">{notice}</p>}


        <SectionHeader>소스 (Source Type)</SectionHeader>
        <SourceControls settings={settings} field={field}/>

        <SectionHeader collapsed={collapsed.params} onToggle={()=>tog("params")}>기본 설정 (Parameters)</SectionHeader>
        {!collapsed.params&&<>

        <Select label="생성기" value={settings.generatorMode} onChange={field("generatorMode")} options={[{value:"stable",label:"안정화 v4 (새 작업)"},{value:"legacy",label:"호환 v3 (기존 결과)"}]}/>
        <p className="control-help">{settings.generatorMode==="stable"?"256px 기준 UV 범위로 파생 맵·필터를 계산합니다. 모드 전환 시 결과가 바뀝니다.":"기존 픽셀 기준과 Packed 결함까지 보존합니다. 수정된 출력을 원하면 안정화 v4로 전환하세요."}</p>
        <Toggle label="반복 연결 (Seamless)" value={seamless} onChange={setSeamless}/>
        {seamless&&<Toggle label="반복 보기 (2×2)" value={tiledPreview} onChange={setTiledPreview}/>}
        <p className="control-help">{seamlessAdvice(settings)}</p>
        <ResetBtn label="기본 설정 초기화" onClick={()=>{history.change(resetParameters(D));setTiledPreview(false);}}/>
        </>}

        <p className="control-help">고급 설정 (Advanced)</p>
        <SectionHeader collapsed={collapsed.blend} onToggle={()=>tog("blend")}>레이어 합성 (Layer Blend)</SectionHeader>
        {!collapsed.blend&&<>
        <Toggle label="레이어 합성 사용" value={useBlend} onChange={setUseBlend}/>
        {useBlend&&<>
          <SourceControls settings={settings} field={field} layer2/>
          <Select label="합성 방식" value={blendMode} onChange={setBlendMode} options={BLEND_MODE_OPTIONS}/>
          <Slider label="합성 비율" defaultValue={D.blendOpacity} integer={false} value={blendOpacity} onChange={setBlendOpacity} min={0} max={1} step={0.05}/>
          <ResetBtn label="합성 초기화" onClick={()=>{setBlendMode(D.blendMode);setBlendOpacity(D.blendOpacity);setBlend2Type(D.blend2Type);setBlend2Scale(D.blend2Scale);setBlend2Seed(D.blend2Seed);}}/></>}</>}

        <SectionHeader collapsed={collapsed.levels} onToggle={()=>tog("levels")}>밝기·대비 (Levels)</SectionHeader>
        {!collapsed.levels&&<>
        <Slider label="밝기" defaultValue={D.brightness} integer={false} value={brightness} onChange={setBrightness} min={-0.5} max={0.5} step={0.01}/>
        <Slider label="대비" defaultValue={D.contrast} integer={false} value={contrast} onChange={setContrast} min={0.1} max={3.0} step={0.05}/>
        <Slider label="감마" defaultValue={D.gamma} integer={false} value={gamma} onChange={setGamma} min={0.2} max={3.0} step={0.05}/>
        <ResetBtn label="밝기·대비 초기화" onClick={()=>{setBrightness(D.brightness);setContrast(D.contrast);setGamma(D.gamma);}}/></>}

        <SectionHeader collapsed={collapsed.filters} onToggle={()=>tog("filters")}>필터 (Filters)</SectionHeader>
        {!collapsed.filters&&<>
        <Toggle label="필터 사용" value={filterEnabled} onChange={setFilterEnabled}/>
        {filterEnabled&&<>
          <Slider label="흐림 반경" defaultValue={D.filterBlurAmt} integer={true} value={filterBlurAmt} onChange={setFilterBlurAmt} min={0} max={8}/>
          <Slider label="선명도" defaultValue={D.filterSharpenAmt} integer={false} value={filterSharpenAmt} onChange={setFilterSharpenAmt} min={0} max={5} step={0.1}/>
          <Slider label="명암 단계 수" defaultValue={D.filterPosterizeSteps} integer={true} value={filterPosterizeSteps} onChange={setFilterPosterizeSteps} min={0} max={16}/>
          <Toggle label="임계값 사용" value={filterUseThreshold} onChange={setFilterUseThreshold}/>
          {filterUseThreshold&&<Slider label="임계값" defaultValue={D.filterThreshold} integer={false} value={filterThreshold} onChange={setFilterThreshold} min={0} max={1} step={0.01}/>}
          <ResetBtn label="필터 초기화" onClick={()=>{setFilterBlurAmt(D.filterBlurAmt);setFilterSharpenAmt(D.filterSharpenAmt);setFilterPosterizeSteps(D.filterPosterizeSteps);setFilterUseThreshold(D.filterUseThreshold);setFilterThreshold(D.filterThreshold);}}/></>}</>}

        <SectionHeader collapsed={collapsed.ramp} onToggle={()=>tog("ramp")}>Color Ramp</SectionHeader>
        {!collapsed.ramp&&<>
        <Toggle label="색상 변환 사용" value={useColorRamp} onChange={v=>{setUseColorRamp(v);if(v)setOutputType("height");}}/>
        {useColorRamp&&<>
          <Select label="Preset" value={colorRampPreset} onChange={setColorRampPreset} options={[{value:"terrain",label:"Terrain"},{value:"lava",label:"Lava"},{value:"ocean",label:"Ocean"},{value:"heatmap",label:"Heatmap"},{value:"moss",label:"Moss"},{value:"grayscale",label:"Grayscale"}]}/>
          <RampPreview preset={colorRampPreset}/>
          <ResetBtn label="색상 초기화" onClick={()=>{setColorRampPreset(D.colorRampPreset);}}/></>}</>}

        <SectionHeader collapsed={collapsed.xport} onToggle={()=>tog("xport")}>PNG 출력 (Export)</SectionHeader>
        {!collapsed.xport&&<>
        <div style={{marginBottom:10}}>
          <label htmlFor="texture-name" style={{display:"block",fontSize:12,color:C.textDim,letterSpacing:"0.05em",textTransform:"uppercase",marginBottom:3}}>파일 이름</label>
          <input id="texture-name" type="text" maxLength={256} value={textureName} onChange={e=>setTextureName(e.target.value)} placeholder="파일 이름 접두사 (선택)"
            style={{...inputStyle,fontSize:12}}/>
          <div style={{fontSize:12,color:C.textDim,marginTop:3}}>{buildFilename(displayedMap,parseInt(resolution))}</div>
        </div>
        <Select label="출력 해상도" value={resolution} onChange={setResolution} options={[{value:"256",label:"256"},{value:"512",label:"512"},{value:"1024",label:"1024"},{value:"2048",label:"2048"}]}/>
        {displayedMap==="height"&&<Select label="채널 구성" value={channelMode} onChange={setChannelMode} options={[{value:"grayscale",label:"Grayscale"},{value:"rgba",label:"RGBA (4ch)"}]}/>}
        {!useChannelPack&&<Toggle label="반전" value={invert} onChange={setInvert}/>}
        <ResetBtn label="출력 설정 초기화" onClick={()=>{setResolution(D.resolution);setChannelMode(D.channelMode);setInvert(D.invert);setTextureName(D.textureName);}}/>
        <button type="button" onClick={handleExport} disabled={exporting}
          onMouseEnter={()=>setExportHover(true)} onMouseLeave={()=>setExportHover(false)}
          style={{width:"100%",padding:"11px 0",marginTop:6,background:exporting?C.accentDim:exportHover?C.exportHover:C.export,border:"none",borderRadius:6,color:"#fff",fontSize:13,fontWeight:700,fontFamily:FONT,cursor:exporting?"wait":"pointer",letterSpacing:"0.04em",transition:"background 0.2s"}}>
          {exporting?"생성 중…":`현재 맵 PNG · ${displayedMap} (${resolution}×${resolution})`}
        </button>
        <fieldset className="zip-options"><legend>ZIP에 포함할 맵</legend>
          {["height","normal","ao","curvature","edge","colorRamp","packed"].map(map=><label key={map}>
            <input type="checkbox" aria-label={`ZIP ${map}`} checked={selectedMaps.includes(map)} onChange={event=>setSelectedMaps(list=>event.target.checked?[...list,map]:list.filter(value=>value!==map))}/>{map}
          </label>)}
          <p className="control-help">project.json과 채널 설명(manifest.json)을 함께 저장합니다. Color Ramp는 선택한 Ramp를, Packed는 채널 할당을 사용합니다.</p>
        </fieldset>
        <button type="button" onClick={handleBatchExport} disabled={exporting||!selectedMaps.length}
          onMouseEnter={()=>setBatchHover(true)} onMouseLeave={()=>setBatchHover(false)}
          style={{width:"100%",padding:"9px 0",marginTop:6,background:exporting?C.accentDim:batchHover?"#5a9bd5":"#3578a8",border:"none",borderRadius:6,color:"#fff",fontSize:12,fontWeight:600,fontFamily:FONT,cursor:exporting?"wait":"pointer",letterSpacing:"0.04em",transition:"background 0.2s"}}>
          {exporting?"생성 중…":`선택 맵 ZIP 저장 (${selectedMaps.length})`}
        </button>
        </>}

        <SectionHeader collapsed={collapsed.pack} onToggle={()=>tog("pack")}>채널 패킹 (Channel Pack)</SectionHeader>
        {!collapsed.pack&&<>
        <Toggle label="채널 패킹 사용" value={useChannelPack} onChange={setUseChannelPack}/>
        {useChannelPack&&<>
          <div style={{fontSize:12,color:C.textDim,marginBottom:8}}>RGBA 채널에 저장할 맵을 지정합니다. 미리보기에서 패킹 결과를 확인하세요.</div>
          <div style={{fontSize:12,color:C.textDim,marginBottom:4}}>채널 구성 프리셋</div>
          <p className="control-help">UE5 ORM: AO / Height / 0 / 1. Unity Mask: 0 / AO / 0 / 반전 Height. Height는 Roughness·Smoothness가 아닙니다. 안정화 v4는 상수 0·1과 반전을 지원하며, 호환 v3에는 기존 상수 제한이 남습니다.</p>
          <div style={{display:"flex",gap:4,marginBottom:10,flexWrap:"wrap"}}>
            {PACK_PRESETS.map(([name,cfg])=>
              <button type="button" key={name} onClick={()=>{setPackR(cfg.r);setPackG(cfg.g);setPackB(cfg.b);setPackA(cfg.a);setPackInvR(!!cfg.ir);setPackInvG(!!cfg.ig);setPackInvB(!!cfg.ib);setPackInvA(!!cfg.ia);}}
                style={{padding:"4px 8px",border:`1px solid ${C.inputBorder}`,borderRadius:3,background:"transparent",color:C.text,fontSize:12,fontFamily:FONT,cursor:"pointer"}}>{name}</button>)}
          </div>
          {[
            ["R",packR,setPackR,packInvR,setPackInvR,"#ff6b6b"],
            ["G",packG,setPackG,packInvG,setPackInvG,"#69db7c"],
            ["B",packB,setPackB,packInvB,setPackInvB,"#74c0fc"],
            ["A",packA,setPackA,packInvA,setPackInvA,"#868e96"],
          ].map(([ch,val,setter,inv,invSetter,color])=>
            <div key={ch} style={{display:"flex",alignItems:"center",gap:5,marginBottom:5}}>
              <span style={{fontSize:12,fontWeight:700,color,fontFamily:FONT,width:14,flexShrink:0}}>{ch}</span>
              <select aria-label={`${ch} channel source`} value={val} onChange={e=>setter(e.target.value)}
                style={{...inputStyle,flex:1,fontSize:12,padding:"5px 6px",cursor:"pointer"}}>
                <optgroup label="Maps">
                  <option value="height">Height</option>
                  <option value="ao">AO</option>
                  <option value="curvature">Curvature</option>
                  <option value="edge">Edge</option>
                </optgroup>
                <optgroup label="Normal">
                  <option value="normalR">Normal.X</option>
                  <option value="normalG">Normal.Y</option>
                  <option value="normalB">Normal.Z</option>
                </optgroup>
                <optgroup label="Constant">
                  <option value="const0">Black (0)</option>
                  <option value="const1">White (1)</option>
                </optgroup>
              </select>
              <button type="button" aria-label={`Invert ${ch} channel`} aria-pressed={inv} onClick={()=>invSetter(!inv)} title="Invert"
                style={{width:20,height:20,borderRadius:3,border:`1px solid ${inv?color:C.inputBorder}`,
                  background:inv?color+"30":"transparent",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                <span style={{fontSize:12,color:inv?color:C.textDim,fontFamily:FONT,fontWeight:700}}>I</span>
              </button>
            </div>)}
          <div style={{fontSize:12,color:C.textDim,marginTop:4,marginBottom:8,padding:"4px 6px",background:C.input,borderRadius:3,border:`1px solid ${C.panelBorder}`}}>
            R={packR}{packInvR?"(inv)":""} G={packG}{packInvG?"(inv)":""} B={packB}{packInvB?"(inv)":""} A={packA}{packInvA?"(inv)":""}
          </div>
          <button type="button" onClick={handlePackExport} disabled={exporting}
            style={{width:"100%",padding:"9px 0",marginTop:2,background:exporting?C.accentDim:"#7c4dbd",border:"none",borderRadius:6,color:"#fff",fontSize:12,fontWeight:600,fontFamily:FONT,cursor:exporting?"wait":"pointer",letterSpacing:"0.04em",transition:"background 0.2s"}}>
            {exporting?"생성 중…":`Packed PNG 저장 (${resolution}x${resolution})`}
          </button>
          <ResetBtn label="패킹 초기화" onClick={()=>{setPackR(D.packR);setPackG(D.packG);setPackB(D.packB);setPackA(D.packA);setPackInvR(D.packInvR);setPackInvG(D.packInvG);setPackInvB(D.packInvB);setPackInvA(D.packInvA);}}/></>}</>}

        <div style={{fontSize:12,color:C.textDim,marginTop:8,textAlign:"center"}}>
          계산: {preview.result?.size||PREVIEW}×{preview.result?.size||PREVIEW} | {genTime.toFixed(0)}ms
          {parseInt(resolution)>=2048&&<span style={{color:"#d29922"}}> | 고해상도 출력은 시간이 걸릴 수 있습니다</span>}
        </div>
        <Guide onApply={values=>{history.end();history.change(values,true);setNotice("예제 전체 설정을 적용했습니다. Undo로 복원할 수 있습니다.");}} onSave={values=>saveJson("project",values)}/>
        <div style={{height:20}}/>
      </div>

      <div className="panel-resizer" role="separator" aria-label="설정 패널 너비" aria-orientation="vertical" aria-valuemin={290} aria-valuemax={600} aria-valuenow={panelWidth} tabIndex={0} onKeyDown={e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();setPanelWidth(w=>Math.max(290,Math.min(600,w+(e.key==="ArrowRight"?10:-10))));}}} onMouseDown={(e)=>{dragging.current=true;document.body.style.cursor="col-resize";document.body.style.userSelect="none";e.preventDefault();}}
        style={{width:5,cursor:"col-resize",background:C.panelBorder,flexShrink:0,transition:"background 0.15s"}}
        onMouseEnter={e=>e.currentTarget.style.background=C.accent}
        onMouseLeave={e=>{if(!dragging.current)e.currentTarget.style.background=C.panelBorder;}}/>

      <div className="preview-panel" style={{flex:1,display:"flex",alignItems:"stretch",justifyContent:"flex-start",flexDirection:"column",gap:12,padding:16,minWidth:0,background:"#191e27",position:"relative",overflow:"auto"}}>
        <header className="material-preview-header"><div>
          <p className="material-eyebrow">{noiseType} · Seed {settings.seed}</p><h2>2D 텍스처·마스크 확인</h2>
        </div></header>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
          <div className="preview-actions texture-map-toolbar" role="group" aria-label="출력 맵 선택">
            {[["height","Height"],["normal","Normal"],["ao","AO"],["curvature","Curvature"],["edge","Edge"],["colorRamp","Color Ramp"],["packed","Packed"]].map(([v,l])=><OutputButton key={v} val={v} label={l} active={displayedMap===v} onClick={()=>history.change(selectMap(v))}/>)}
          </div>
        <section aria-label="생성 작업" className="job-status">
          <p role="status">{preview.state.label}{!preview.current&&preview.result?" · 이전 결과 표시 중":""}</p>
          {preview.state.error&&<p role="alert">{preview.state.error}</p>}
          {preview.state.busy&&<button type="button" onClick={preview.cancel}>미리보기 취소</button>}
          {!preview.state.busy&&(preview.state.error||preview.state.cancelled)&&<button type="button" onClick={preview.retry}>미리보기 재시도</button>}
          {exporting&&<div>
            <p role="status">{exportStatus?.stage} · 완료 단계 {exportStatus?.done}/{exportStatus?.total}</p>
            <progress aria-label="출력 완료 단계" value={exportStatus?.done||0} max={exportStatus?.total||1}/>
            <button type="button" onClick={cancelExport}>출력 취소</button>
            <p className="control-help">출력 시작 시점의 설정을 사용합니다. 계산 중에도 설정을 조절할 수 있습니다.</p>
          </div>}
        </section>
          <Tag color={tagColor}>{useChannelPack?"PACKED":actualOutput.toUpperCase()}</Tag>
          {seamless&&<Tag color="#56d364">SEAMLESS</Tag>}
          {tiledPreview&&seamless&&<Tag color="#56d364">2x2</Tag>}
          {useBlend&&<Tag color="#d2a8ff">BLEND</Tag>}
          {useColorRamp&&actualOutput==="colorRamp"&&<Tag color="#f0883e">COLOR RAMP</Tag>}
          {useChannelPack&&<Tag color="#7c4dbd">R:{packR.substring(0,3)} G:{packG.substring(0,3)} B:{packB.substring(0,3)} A:{packA.substring(0,3)}</Tag>}
        </div>
        {notice && <p role="status" className="operation-status pane-feedback">{notice}</p>}
        <div className="material-stage">
        <div className="preview-surface" style={{position:"relative",alignSelf:"center",width:`min(${previewSize}px, 100%)`}}>
          <canvas className="preview-image" aria-label={HELP_TEXT.preview} ref={canvasRef} style={{width:"100%",height:"auto",aspectRatio:"1 / 1",imageRendering:"pixelated",borderRadius:2,boxShadow:`0 0 60px ${tagColor}12`,display:tiledPreview&&seamless?"none":"block"}}>{HELP_TEXT.preview}</canvas>
          {tiledPreview&&seamless&&<div className="preview-image" ref={tileRef} style={{width:"100%",height:"auto",aspectRatio:"1 / 1",borderRadius:2,backgroundSize:"50% 50%",backgroundRepeat:"repeat",imageRendering:"pixelated",boxShadow:`0 0 60px ${tagColor}12`}}/>}
          {seamless&&!tiledPreview&&<div style={{position:"absolute",top:-4,left:-4,right:-4,bottom:-4,border:`2px dashed ${tagColor}50`,borderRadius:4,pointerEvents:"none"}}/>}
        </div>
        </div>
        <div className="texture-output-tools">
            <label>채널 보기 <select aria-label="미리보기 채널" value={viewChannel} onChange={event=>setViewChannel(event.target.value)}>
              {["rgba","r","g","b","a"].map(channel=><option key={channel} value={channel}>{channel.toUpperCase()}</option>)}
            </select></label>
          <button type="button" onClick={openExportSettings}>출력 설정</button>
            <button type="button" className="primary-export" disabled={exporting} onClick={handleExport}>현재 맵 PNG · {displayedMap} ({resolution}px)</button>
        </div>
            <p className="control-help">계산 {preview.result?.size||PREVIEW}×{preview.result?.size||PREVIEW} · 출력 {resolution}×{resolution} · {useChannelPack?"Packed 출력":"일반 맵 출력"}</p>
          <section className="map-adjustments" aria-label="표시 맵 세부 설정">
        {(useChannelPack?[packR,packG,packB,packA].some(v=>["normalR","normalG","normalB"].includes(v)):outputType==="normal")&&<><Slider label="Normal 강도" defaultValue={D.normalStrength} integer={false} value={normalStrength} onChange={setNormalStrength} min={0} max={20} step={0.5}/>
          <ResetBtn label="Normal 초기화" onClick={()=>setNormalStrength(D.normalStrength)}/></>}
        {(useChannelPack?[packR,packG,packB,packA].includes("ao"):outputType==="ao")&&<><Slider label="AO 반경" defaultValue={D.aoRadius} integer={true} value={aoRadius} onChange={setAoRadius} min={1} max={12}/><Slider label="AO 강도" defaultValue={D.aoIntensity} integer={false} value={aoIntensity} onChange={setAoIntensity} min={0} max={30} step={0.5}/>
          <ResetBtn label="AO 초기화" onClick={()=>{setAoRadius(D.aoRadius);setAoIntensity(D.aoIntensity);}}/></>}
        {(useChannelPack?[packR,packG,packB,packA].some(v=>["curvature","edge"].includes(v)):(outputType==="curvature"||outputType==="edge"))&&<><Slider label={useChannelPack?"곡률·경계 강도":outputType==="edge"?"경계 강도":"곡률 강도"} defaultValue={D.curvatureStrength} integer={false} value={curvatureStrength} onChange={setCurvatureStrength} min={0} max={40}/>
          <ResetBtn label="곡률·경계 초기화" onClick={()=>setCurvatureStrength(D.curvatureStrength)}/></>}
          </section>
        <div style={{alignSelf:"flex-end",display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
          <div style={{fontSize:12,color:C.textDim,fontFamily:FONT,background:C.panel,padding:"4px 10px",borderRadius:4}}>
            {noiseType}{useFbm&&["perlin","value","worley"].includes(noiseType)?" + fBm":""}{useBlend?` + ${blend2Type}`:""}
          </div>
          <div style={{display:"flex",alignItems:"center",gap:2,background:C.panel,borderRadius:4,padding:"2px 4px"}}>
            <button type="button" aria-label="미리보기 축소" title="미리보기 축소 (-)" disabled={previewSize<=200} onClick={()=>setPreviewSize(s=>Math.max(200,s-50))}
              style={{width:24,height:24,border:"none",borderRadius:3,background:"transparent",color:previewSize<=200?C.inputBorder:C.textDim,fontSize:16,fontFamily:FONT,cursor:previewSize<=200?"default":"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>-</button>
            <span style={{fontSize:12,color:C.textDim,fontFamily:FONT,minWidth:85,textAlign:"center"}}>표시 {displaySize===null?"측정 중":`${displaySize}px`} · 설정 {previewSize}px</span>
            <button type="button" aria-label="미리보기 확대" title="미리보기 확대 (+ / =)" disabled={previewSize>=700} onClick={()=>setPreviewSize(s=>Math.min(700,s+50))}
              style={{width:24,height:24,border:"none",borderRadius:3,background:"transparent",color:previewSize>=700?C.inputBorder:C.textDim,fontSize:16,fontFamily:FONT,cursor:previewSize>=700?"default":"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>+</button>
          </div>
        </div>
      </div>
    </main>
    </HistoryGesture.Provider>
  );
}

export { NoiseForgeFinal };
