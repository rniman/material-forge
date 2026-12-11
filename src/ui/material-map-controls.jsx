import React from 'react';
import { Slider, Select } from './controls.jsx';

// These edit saved material settings, using the workspace's history gesture.
// Keep them outside MaterialViewControls' view-only gesture provider.
export function MaterialMapControls({ maps, defaults, mapField, kind = 'both', referenceVisible = false }) {
  const both = kind === 'both';
  return <section className={both ? 'material-map-strengths' : 'map-adjustments'} aria-label={both ? '3D 재질 맵 설정' : kind === 'normal' ? '재질 Normal 설정' : '재질 AO 설정'}>
    {both && <h3>재질 요철·차폐</h3>}
    {referenceVisible && <p className="material-current-target" role="note">기준 A 표시 중 · 아래 값은 현재 B의 설정입니다. 값을 수정하면 현재 B로 돌아옵니다.</p>}
    {kind !== 'ao' && <Slider label="Normal Strength (노멀 강도)" value={maps.normalStrength} onChange={mapField('normalStrength')} min={0} max={20} step={0.5} defaultValue={defaults.normalStrength} />}
    {kind === 'normal' && <Select label="Normal Y (+G 방향)" value={maps.normalY} onChange={mapField('normalY')} options={[{ value: 'up', label: '이미지 위쪽' }, { value: 'down', label: '이미지 아래쪽' }]} />}
    {kind === 'ao' && <Slider label="AO Radius (차폐 반경)" value={maps.aoRadius} onChange={mapField('aoRadius')} min={1} max={12} step={1} integer defaultValue={defaults.aoRadius} />}
    {kind !== 'normal' && <Slider label="AO Strength (차폐 강도)" value={maps.aoIntensity} onChange={mapField('aoIntensity')} min={0} max={30} step={0.5} defaultValue={defaults.aoIntensity} />}
    {both && <p className="control-help">Normal은 빛에 반응하는 요철, AO는 높이 기반 차폐의 강도입니다. 재질 맵을 다시 계산하며 저장·Undo/Redo·PNG·ZIP에도 반영됩니다. 방향·반경은 2D의 해당 맵에서 조절합니다.</p>}
  </section>;
}
