export const HELP_TOPICS=[
  {title:'소스·Seed·fBm',role:'큰 형태와 반복 가능한 무작위 패턴을 정합니다.',values:'Scale, Seed, Octaves, Lacunarity, Persistence',direction:'Scale은 무늬 밀도, Octaves는 세부 단계와 계산량을 늘립니다.',example:'디졸브 예제에서 Seed만 바꿔 형태 변형을 비교합니다.',limits:'패턴에는 fBm이 적용되지 않습니다. Domain Warp는 토글과 무관하게 옥타브 값을 사용합니다.'},
  {title:'레이어·Levels·Filters',role:'높이의 합성과 값 분포를 조절합니다.',values:'Blend Opacity, Brightness, Contrast, Gamma, Blur, Sharpen, Threshold, Posterize',direction:'Blur는 부드럽게, Sharpen은 경계를 강조합니다. Threshold·Posterize는 연속 단계를 줄입니다.',example:'벽돌 예제에서 Multiply 합성을 조절해 줄눈을 유지하며 표면을 바꿉니다.',limits:'레이어 2는 여러 소스 세부 값을 레이어 1과 공유합니다. v4·v5의 Blur는 256px 기준 UV 범위이며, 호환 v3는 출력 픽셀 단위입니다.'},
  {title:'맵·해상도',role:'같은 Height에서 표면 방향·높이 기반 음영·굴곡을 계산합니다.',values:'Normal Strength, AO Radius/Intensity, Curvature Strength, 출력 해상도',direction:'Strength는 표현을 강조합니다. AO Radius는 주변 픽셀 탐색 범위를 넓혀 계산량을 늘립니다.',example:'256px와 1024px를 각각 출력해 같은 UV 지점과 작은 결을 비교합니다.',limits:'v4·v5는 256px 기준 UV 간격으로 계산합니다. 96px 초안·작은 결·비반복 가장자리에는 해상도 차이가 남습니다. 호환 v3는 기존 픽셀 기준입니다. Normal Invert는 R/G 둘 다 반전하며 Y만 전환하는 옵션이 아닙니다.'},
  {title:'RGBA·Color Ramp·패킹',role:'높이를 색으로 표현하거나 채널별 데이터를 검사합니다.',values:'Channels, Ramp, R/G/B/A Source, 채널별 Invert',direction:'Height RGBA는 Seed와 +1000/+2000/+3000의 네 결과를 담습니다. A 보기에서는 Alpha를 불투명 회색조로 표시합니다.',example:'Packed의 각 채널을 R/G/B/A 보기로 확인한 뒤 원본 RGBA를 저장합니다.',limits:'채널 보기는 출력에 적용되지 않습니다. v4·v5는 모든 채널의 상수·반전을 처리합니다. 호환 v3는 A=const0이 255이며 const0 반전이 적용되지 않습니다. 엔진 이름만으로 재질 호환성을 보장하지 않습니다.'},
  {title:'작업·캐시·출력',role:'미리보기와 출력 계산을 분리하고 설정과 맵을 함께 저장합니다.',values:'미리보기 재시도/취소, 출력 취소, 선택 맵 ZIP',direction:'슬라이더 조작 중에는 96px 초안, 종료 후 256px를 생성합니다. 출력 해상도는 별도로 선택합니다.',example:'Height·Normal·AO를 선택하고 ZIP을 저장하면 project.json으로 같은 설정을 복원할 수 있습니다.',limits:'단계 표시는 경과 시간의 백분율이 아닙니다. 취소하면 진행 중 Worker와 해당 캐시를 폐기합니다. Worker 실행이 차단되면 오류와 재시도를 제공하며 메인 스레드 계산으로 전환하지 않습니다.'},
];

export function seamlessAdvice(settings) {
  if(!settings.seamless)return 'Seamless 꺼짐: 반복 연결을 보장하지 않습니다.';
  if(settings.generatorMode==='v5')return 'Worley는 옥타브별로 정수 셀 수를 사용합니다. 선형 그라디언트는 경계에서 이어지도록 밝기가 오르내립니다. 다른 패턴의 경계 혼합은 겹침이나 중간 회색을 만들 수 있습니다. 2×2 보기에서 확인하세요.';
  if(settings.generatorMode==='stable')return '안정화 v4: Worley는 옥타브별 셀 수를 올림하여 반복합니다. 패턴·그라디언트는 이동한 복사본을 경계 혼합하므로 겹침·중간 회색이 생길 수 있습니다. 원래 마스크의 급격한 경계·작은 결은 2×2 및 출력 해상도로 확인하세요.';
  const types=[settings.noiseType,...(settings.useBlend?[settings.blend2Type]:[])];
  const notes=['Seamless는 모든 설정 조합의 보증이 아닙니다. 2×2 보기와 실제 출력 해상도에서 경계를 확인하세요.'];
  if(types.includes('worley'))notes.push('Worley: Scale·Lacunarity·Octaves가 만드는 비정수 주기에 주의하세요.');
  if(types.includes('brick'))notes.push('Brick: 줄 수와 Row Offset 조합에 따라 세로 경계가 어긋납니다.');
  if(types.some(type=>!['perlin','value','domainWarp','worley','brick'].includes(type)))notes.push('Pattern/Gradient: 회전·Scale·소스 자체의 주기가 화면 경계와 일치하지 않을 수 있습니다.');
  return notes.join(' ');
}

export const ENGINE_GUIDES=[
  {title:'Unreal Engine 5.8 · Material Inputs',url:'https://dev.epicgames.com/documentation/unreal-engine/material-inputs-in-unreal-engine',text:'Roughness·Metallic·AO는 다른 속성입니다. 현재 UE5 ORM 프리셋은 R=AO, G=Height, B=0, A=1이며 G를 실제 Roughness로 해석하면 안 됩니다. 비금속은 Metallic 입력을 0으로 사용합니다.'},
  {title:'Unity HDRP 17.0.4 · Mask Map',url:'https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/Mask-Map-and-Detail-Map.html',text:'공식 Mask Map은 R=Metallic, G=AO, B=Detail Mask, A=Smoothness이며 sRGB를 끄고 Default로 임포트합니다. 현재 Unity Mask 프리셋의 A는 반전 Height이므로 실제 Smoothness를 대신하지 않습니다. URP에는 이 지침을 그대로 적용하지 않습니다.'},
];
