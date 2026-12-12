import React, { useEffect, useId, useRef, useState } from 'react';
import { BRICK_WORKSPACE_DEFAULTS } from '../settings/brick-workspace.js';
import { BRICK_PROJECT_DEFAULTS, validateBrickProjectSettings, equalBrickProjectSettings } from '../settings/brick-project.js';
import { HistoryGesture, useSettingsHistory } from './history.jsx';
import { useWorkerPreview } from './worker-preview.js';
import { NumericInput, Slider, Select, Toggle, OutputButton } from './controls.jsx';
import { useBrickFiles } from './brick-files.js';
import { MATERIAL_VIEW_DEFAULTS } from '../preview/material-scene.js';
import { MaterialPreview, MaterialViewControls } from './material-preview.jsx';
import { WORKSPACE_HELP } from '../data/help.js';
import { ColorInput } from './color-input.jsx';
import { CustomControls } from './custom-controls.jsx';
import { CUSTOM_WORKSPACE_DEFAULTS } from '../settings/custom-material.js';
import { CUSTOM_PROJECT_DEFAULTS, validateCustomProjectSettings, equalCustomProjectSettings } from '../settings/custom-project.js';
import { CUSTOM_FILE_OPTIONS } from '../output/custom-project-file.js';
import { isSurfaceMaterial, SURFACE_DEFINITIONS, validateSurfaceProjectSettings, equalSurfaceSettings } from '../settings/surface-material.js';
import { SURFACE_FILE_OPTIONS } from '../output/surface-project-file.js';
import { MATERIAL_OPTIONS } from '../settings/material-types.js';
import { MATERIAL_PRESETS, materialPresetPatch } from '../data/material-presets.js';
import { SurfaceControls } from './surface-controls.jsx';
import { MaterialPackingControls } from './material-packing-controls.jsx';
import { MATERIAL_OUTPUT_MAPS } from '../settings/material-packing.js';
import { MapCanvas } from './map-canvas.jsx';
import { PreviewStage, useViewport, ZoomTools } from './preview-stage.jsx';
import { ProjectActions, WorkspaceSlot, Swatch } from './workspace-tools.jsx';
import { MATERIAL_MAP_DETAILS } from '../data/material-presentation.js';
import { MaterialMapControls } from './material-map-controls.jsx';
import { MaterialComparisonControls } from './material-comparison.jsx';
import { materialSaveStatus, materialPreviewSettings, captureMaterialReference, materialComparisonView } from '../settings/material-session.js';
import { stableKey } from '../core/cache.js';

const LABELS = Object.fromEntries(Object.entries(MATERIAL_MAP_DETAILS).map(([key, value]) => [key, value.label]));
const SURFACE_VALIDATORS = Object.fromEntries(Object.keys(SURFACE_DEFINITIONS).map(type => [type, input => validateSurfaceProjectSettings(type, input)]));

