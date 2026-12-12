import React from 'react';
import { NOISE_GROUPS } from '../data/options.js';
import { DEFAULTS } from '../settings/defaults.js';
import { Select, Slider, SeedInput, Toggle } from './controls.jsx';

const sourceVersions = [
  { value: 'v5', label: 'v5 (새 작업)' },
  { value: 'stable', label: '안정화 v4' },
  { value: 'legacy', label: '호환 v3' },
];

export function SourceVersion({ value, onChange, custom = false }) {
  return <>
    <Select
      label={custom ? '형태 생성기 버전' : '생성기'}
      value={value}
      onChange={onChange}
      options={custom ? sourceVersions.filter(option => option.value !== 'legacy') : sourceVersions}
    />
    <p className="control-help">
      {value === 'v5'
        ? 'Truchet의 Seed, 선형 그라디언트 방향, Worley의 거리 계산을 수정했습니다.'
        : '기존 결과를 유지합니다. Truchet, 선형 그라디언트, Worley의 수정 사항을 적용하려면 v5를 선택하세요.'}
      {value === 'legacy' ? ' v3는 픽셀 기준 필터와 Packed 상수 제한을 유지합니다.' : ' 필터와 파생 맵은 256px 기준입니다.'}
    </p>
  </>;
}

const CATEGORY_LABELS = {Noise:'노이즈', Pattern:'패턴', Gradient:'그라디언트'};
const usesSeed = type => ['perlin','value','worley','domainWarp','scratches','truchet'].includes(type);
const usesScale = type => !['gradientLinear','gradientRadial','gradientDiamond'].includes(type);
const usesFbm = type => ['perlin','value','worley'].includes(type);
const DETAILS = {
  brick: [['patternMortar','줄눈 폭',0.01,0.2,0.01],['patternRowOffset','행 어긋남',0,1,0.05]],
  checker: [['patternSoftness','경계 부드러움',0,0.5,0.01]],
  hexagon: [['patternEdgeWidth','육각형 폭',0.1,0.8,0.01]],
  gradientLinear: [['patternAngle','방향',0,360,1]],
  grid: [['patternLineWidth','선 폭',0.02,0.5,0.01],['patternAngle','방향',0,360,1]],
  stripes: [['patternLineWidth','선 폭',0.02,0.5,0.01],['patternAngle','방향',0,360,1]],
  weave: [['patternLineWidth','실 폭',0.02,0.5,0.01]],
  dots: [['patternDotSize','점 크기',0.05,0.5,0.01]],
  crosshatch: [['patternLineWidth','선 폭',0.02,0.5,0.01],['patternAngle','방향',0,360,1]],
  scratches: [['patternAngle','방향',0,360,1]],
  herringbone: [['patternLineWidth','선 폭',0.02,0.5,0.01]],
  domainWarp: [['warpStrength','Warp Strength',0.1,8,0.1],['warpIterations','Warp Iterations',1,5,1]],
};
const hasSourceDetails = type => Boolean(DETAILS[type]?.length) || usesFbm(type);

function SourceDetails({settings, field, layer2=false}) {
  const type=settings[layer2?'blend2Type':'noiseType'];
  const prefix=layer2?'Layer 2 ':'';
  const slider=([key,label,min,max,step])=><Slider key={key} label={prefix+label} value={settings[key]} onChange={field(key)} defaultValue={DEFAULTS[key]} min={min} max={max} step={step} integer={key==='octaves'||key==='warpIterations'}/>;
  return <div className="source-detail-controls">
    {(DETAILS[type]||[]).map(slider)}
    {type==='worley'&&<>
      <Select label={prefix+'Distance'} value={settings.distanceMetric} onChange={field('distanceMetric')} options={['euclidean','manhattan','chebyshev'].map(value=>({value,label:value}))}/>
      <Select label={prefix+'Worley Output'} value={settings.worleyOutput} onChange={field('worleyOutput')} options={['f1','f2','f2-f1'].map(value=>({value,label:value}))}/>
    </>}
    {usesFbm(type)&&<Toggle label={prefix+'Enable fBm'} value={settings.useFbm} onChange={field('useFbm')}/>}
    {type==='domainWarp'&&<p className="control-help">왜곡 계산은 아래 옥타브 값을 항상 사용합니다.</p>}
    {(usesFbm(type)||type==='domainWarp')&&<fieldset className="source-octaves" disabled={usesFbm(type)&&!settings.useFbm}>
      <legend>{type==='domainWarp'?'왜곡 세부 설정':'fBm 세부 설정'}</legend>
      {usesFbm(type)&&!settings.useFbm&&<p className="control-help">Enable fBm을 켜면 조절할 수 있습니다.</p>}
      {slider(['octaves','Octaves',1,10,1])}
      {slider(['lacunarity','Lacunarity',1,4,0.1])}
      {slider(['persistence','Persistence',0.1,1,0.05])}
    </fieldset>}
  </div>;
}

function SourceControls({settings, field, layer2=false, hideSeed=false, showDetails=true}) {
  const typeKey=layer2?'blend2Type':'noiseType';
  const type=settings[typeKey];
  const group=NOISE_GROUPS.find(group=>group.options.some(option=>option.value===type));
  const prefix=layer2?'Layer 2 ':'';
  const slider=([key,label,min,max,step])=><Slider key={key} label={prefix+label} value={settings[key]} onChange={field(key)} defaultValue={DEFAULTS[key]} min={min} max={max} step={step} integer={key==='octaves'||key==='warpIterations'}/>;
  return <section aria-label={layer2?'레이어 2 소스 설정':'기본 소스 설정'}>
    <div className="source-categories" role="group" aria-label={prefix+'소스 분류'}>
      {NOISE_GROUPS.map(category=><button type="button" key={category.label} aria-pressed={category===group}
        onClick={()=>{if(category!==group)field(typeKey)(category.options[0].value);}}>{CATEGORY_LABELS[category.label]}</button>)}
    </div>
    <Select label={layer2?'Layer 2 Source':'Source Type'} value={type} onChange={field(typeKey)} options={group.options}/>
    {usesScale(type)&&slider([layer2?'blend2Scale':'scale', 'Scale',0.5,50,0.5])}
    {usesSeed(type)&&!hideSeed&&<SeedInput label={prefix+'Seed'} value={settings[layer2?'blend2Seed':'seed']} onChange={field(layer2?'blend2Seed':'seed')}/>}
    {!usesSeed(type)&&<p className="control-help">이 소스는 Seed를 사용하지 않습니다.{!usesScale(type)&&' Scale도 적용되지 않습니다.'}</p>}
    {settings.useBlend&&<p className="control-help">소스·Scale·Seed는 레이어별 값입니다. 아래 세부 값은 해당 값을 사용하는 두 레이어가 공유합니다.</p>}
    {showDetails&&<SourceDetails settings={settings} field={field} layer2={layer2}/>}
  </section>;
}
export {SourceControls, SourceDetails, hasSourceDetails, usesSeed, usesScale};
