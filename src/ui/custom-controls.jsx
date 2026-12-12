import React from 'react';
import { SourceControls, SourceDetails, SourceVersion, hasSourceDetails } from './source-controls.jsx';
import { ColorInput } from './color-input.jsx';
import { Slider, Select, Toggle, SeedInput } from './controls.jsx';
import { CUSTOM_GEOMETRY_DEFAULTS, CUSTOM_MAP_DEFAULTS } from '../settings/custom-material.js';
import { BLEND_MODE_OPTIONS } from '../data/options.js';

export function CustomControls({ geometry, maps, geometryField, mapField }) {
  const sourceSlider = (key, label, min, max, step = 0.01, integer = false) => <Slider label={label} value={geometry[key]} onChange={geometryField(key)} min={min} max={max} step={step} integer={integer} defaultValue={CUSTOM_GEOMETRY_DEFAULTS[key]} />;
  const mapSlider = (key, label, min, max, step = 0.01) => <Slider label={label} value={maps[key]} onChange={mapField(key)} min={min} max={max} step={step} defaultValue={CUSTOM_MAP_DEFAULTS[key]} />;
  return <>
    <p className="control-help">Custom은 프리셋 없이 기본 소스부터 자유롭게 조합합니다. Source → Blend → Levels·Filters → Color·Roughness 순으로 다듬으세요. 전용 표면은 Generator에서 Brick·Stone·Concrete·Tile을 선택합니다.</p>
    <p className="control-help">단순 벽돌 패턴은 Pattern → Brick, 개별 높이·손상·줄눈을 조절하는 전용 벽돌은 Generator → Brick에서 선택하세요.</p>
    <h2>Height Sources (형태 소스)</h2>
    {geometry.generatorMode === 'stable' && (
      <p className="operation-status">기존 v4 설정입니다. 고급 재질 설정에서 v5로 바꿀 수 있습니다.</p>
    )}
    <SeedInput label="Material Seed (재질 Seed)" value={geometry.seed} onChange={geometryField('seed')} />
    <SourceControls settings={geometry} field={geometryField} hideSeed showDetails={false} />
    <Toggle label="Seamless (반복 경계 처리)" value={geometry.seamless} onChange={geometryField('seamless')} />
    {!geometry.seamless && <p className="operation-status">Seamless가 꺼져 있어 2×2·3D 반복 경계가 이어지지 않을 수 있습니다.</p>}
    <h2>Base Color (표면 색상)</h2>
    <ColorInput label="Low Color (낮은 영역 색상)" value={maps.lowColor} onChange={mapField('lowColor')} />
    <ColorInput label="High Color (높은 영역 색상)" value={maps.highColor} onChange={mapField('highColor')} />
    <p className="control-help">Height를 두 색의 공통 마스크로 사용합니다. 빛·AO를 굽지 않으며, 두 색을 같게 하면 단색 재질이 됩니다.</p>
    <h2>Roughness (반사 거칠기)</h2>
    {mapSlider('roughness', 'Roughness (기본 거칠기)', 0, 1)}
    <details className="brick-advanced material-advanced"><summary>고급 재질 설정</summary>
      <SourceVersion custom value={geometry.generatorMode} onChange={geometryField('generatorMode')} />
      {hasSourceDetails(geometry.noiseType) && <>
        <h3>Source Details (소스 세부 값)</h3>
        <SourceDetails settings={geometry} field={geometryField} />
      </>}
      <h3>Blend (레이어 합성)</h3>
      <Toggle label="Blend Layer 2 (두 번째 소스 합성)" value={geometry.useBlend} onChange={geometryField('useBlend')} />
      {geometry.useBlend && <section aria-label="커스텀 레이어 합성">
        <Select label="Blend Mode (합성 방식)" value={geometry.blendMode} onChange={geometryField('blendMode')} options={BLEND_MODE_OPTIONS} />
        {sourceSlider('blendOpacity', 'Blend Opacity (합성 비율)', 0, 1)}
        <SourceControls settings={geometry} field={geometryField} layer2 />
      </section>}
      <Toggle label="Invert Height (높이 반전)" value={geometry.invert} onChange={geometryField('invert')} />
      <p className="control-help">두 소스와 Levels·필터를 합친 Height를 맵 전체가 공유합니다. Material Seed는 기본 소스와 Roughness 미세 패턴에 사용하며, Seed를 사용하지 않는 패턴에서도 미세 패턴에는 적용됩니다. 레이어 2는 소스·Scale·Seed 외의 형태 세부 값을 공유합니다. Seamless의 패턴 경계 혼합은 무늬를 바꿀 수 있으니 반복 보기로 확인하세요.</p>
      <h3>Levels (높이 보정)</h3>
      {sourceSlider('brightness', 'Brightness (높이 밝기)', -0.5, 0.5)}
      {sourceSlider('contrast', 'Contrast (높이 대비)', 0.1, 3)}
      {sourceSlider('gamma', 'Gamma (중간 높이)', 0.2, 3)}
      <h3>Filters (형태 필터)</h3>
      <Toggle label="Enable Filters (필터 적용)" value={geometry.filterEnabled} onChange={geometryField('filterEnabled')} />
      <fieldset className="source-octaves" disabled={!geometry.filterEnabled}><legend>Filter Settings (필터 설정)</legend>
        {!geometry.filterEnabled && <p className="control-help">Enable Filters를 켜면 적용됩니다.</p>}
        {sourceSlider('filterBlurAmt', 'Blur (부드럽게)', 0, 8, 1, true)}
        {sourceSlider('filterSharpenAmt', 'Sharpen (선명하게)', 0, 5)}
        <Toggle label="Threshold (이진 마스크)" value={geometry.filterUseThreshold} onChange={geometryField('filterUseThreshold')} />
        {geometry.filterUseThreshold && sourceSlider('filterThreshold', 'Threshold Level (구분 높이)', 0, 1)}
        {sourceSlider('filterPosterizeSteps', 'Posterize Steps (높이 단계)', 0, 16, 1, true)}
        <p className="control-help">Posterize 0·1은 비활성, 2 이상은 해당 단계로 나눕니다. 픽셀 필터는 256px 기준 UV 크기를 사용합니다.</p>
      </fieldset>
      <h3>Roughness Details (거칠기 세부 값)</h3>
      {mapSlider('roughnessVariation', 'Micro Variation (미세 편차)', 0, 1)}
      {maps.roughnessVariation > 0 && mapSlider('roughnessScale', 'Micro Scale (미세 패턴 크기)', 0.5, 50, 0.5)}
      {mapSlider('roughnessHeightInfluence', 'Height Influence (높이 영향)', -1, 1)}
      <p className="control-help">거칠기는 기본값과 Seed에서 파생한 별도 미세 패턴으로 만듭니다. Height Influence가 0이면 높이와 독립, 양수면 높은 곳이 거칠어지고 음수면 매끄러워집니다. 높이만으로 실제 재질 속성을 추정하지 않습니다.</p>
    </details>
  </>;
}