export function BrickWorkspace({ active = true, initialViewMode = '2d', initialMap = 'baseColor', initialSection = 'material', material = 'brick', onMaterialChange, onPaneChange } = {}) {
  const custom = material === 'custom', surface = isSurfaceMaterial(material), definition = surface ? SURFACE_DEFINITIONS[material] : null;
  const title = definition?.title || (custom ? '커스텀' : '벽돌');
  const defaults = definition?.defaults || (custom ? CUSTOM_PROJECT_DEFAULTS : BRICK_PROJECT_DEFAULTS);
  const workspaceDefaults = definition?.defaults || (custom ? CUSTOM_WORKSPACE_DEFAULTS : BRICK_WORKSPACE_DEFAULTS);
  const pngKind = surface ? `${material}-material-png` : custom ? 'custom-material-png' : 'material-png', zipKind = surface ? `${material}-material-zip` : custom ? 'custom-material-zip' : 'material-zip';
  const history = useSettingsHistory(defaults, surface ? SURFACE_VALIDATORS[material] : custom ? validateCustomProjectSettings : validateBrickProjectSettings, surface ? equalSurfaceSettings : custom ? equalCustomProjectSettings : equalBrickProjectSettings);
  const settings = history.state.present, geometry = settings.geometry, maps = settings.mapSettings;
  const geometryField = key => value => history.change(current => ({ geometry: { ...current.geometry, [key]: value } }));
  const mapField = key => value => history.change(current => ({ mapSettings: { ...current.mapSettings, [key]: value } }));
  const outputField = key => value => history.change(current => ({ output: { ...current.output, [key]: value } }));
  const previewKind = surface ? `${material}-material-preview` : custom ? 'custom-material-preview' : 'material-preview';
  const preview = useWorkerPreview(materialPreviewSettings(settings), history.interacting, active, previewKind);
  const [reference, setReference] = useState(null), [referenceKey, setReferenceKey] = useState(null), [comparisonError, setComparisonError] = useState('');
  const display = materialComparisonView(reference, referenceKey, settings, preview.result);
  const canCapture = active && !history.interacting && preview.current && !preview.state.busy && !preview.state.error;
  const captureReference = () => {
    try {
      if (!canCapture) throw new Error('현재 설정의 256px 계산 완료 후 기준을 보관하세요.');
      const value = captureMaterialReference(settings, preview.result, previewKind);
      history.end(); setReference(value); setReferenceKey(null); setComparisonError('');
    } catch (error) { setComparisonError(error.message); }
  };
  const files = useBrickFiles(settings, history, surface ? SURFACE_FILE_OPTIONS[material] : custom ? CUSTOM_FILE_OPTIONS : undefined);
  const saveStatus = materialSaveStatus(settings, files);
  const fileRef = useRef(null);
  const settingsRef = useRef(null);
  const previewHeading = useRef(null);
  const sectionId = useId();
  const [section, setSection] = useState(initialSection === 'output' ? 'output' : 'material');
  const selectSection = value => { history.end(); setSection(value); if (settingsRef.current) settingsRef.current.scrollTop = 0; };
  const outputId = useId();
  const [map, setMap] = useState(MATERIAL_OUTPUT_MAPS.includes(initialMap) ? initialMap : 'baseColor');
  const [packedChannel, setPackedChannel] = useState('rgb');
  const [tiled, setTiled] = useState(false);
  const [previewSize, setPreviewSize] = useState(400);
  const [displaySize, setDisplaySize] = useState(null);
  const [canvasError, setCanvasError] = useState('');
  const [viewMode, setViewMode] = useState(initialViewMode === '3d' ? '3d' : '2d');
  const [view, setView] = useState(MATERIAL_VIEW_DEFAULTS);
  const [split, setSplit] = useState(false);
  const [splitError, setSplitError] = useState('');
  const viewport = useViewport(active && viewMode === '2d', (display.result?.size || 256) * (tiled ? 2 : 1));
  const comparing = split && reference && !display.isReference && viewMode === '2d';
  const displayError = viewMode === '2d' && (canvasError || (comparing && splitError));
  const openOutput = () => {
    selectSection('output');
    onPaneChange?.('settings');
    requestAnimationFrame(() => document.getElementById(outputId + '-name')?.focus());
  };
  const surfaceRef = useRef(null);
  const seedId = useId();
  const gesture = { begin: history.begin, end: history.end };
  const typeLabel = MATERIAL_OPTIONS.find(item => item.value === material)?.label || title;
  const mapDetails = MATERIAL_MAP_DETAILS[map];
  const palette = Object.entries(maps).filter(([key]) => key.endsWith('Color')).map(([, value]) => value);

  useEffect(() => { if (!active) history.end(); }, [active, history.end]);
  useEffect(() => { setReferenceKey(null); }, [settings]);
  useEffect(() => {
    if (!active) return;
    const onKey = event => {
      if (event.defaultPrevented || event.altKey || event.isComposing) return;
      if (event.target.isContentEditable || event.target.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])')) return;
      const key = event.key.toLowerCase();
      if (event.ctrlKey || event.metaKey) {
        if (key !== 'z' && key !== 'y') return;
        event.preventDefault();
        if (key === 'y' || event.shiftKey) history.redo(); else history.undo();
      } else if (['-', '+', '='].includes(key)) {
        event.preventDefault();
        if (viewMode === '2d') viewport.zoom(key === '-' ? -1 : 1);
        else setPreviewSize(size => Math.max(200, Math.min(700, size + (key === '-' ? -50 : 50))));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, history.undo, history.redo, viewMode, viewport.width, viewport.height, viewport.nativeSize]);

  useEffect(() => {
    const surface = surfaceRef.current;
    if (!active || !surface) return;
    const measure = () => setDisplaySize(Math.round(surface.getBoundingClientRect().width));
    measure();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(surface);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, [active, previewSize, viewMode]);

  const slider = (group, key, label, min, max, step = 0.01, integer = false) => <Slider
    label={label} value={settings[group][key]} onChange={group === 'geometry' ? geometryField(key) : mapField(key)}
    min={min} max={max} step={step} integer={integer} defaultValue={workspaceDefaults[group][key]} />;
  const info = display.result?.mapInfo[map];
  const help = {
    baseColor: custom ? 'sRGB · 공통 Height에 두 색을 대응시킨 표면 색상입니다. 조명·AO를 굽지 않습니다.' : 'sRGB · 전용 형태·영역 마스크에 지정한 고유 색상입니다. 조명·AO를 굽지 않습니다.',
    height: '선형 데이터 · 정규화 높이입니다. 실제 길이 단위가 아닙니다.',
    normal: `선형 데이터 · +R은 오른쪽, +G는 이미지 ${info ? (info.positiveY === 'image-up' ? '위쪽' : '아래쪽') : (display.settings.mapSettings.normalY === 'up' ? '위쪽' : '아래쪽')}입니다.`,
    roughness: '선형 데이터 · 0은 매끈함, 1은 거침입니다. Height와 별개의 재질 값입니다.',
    ao: '선형 데이터 · 높이 기반 차폐 추정치입니다. 흰색은 비차폐이며 장면 전체 AO가 아닙니다.',
    packed: '선형 데이터 · RGB는 알파를 무시한 검사 보기입니다. R/G/B/A는 각 채널을 불투명 회색조로 표시합니다. 출력은 원본 RGBA이며 알파도 데이터입니다.',
  };

  return <HistoryGesture.Provider value={gesture}>
    <main className="workspace brick-workspace">
      <section ref={settingsRef} className="settings-panel brick-settings-panel" aria-label={`${title} 재질 설정`}>
        <header className="material-brand">
          <h2 className="workspace-role-title">재질 설정</h2>
          <span className="material-badge">{custom ? '자유 조합' : '전용 생성기'}</span>
        </header>
        <ProjectActions active={active} history={history} reading={files.reading}
          onOpen={() => fileRef.current.click()} onSave={files.save} onExport={openOutput} />
          <input ref={fileRef} type="file" accept="application/json,.json" aria-label={`${title} 프로젝트 JSON 파일`} hidden onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) files.open(file); }} />
        <div className="material-panel-switch" role="group" aria-label="설정 작업 선택">
          <button type="button" aria-pressed={section === 'material'} aria-controls={`${sectionId}-material`} onClick={() => selectSection('material')}>재질 조절</button>
          <button type="button" aria-pressed={section === 'output'} aria-controls={`${sectionId}-output`} onClick={() => selectSection('output')}>출력·패킹</button>
        </div>
        <div className="material-generator-choice">
        <div className="material-cards" role="group" aria-label="Generator (생성 방식)">
          {MATERIAL_OPTIONS.map(option => <button
            key={option.value}
            type="button"
            disabled={!onMaterialChange && option.value !== material}
            aria-label={option.label}
            aria-pressed={option.value === material}
            title={option.label}
            onClick={() => onMaterialChange?.(option.value)}
          >
            <Swatch name={option.value} />
            {option.shortLabel}
          </button>)}
        </div>
        <div className="material-palette" role="img" aria-label={`지정한 표면 색상: ${palette.join(', ')}`}>
          <span>지정 색상</span>{palette.map((value, index) => <span className="material-swatch" key={index} style={{ backgroundColor: value }} title={value} aria-hidden="true" />)}
        </div>
        </div>
        <section id={`${sectionId}-material`} className="material-edit-pane" aria-label="재질 조절 내용" hidden={section !== 'material'}>
        {MATERIAL_PRESETS[material] && <fieldset className="preset-group">
          <legend>{title} 프리셋</legend>
          <div>{MATERIAL_PRESETS[material].map(preset => <button type="button" key={preset.name} onClick={() => {
            history.end();
            setReferenceKey(null);
            history.change(current => materialPresetPatch(preset, workspaceDefaults, current));
          }}><Swatch name={preset.name} />{preset.name}</button>)}</div>
          <small>Seed와 출력 설정은 유지합니다.</small>
        </fieldset>}
        <h2 className="material-core-heading">핵심 설정</h2>

        {surface ? <SurfaceControls material={material} geometry={geometry} maps={maps} geometryField={geometryField} mapField={mapField} /> : custom ? <CustomControls geometry={geometry} maps={maps} geometryField={geometryField} mapField={mapField} /> : <>
        <div className="brick-seed">
          <div><label htmlFor={seedId}>Seed</label>
            <NumericInput id={seedId} label="벽돌 Seed" value={geometry.seed} onChange={geometryField('seed')} min={0} max={4294967295} integer />
          </div>
          <button type="button" onClick={() => geometryField('seed')(Math.floor(Math.random() * 4294967296))}>무작위</button>
        </div>

        <Slider label="Brick Count (가로 벽돌 수)" value={geometry.columns} min={1} max={32} integer defaultValue={4}
          onChange={columns => {
            if (columns !== geometry.columns) {
              history.change(current => ({ geometry: { ...current.geometry, columns, rows: columns * 2 } }));
            }
          }} />
        <p className="control-help">{geometry.columns}열 × {geometry.rows}행 · 열을 바꾸면 행은 두 배로 맞춥니다.</p>
        {slider('geometry', 'mortarWidth', 'Mortar Width (줄눈 폭)', 0, 0.3)}
        {slider('geometry', 'mortarDepth', 'Mortar Depth (줄눈 깊이)', 0, 1)}
        {slider('geometry', 'surfaceRelief', 'Surface Relief (표면 요철)', 0, 1)}
        {slider('geometry', 'damage', 'Damage (손상)', 0, 1)}
        <h2>색상과 거칠기</h2>
        <ColorInput label="Brick Color (벽돌 색상)" value={maps.brickColor} onChange={mapField('brickColor')} />
        {slider('mapSettings', 'roughness', 'Roughness (거칠기)', 0, 1)}
        <p className="control-help">Surface Relief는 표면의 높이 변화량입니다. Roughness는 반사가 퍼지는 정도로, 높이면 반사가 넓고 부드럽게 보입니다.</p>
        <details className="brick-advanced material-advanced"><summary>고급 재질 설정</summary>
          <h3>형태 세부 값</h3>
          <Slider label="Row Pairs (세로 행 쌍)" value={geometry.rows / 2} min={1} max={32} integer defaultValue={4} onChange={pairs => geometryField('rows')(pairs * 2)} />
          <p className="control-help">한 쌍은 2행입니다. 반 칸 엇갈림이 반복되도록 짝수 행을 사용합니다.</p>
          {slider('geometry', 'bevelWidth', 'Bevel Width (모서리 경사 폭)', 0, 0.2)}
          {slider('geometry', 'heightVariation', 'Height Variation (높이 편차)', 0, 1)}
          <h3>영역별 색상과 거칠기</h3>
          <ColorInput label="Mortar Color (줄눈 색상)" value={maps.mortarColor} onChange={mapField('mortarColor')} />
          <ColorInput label="Damage Color (손상면 색상)" value={maps.damageColor} onChange={mapField('damageColor')} />
          {slider('mapSettings', 'colorVariation', 'Color Variation (색상 편차)', 0, 0.5)}
          {slider('mapSettings', 'mortarRoughness', 'Mortar Roughness (줄눈 거칠기)', 0, 1)}
          {slider('mapSettings', 'roughnessVariation', 'Roughness Variation (거칠기 편차)', 0, 1)}
          {slider('mapSettings', 'damageRoughness', 'Damage Roughness Boost (손상부 거칠기 증가)', 0, 1)}
        </details>
        </>}
        </section>
        <section id={`${sectionId}-output`} className="brick-export material-output-pane" aria-label="재질 PNG·ZIP 출력" hidden={section !== 'output'}>
          <h2>PNG·ZIP 출력</h2>
          {display.isReference && <p className="material-current-target" role="note">출력 대상: 현재 B · 기준 A 화면과 관계없이 현재 B의 맵과 설정을 저장합니다. Packed 2D 확인은 현재 B로 전환합니다.</p>}
          <label htmlFor={`${outputId}-name`}>출력 이름</label>
          <input id={`${outputId}-name`} type="text" maxLength={256} value={settings.output.name} onChange={event => outputField('name')(event.target.value)} placeholder={`material-forge-${material}`} />
          <Select label="재질 출력 해상도" value={settings.output.resolution} onChange={value => outputField('resolution')(Number(value))}
            options={[256, 512, 1024, 2048].map(value => ({ value, label: `${value} × ${value}px` }))} />
          <fieldset><legend>ZIP에 넣을 맵</legend>
            {MATERIAL_OUTPUT_MAPS.map(key => <label key={key} htmlFor={`${outputId}-${key}`}>
              <input id={`${outputId}-${key}`} type="checkbox" checked={settings.output.maps.includes(key)} onChange={event => { const checked = event.target.checked; history.change(current => ({ output: { ...current.output, maps: checked ? MATERIAL_OUTPUT_MAPS.filter(map => map === key || current.output.maps.includes(map)) : current.output.maps.filter(map => map !== key) } })); }} />{LABELS[key]}
            </label>)}
          </fieldset>
          {!settings.output.maps.length && <p className="control-help">ZIP에 넣을 맵을 하나 이상 선택하세요. 현재 맵 PNG는 계속 사용할 수 있습니다.</p>}
          <p className="export-summary">PNG {settings.output.maps.length}개 · {settings.output.resolution}px · 프로젝트와 맵 정보 포함</p>
          <button type="button" disabled={files.exporting} onClick={() => files.export(pngKind, map)}>현재 맵 PNG · {LABELS[map]}</button>
          <button type="button" className="primary-export" disabled={files.exporting || !settings.output.maps.length} onClick={() => files.export(zipKind)}>선택 맵 ZIP 저장</button>
          <p className="control-help">ZIP에는 선택 PNG와 project.json·manifest.json을 포함합니다. 출력은 버튼을 누른 시점의 설정으로 다시 계산하며 2×2 보기·확대는 포함하지 않습니다.</p>
          <details className="packing-options"><summary>채널 패킹 설정</summary>
          <MaterialPackingControls settings={settings.output.packing} onChange={outputField('packing')}
            onShowCurrent={() => { history.end(); setSplit(false); setReferenceKey(null); }}
            onPreview={() => { setMap('packed'); setViewMode('2d'); onPaneChange?.('preview'); requestAnimationFrame(() => previewHeading.current?.focus()); }} onExport={() => files.export(pngKind, 'packed')} exporting={files.exporting} />
          </details>
        </section>
        <button type="button" className="reset-project" onClick={() => { history.end(); history.change(defaults, true); }}>전체 초기화</button>
        <details className="material-workspace-help"><summary>작업·파일 안내</summary>
        <p className="control-help">{WORKSPACE_HELP.material.description}</p>
        {onMaterialChange && <p className="control-help">Brick·Stone·Concrete·Tile은 전용 생성기이고 Custom은 자유 조합입니다. 생성기별 설정·이력·출력·보기는 각각 유지됩니다. JSON은 저장한 생성 방식을 선택한 뒤 여세요. 기존 Procedural JSON은 Custom에서 여세요.</p>}
        <p className="control-help">Color Ramp·Curvature·Edge와 기존 텍스처 JSON·프리셋은 상단 ‘텍스처·마스크 도구’에서 사용합니다. 재질 JSON은 저장한 Generator에서 여세요. 두 작업 사이의 설정·맵 전송은 지원하지 않습니다.</p>
        <p className="control-help">새로고침 전 프로젝트 JSON을 저장하세요. 저장한 파일을 열면 설정·패킹·출력 옵션을 복원할 수 있습니다. 2D/3D 보기·조명·채널 검사 보기는 저장하지 않습니다.</p>
        </details>
      </section>
      <section className="preview-panel brick-preview-panel" aria-label={`${title} 재질 맵 미리보기`}>
        <header className="material-preview-header">
        <div><p className="material-eyebrow">{typeLabel} · Seed {display.settings.geometry.seed}</p><h2 tabIndex={-1} ref={previewHeading}>{title} 재질 · {viewMode === '2d' ? '2D 맵' : '3D 미리보기'}</h2></div>
        <div className="preview-buttons">
        <div className="material-view-switch" role="group" aria-label="재질 미리보기 방식">
          <button type="button" aria-pressed={viewMode === '2d'} onClick={() => setViewMode('2d')}>2D 맵</button>
          <button type="button" aria-pressed={viewMode === '3d'} onClick={() => setViewMode('3d')}>3D 재질</button>
        </div>
        <button type="button" className="compare-button" disabled={!reference && !canCapture}
          title="현재 256px 결과를 기준 A로 보관한 뒤 비교합니다"
          onClick={() => {
            if (!reference) captureReference();
            else { setSplit(false); setReferenceKey(display.isReference ? null : stableKey(settings)); }
          }}>{reference ? (display.isReference ? '현재 B 보기' : '기준 A 보기') : 'A/B 비교'}</button>
        </div>
        </header>
        {reference && <div className="compare-row">
          <span>기준 A · {reference.settings.geometry.seed} / 현재 B · {geometry.seed}</span>
          {viewMode === '2d' && <button type="button" aria-pressed={!!comparing}
            onClick={() => { setReferenceKey(null); setSplit(!comparing); }}>분할 보기</button>}
          <button type="button" disabled={!canCapture} onClick={() => { setSplit(false); captureReference(); }}>기준 갱신</button>
          <button type="button" onClick={() => { setReference(null); setReferenceKey(null); setSplit(false); setComparisonError(''); }}>비교 해제</button>
          <small>저장·출력은 현재 B</small>
        </div>}
        {comparisonError && <p role="alert">{comparisonError}</p>}
        <WorkspaceSlot name="status" active={active}>
        <section className="job-status material-generation-status" aria-label="재질 생성 상태" data-state={preview.state.error || displayError ? 'error' : preview.state.busy ? 'busy' : preview.state.cancelled ? 'cancelled' : 'idle'}>
          <p role="status">{reference ? '현재 B · ' : ''}{preview.state.label}{comparing ? ' · A/B 분할' : display.isReference ? ' · 화면은 기준 A 보관본' : ''}{!display.isReference && preview.result && !preview.current ? ' · 이전 설정 또는 초안 결과 표시 중' : ''}</p>
          {preview.state.error && <p role="alert">{preview.state.error}</p>}
          {displayError && <p role="alert">{displayError}</p>}
          {preview.state.busy && <button type="button" onClick={preview.cancel}>재질 생성 취소</button>}
          {!preview.state.busy && (preview.state.error || preview.state.cancelled) && <button type="button" onClick={preview.retry}>재질 생성 재시도</button>}
          <p className="control-help">맵 5종 · {preview.result ? `${preview.result.ms.toFixed(0)}ms` : '준비 중'}</p>
        </section>

        <section className="material-save-status" aria-label="프로젝트 변경 상태" data-state={saveStatus.state}>
          <p role="status">{saveStatus.label}</p><details><summary>저장 기준</summary><p className="control-help">{saveStatus.detail}</p></details>
          {display.isReference && <p className="material-current-target">현재 B의 저장 상태 · 프로젝트 저장은 현재 B를 사용합니다.</p>}
        </section>
        {files.notice && <p className="operation-status" role="status">{files.notice}</p>}

        {(files.exporting || files.canRetry) && <section className="job-status" aria-label="재질 출력 상태">
          <p role="status">{files.exporting ? `${files.progress?.stage} · 완료 단계 ${files.progress?.done}/${files.progress?.total}` : '이전 재질 출력을 다시 시도할 수 있습니다.'}</p>
          {files.job && <p className="control-help">시작 설정: Seed {files.job.document.settings.geometry.seed} · {files.job.document.settings.output.resolution}px · {files.job.kind === pngKind ? LABELS[files.job.map] : files.job.document.settings.output.maps.map(key => LABELS[key]).join(', ')}</p>}
          {files.exporting && <><progress aria-label="재질 출력 완료 단계" value={files.progress?.done || 0} max={files.progress?.total || 1} /><button type="button" onClick={files.cancel}>재질 출력 취소</button></>}
          {files.canRetry && <button type="button" onClick={files.retry}>이전 출력 재시도</button>}
          <p className="control-help">출력 중에도 편집할 수 있습니다. 이전 출력 재시도는 이후 편집을 반영하지 않습니다.</p>
        </section>}
        </WorkspaceSlot>
        {viewMode === '2d' ? (
          <PreviewStage viewport={viewport}
            seeds={comparing ? [reference.settings.geometry.seed, geometry.seed] : null}
            reference={comparing && <MapCanvas result={reference.result} map={map} packing={reference.settings.output.packing}
              channel={packedChannel} tiled={tiled} label={title + ' 기준 A'} onError={setSplitError} />}>
            <MapCanvas result={display.result} map={map} packing={display.settings.output.packing}
              channel={packedChannel} tiled={tiled} onError={setCanvasError}
              label={title + ' ' + LABELS[map] + (display.isReference ? ' 기준 A' : '') + (tiled ? ' 2×2 반복' : '')} />
          </PreviewStage>
        ) : <div className="material-stage">
          <div ref={surfaceRef} className="preview-surface brick-preview-surface" style={{ width: 'min(' + previewSize + 'px, 100%)' }}>
            <MaterialPreview result={display.result} view={view} active={active} onViewChange={setView} materialLabel={display.isReference ? title + ' 기준 A' : title} />
          </div>
        </div>}
        {viewMode === '2d' && <div className="preview-actions material-map-toolbar" role="group" aria-label="재질 맵 선택">
          {MATERIAL_OUTPUT_MAPS.map(key => <OutputButton key={key} val={key} label={<><MapCanvas result={display.result} map={key} packing={display.settings.output.packing} /><span className="material-map-name">{LABELS[key]}</span>{' '}<small className="material-map-meaning">{MATERIAL_MAP_DETAILS[key].title}</small></>} active={map === key} onClick={() => setMap(key)} />)}
          {map === 'packed' && <Select label="Packed 채널 보기" value={packedChannel} onChange={setPackedChannel}
            options={['rgb', 'r', 'g', 'b', 'a'].map(value => ({ value, label: value === 'rgb' ? 'RGB (A 무시)' : value.toUpperCase() }))} />}
        </div>}
        <div className="brick-view-actions">
          {viewMode === '2d' && <Toggle label="2×2 반복 보기" value={tiled} onChange={setTiled} />}
          {viewMode === '2d' ? <ZoomTools viewport={viewport} prefix="재질 " /> : <div role="group" aria-label="재질 미리보기 크기">
            <button type="button" title="미리보기 축소 (-)" aria-label="재질 미리보기 축소" disabled={previewSize <= 200} onClick={() => setPreviewSize(size => Math.max(200, size - 50))}>−</button>
            <span>표시 {displaySize === null ? '측정 중' : `${displaySize}px`} · 설정 {previewSize}px</span>
            <button type="button" title="미리보기 확대 (+ / =)" aria-label="재질 미리보기 확대" disabled={previewSize >= 700} onClick={() => setPreviewSize(size => Math.min(700, size + 50))}>+</button>
          </div>}
          <button type="button" className="material-export-link" onClick={openOutput}>출력·패킹 설정</button>
          <button type="button" className="primary-export" disabled={files.exporting} onClick={() => files.export(pngKind, map)}>현재 맵 PNG · {LABELS[map]} ({reference ? '현재 B · ' : ''}{settings.output.resolution}px)</button>
        </div>
        {viewMode === '3d' && <MaterialMapControls maps={maps} defaults={workspaceDefaults.mapSettings} mapField={mapField} referenceVisible={display.isReference} />}
        <dl className="material-dimensions" aria-label="미리보기와 출력 크기">
          <div><dt>화면 표시</dt><dd>{viewMode === '2d' ? viewport.size + 'px' : displaySize === null ? '측정 중' : `${displaySize}px`}</dd></div>
          <div><dt>계산 해상도</dt><dd>{display.result?.size || 256} × {display.result?.size || 256}</dd></div>
          <div><dt>출력 해상도</dt><dd>{settings.output.resolution} × {settings.output.resolution}</dd></div>
        </dl>
        <section className="material-map-info" aria-label="현재 보기 설명" style={{ '--map-accent': viewMode === '2d' ? mapDetails.accent : '#8dbdf5' }}>
          <div className="material-map-info-heading"><h3>{viewMode === '2d' ? `${mapDetails.label} · ${mapDetails.title}` : '3D · 재질 종합'}</h3><span className="material-badge">{viewMode === '2d' ? mapDetails.space : '비금속 · Metallic 0'}</span></div>
          <p>{viewMode === '2d' ? mapDetails.purpose : '색상·요철 방향·거칠기·차폐를 함께 확인합니다.'}</p>
          <details><summary>맵 해석·한계</summary><p className="control-help">{viewMode === '2d' ? help[map] : 'Base Color·Normal·Roughness·AO를 함께 표시합니다. 요철은 Normal로 표현하며 Height로 형상을 변형하지 않습니다. Normal·AO 강도는 위의 재질 요철·차폐에서 조절하고 방향·반경은 2D의 해당 맵에서 조절하세요.'}</p></details>
        </section>
        {viewMode === '2d' && (map === 'normal' || map === 'ao') && <MaterialMapControls maps={maps} defaults={workspaceDefaults.mapSettings} mapField={mapField} kind={map} referenceVisible={display.isReference} />}
        {viewMode === '3d' && <>
          <details className="lighting-options"><summary>3D 형태·조명·반복</summary>
            <MaterialViewControls view={view} onChange={setView} />
          </details>
          <p className="control-help">보기·조명·반복은 PNG·ZIP에 포함하지 않습니다. 3D에서 현재 맵 PNG는 마지막으로 선택한 2D 맵을 저장합니다.</p>
        </>}
        <details className="comparison-help"><summary>비교 방법과 기준 관리</summary>
        <MaterialComparisonControls reference={reference} isReference={display.isReference} canCapture={!!canCapture} onCapture={captureReference}
          onToggle={() => { history.end(); setSplit(false); setReferenceKey(display.isReference ? null : stableKey(settings)); }}
          onClear={() => { setReference(null); setSplit(false); setReferenceKey(null); setComparisonError(''); }} error="" />

        </details>
        <p className="control-help">표시 크기와 계산 해상도는 다릅니다. 조작 중 96px 초안의 Normal·AO는 최종 256px와 차이가 날 수 있습니다.</p>
      </section>
    </main>
  </HistoryGesture.Provider>;
}
