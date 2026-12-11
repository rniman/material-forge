import React from 'react';
import { Select, Toggle } from './controls.jsx';
import { PACKING_CHANNELS, MATERIAL_PACK_SOURCES, MATERIAL_PACK_PRESETS, packingPresetId } from '../settings/material-packing.js';

export function MaterialPackingControls({ settings, onChange, onPreview, onShowCurrent, onExport, exporting }) {
  const preset = packingPresetId(settings);
  const field = (key, name) => value => onChange({ ...settings, channels: { ...settings.channels, [key]: { ...settings.channels[key], [name]: value } } });
  return <section className="material-packing" aria-label="재질 채널 패킹">
    <h3>Channel Packing (채널 패킹)</h3>
    <p className="control-help">선형 맵을 RGBA 한 장에 배치합니다. Metallic은 비금속 상수 0이고, Roughness 반전은 Smoothness입니다. Height는 별개의 높이 데이터입니다.</p>
    <div className="project-actions" role="group" aria-label="재질 패킹 프리셋">
      {MATERIAL_PACK_PRESETS.map(item => <button key={item.id} type="button" aria-pressed={preset === item.id} onClick={() => onChange(item.settings)}>{item.label}</button>)}
    </div>
    <p className="control-help">{MATERIAL_PACK_PRESETS.find(item => item.id === preset)?.description || '사용자 지정 채널 구성입니다. 각 채널을 연결할 셰이더 입력을 확인하세요.'}</p>
    {PACKING_CHANNELS.map(key => <fieldset key={key}><legend>{key.toUpperCase()} 채널</legend>
      <Select label={`Packed ${key.toUpperCase()} 소스`} value={settings.channels[key].source} onChange={field(key, 'source')} options={MATERIAL_PACK_SOURCES} />
      <Toggle label={`Packed ${key.toUpperCase()} 반전 (1−값)`} value={settings.channels[key].invert} onChange={field(key, 'invert')} />
    </fieldset>)}
    <button type="button" onClick={() => { onShowCurrent?.(); onPreview(); }}>Packed 2D 확인</button>
    <button type="button" disabled={exporting} onClick={onExport}>Packed PNG 저장</button>
    <p className="control-help">Packed를 ZIP에 포함하려면 ‘ZIP에 넣을 맵’에서 Packed를 선택하세요. 알파도 데이터이며 PNG의 원본 RGBA를 유지합니다. 선형 데이터로 가져오고 엔진의 채널 연결·압축 설정을 맞추세요. 프리셋 이름만으로 자동 호환을 보장하지 않습니다.</p>
  </section>;
}
