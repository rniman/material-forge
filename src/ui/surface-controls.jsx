import React, { useId } from 'react';
import { Slider, NumericInput } from './controls.jsx';
import { ColorInput } from './color-input.jsx';
import { surfaceDefinition } from '../settings/surface-material.js';
import { SURFACE_CORE_FIELDS } from '../data/material-presentation.js';

const colors = {
  surfaceColor: 'Surface Color (표면 색상)', jointColor: 'Joint Color (틈·줄눈 색상)',
  damageColor: 'Chip Color (깨진 면 색상)', aggregateColor: 'Aggregate Color (골재 색상)',
};
const roughnessLabels = {
  roughness: 'Roughness (표면 거칠기)', jointRoughness: 'Joint Roughness (틈·줄눈 거칠기)',
  damageRoughness: 'Chip Roughness (깨진 면 거칠기)', aggregateRoughness: 'Aggregate Roughness (골재 거칠기)',
  roughnessVariation: 'Micro Variation (미세 거칠기 편차)',
};
export function SurfaceControls({ material, geometry, maps, geometryField, mapField }) {
  const definition = surfaceDefinition(material), seedId = useId();
  const coreFields = SURFACE_CORE_FIELDS[material];
  const shapeControl = c => <Slider key={c.key} label={c.label} value={geometry[c.key]} onChange={geometryField(c.key)} min={c.min} max={c.max} step={c.step} integer={c.integer} defaultValue={c.value} />;
  const roughnessControl = (key, label) => <Slider key={key} label={label} value={maps[key]} onChange={mapField(key)} min={0} max={1} step={0.01} defaultValue={definition.maps[key]} />;
  return <>
    <p className="control-help">{definition.description}</p>
    <div className="brick-seed">
      <div><label htmlFor={seedId}>Seed</label><NumericInput id={seedId} label={`${definition.title} Seed`} value={geometry.seed} onChange={geometryField('seed')} min={0} max={4294967295} integer /></div>
      <button type="button" onClick={() => geometryField('seed')(Math.floor(Math.random() * 4294967296))}>무작위</button>
    </div>
    <h2>{definition.label} · 형태</h2>
    {definition.controls.filter(c => coreFields.includes(c.key)).map(shapeControl)}
    <p className="control-help">전용 형태·영역 마스크를 모든 맵이 공유합니다. 반복 가능한 규칙을 사용하며, 가는 틈·작은 기포는 96px 초안과 출력에서 다르게 보일 수 있습니다. Surface Relief는 높이 변화량이며 실제 메시 변위는 적용하지 않습니다.</p>
    <h2>Base Color (표면 색상)</h2>
    <ColorInput label={colors.surfaceColor} value={maps.surfaceColor} onChange={mapField('surfaceColor')} />
    <h2>Roughness (반사 거칠기)</h2>
    {roughnessControl('roughness', roughnessLabels.roughness)}
    <details className="brick-advanced material-advanced"><summary>고급 재질 설정</summary>
      <h3>형태 세부 값</h3>
      {definition.controls.filter(c => !coreFields.includes(c.key)).map(shapeControl)}
      <h3>Base Color (영역별 색상·편차)</h3>
      {Object.entries(colors).filter(([key]) => key !== 'surfaceColor' && Object.hasOwn(maps, key)).map(([key, label]) => <ColorInput key={key} label={label} value={maps[key]} onChange={mapField(key)} />)}
      <Slider label="Color Variation (색상 편차)" value={maps.colorVariation} onChange={mapField('colorVariation')} min={0} max={0.5} step={0.01} defaultValue={definition.maps.colorVariation} />
      <h3>Roughness (영역별 거칠기·편차)</h3>
      {Object.entries(roughnessLabels).filter(([key]) => key !== 'roughness' && Object.hasOwn(maps, key)).map(([key, label]) => roughnessControl(key, label))}
    </details>
    <p className="control-help">밝기·AO를 색상에 굽지 않습니다. 거칠기는 영역별로 지정한 반사 속성이며 Height로 추론하지 않습니다. 실제 돌·콘크리트·유약의 물리 측정값을 재현하는 모델은 아닙니다.</p>
  </>;
}
