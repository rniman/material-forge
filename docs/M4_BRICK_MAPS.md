# M4 벽돌 재질 맵 연결

기준: 2026-10-17. **Base Color·Height·Normal·Roughness·AO의 코어 생성 완료**. 기존 [벽돌 필드 코어](M4_BRICK_CORE.md)의 형상·Seed·Height 결과는 유지한다. 이후 [재질 Worker·2D UI](M4_WORKSPACE.md), [재질 프로젝트 저장·PNG/ZIP](M4_PROJECT_OUTPUT.md)과 [3D 미리보기](M4_3D_PREVIEW.md)를 연결했다. 실제 GPU·브라우저 검증은 후속 범위다. 이 문서의 코어 검사 PNG와 브라우저 실제 출력 검증을 구분한다.

## API와 버전

```js
import { generateBrickMaterial } from './src/core/materials/brick-maps.js';

const result = generateBrickMaterial(
  { seed: 42, columns: 4, rows: 8 }, // 기존 벽돌 형상 설정
  256,
  { brickColor: '#a8543b', roughness: 0.72, normalY: 'up' },
);
// maps.baseColor / height / normal / roughness / ao: 불투명 RGBA8 배열
// fields: 같은 1회 형상 생성에서 나온 7개 공통 필드
// settings: 기본값이 채워진 형상 설정, mapSettings: 검증한 맵 설정
// mapInfo: 색 공간·축·의미, metallic: 0
```

반환값의 `generatorVersion`은 **mf-brick-maps-v1**, `geometryVersion`은 **mf-brick-v1**이다. 맵 생성과 형상 생성의 재현성 계약을 구분한다. 기존 `generateBrickFields`와 `createBrickSampler`의 API·7필드 해시는 유지한다. 기존 텍스처 v3/v4·프로젝트 포맷 v1·`nf_presets`는 변경하지 않는다.

맵 설정은 `src/settings/brick-maps.js`에서 따로 검증한다. 누락 값은 기본값으로 채우고 일반 객체 외 입력, 알 수 없는 키, 잘못된 색상·범위·방향을 거부한다. 형상 설정과 맵 설정을 JSON으로 직렬화 후 API에 다시 전달하는 복원을 검사했다. 코어 API 자체는 파일 가져오기를 수행하지 않는다. 별도의 [재질 프로젝트 v1](M4_PROJECT_OUTPUT.md)이 두 생성기 버전과 설정·출력 옵션을 함께 저장하며 구형 텍스처 데이터를 자동 변환하지 않는다.

## 맵 설정

| 값 | 기본값 | 범위·역할 |
|---|---|---|
| brickColor | #a8543b | #RRGGBB sRGB 벽돌 색상 |
| mortarColor | #aaa394 | #RRGGBB sRGB 줄눈 색상 |
| damageColor | #c37f57 | #RRGGBB sRGB 손상에 드러난 점토 색상 |
| colorVariation | 0.18 | 0~0.5. 벽돌별·표면별 색 편차 |
| roughness | 0.72 | 0~1. 벽돌의 기본 거칠기 |
| mortarRoughness | 0.9 | 0~1. 줄눈 거칠기 |
| roughnessVariation | 0.12 | 0~1. 별도 Seed의 벽돌별 편차와 공통 표면 결의 기여 |
| damageRoughness | 0.08 | 0~1. 손상 부위 거칠기 증가량 |
| normalStrength | 4 | 0~20. 256px 기준 UV 간격에서 계산한 Normal 강도. 0은 평면 방향 |
| normalY | up | up/down. 양의 G가 향하는 이미지 방향 |
| aoRadius | 4 | 1~12 정수. 256px 기준 주변 샘플 반경 |
| aoIntensity | 1.5 | 0~30. 높이 차이에 의한 차폐 추정 강도. 0은 전체 흰색 |

위 값은 개발용 API 계약이다. UI의 핵심 값 6~8개 구성과 고급 값 노출은 후속 단계에서 정한다. 색상은 6자리 불투명 hex만 허용하며 소문자로 정규화한다. 거칠기는 최종적으로 0~1로 제한한다. 이는 측정한 재질 속성이나 특정 엔진의 완성 재질을 보장하지 않는다.

## 공통 마스크와 맵 의미

- **Base Color**: sRGB 입력 색상을 선형 RGB로 바꾼다. 공통 `brickMask`로 벽돌과 줄눈을 혼합하고 `brickVariation`·`surfaceNoise`로 색 편차, `damageMask`로 노출된 점토 색상을 조절한 뒤 sRGB로 인코딩한다. Height·Normal·AO·미리보기 조명을 굽지 않는다. AO 강도나 높이 깊이를 바꿔도 Base Color는 같다.
- **Height**: 기존 Float32 Height를 회색 RGBA8로 변환한다. 정규화 높이이며 물리 단위가 아니다.
- **Roughness**: 벽돌과 줄눈의 기본값을 공통 피복률로 혼합한다. `brick/roughness` 파생 Seed의 구획별 편차, 공통 표면 결과 손상을 사용한다. Height를 반전하거나 재명명하지 않는다. 높이를 평면으로 해도 거칠기 분포는 유지된다. 0은 매끈함, 1은 거침이며 Smoothness가 아니다.
- **Normal**: 같은 Float32 Height를 Sobel 샘플링한다. XY 기울기와 Z=1을 정규화하고 RGB로 인코딩한다. R의 양의 방향은 이미지 오른쪽, B는 표면 바깥쪽이다. 기본 G의 양의 방향은 이미지 위쪽(`normalY: up`), `down`은 아래쪽이다. 실제 셰이더의 UV·접선 방향과 확인해야 한다.
- **AO**: 같은 Height보다 높은 주변 샘플과의 차이로 음영을 추정한다. 1(흰색)은 비차폐, 어두울수록 차폐 추정이 크다. 장면 전체나 메시 형상을 사용한 물리적 AO가 아니다.

5개 맵은 모두 RGBA 8비트, Alpha=255다. Base Color는 **sRGB**, Height·Normal·Roughness·AO는 **선형 데이터**로 해석한다. 검사 PNG 인코더는 색 공간 프로필을 넣지 않으므로 엔진 가져오기에서 설정해야 한다. Metallic은 반환 메타데이터의 **상수 0**이며 별도 맵은 생성하지 않는다. 앱 패킹은 아직 연결하지 않았다.

Height/AO와 Normal은 기존 변환처럼 내림 양자화하고 Base Color/Roughness는 반올림한다. 중립 Normal은 (127,127,255)이며 정확한 0.5를 표현할 수 없는 8비트 특성이 남는다. up/down은 벡터 부호를 바꾼 뒤 각각 양자화하므로 단순 G 바이트 반전과 1 차이가 날 수 있다.

기존 `computeNormalMap`에는 선택적인 여섯 번째 `ySign`을 추가했다. 기본값 1은 기존 텍스처의 이미지 아래쪽 Y를 보존하고 벽돌 맵의 up 설정은 -1을 전달한다. 기존 Normal Invert 기능과 저장 설정은 변경하지 않았다.

## 반복·해상도·메모리

Normal/AO는 타일 경계를 감싸며 `size/256` 샘플 간격을 사용해 256~2048px의 강도 기준을 유지한다. Base Color/Roughness도 기존 공통 필드의 UV 기준을 따른다. 검사한 기본 설정에서 256·512·1024·2048px 5맵의 같은 UV 바이트가 모두 일치했다. 별도 자동 검사에서는 5열·10행·Seed 73·손상 0.8 설정의 256/512px도 비교했다.

96px 초안은 높이의 이중 선형 보간과 작은 형태의 누락 때문에 Normal·AO가 다를 수 있다. 기본 설정의 공통 UV 비교에서 Normal 최대 119/평균 약 7.56, AO 최대 26/평균 약 5.13 바이트 차이를 기록했다. Base Color·Height·Roughness는 해당 위치에서 차이 0이었다. 초안을 최종 맵 품질 검증에 사용하지 않는다. 전체 설정·해상도 조합의 동일성 보증은 아니다.

반환하는 7필드와 5개 RGBA 맵은 픽셀당 48바이트로 2048px에서 **192MiB**다. AO 임시 Float32 배열을 포함한 계산 중 배열은 약 208MiB이며 인코딩·GC·실행기 오버헤드는 별도다. 코어는 동기 CPU API이고 [재질 미리보기 Worker](M4_WORKSPACE.md)가 96/256px에서 호출한다. 중간 필드는 캐시에 남기지 않고 맵만 기존 64MiB 제한 안에 보관하며 Worker 종료로 취소한다. 256~2048px [출력 Worker](M4_PROJECT_OUTPUT.md)는 미리보기와 분리하고 고해상도 배열을 캐시에 남기지 않는다.

## 실제 검사와 자료

```powershell
npm run build
npm test
npm run verify:brick-maps
```

검사 도구는 `validation/m4-brick-maps/`에 256px PNG 5개, 맵 모음, 반복 이미지와 보고서를 생성한다. 맵 모음은 좌상 Base Color, 우상 Normal, 좌하 Roughness, 우하 AO다.

`npm run build` 성공, `npm test` **50개 통과**(기존 41개 + 맵 검사 9개), `npm run verify:brick-maps` 통과. 기존 M0 대표 설정의 맵 25개와 벽돌 형상 7필드 기준 해시도 유지했다.

- 벽돌 맵 검사 9개: 설정 오류·0값, 형상 필드 불변, 5맵 RGBA·Alpha·색 공간, 버전별 기준 해시, 선형 색상 혼합, 같은 위치의 줄눈·손상·거칠기, 색상/거칠기와 높이·Normal·AO의 독립성, Normal 방향, 설정 복원·극단값, 해상도와 경계 샘플링을 확인한다.
- Normal/AO의 경계 검사는 256px Height를 2×2로 반복한 뒤 원래 UV 간격으로 계산한 결과와 타일 전체를 대조한다. 첫·마지막 픽셀의 일치만으로 판단하지 않는다.
- 기본 256~2048px의 5맵 크기·Alpha·해시·같은 UV 비교와 96px 초안 차이는 [보고서](../validation/m4-brick-maps/report.json)에 기록했다. 시간은 Node의 단일 실행 측정이며 브라우저 성능 보증이 아니다.
- PNG 5개의 크기·RGBA·원본 픽셀을 `node:zlib`로 독립 디코딩하여 대조했다. [맵 모음](../validation/m4-brick-maps/maps.png), [Base Color 반복](../validation/m4-brick-maps/tiled-baseColor.png), [Normal 반복](../validation/m4-brick-maps/tiled-normal.png), [AO 반복](../validation/m4-brick-maps/tiled-ao.png)을 육안으로 확인했다.

실제 GPU·브라우저·게임 엔진 검증과 재질 Packed 출력은 남아 있다. 저장/복원·PNG/ZIP의 구현과 검사는 [출력 기록](M4_PROJECT_OUTPUT.md), 3D의 구현과 검증 범위는 [3D 기록](M4_3D_PREVIEW.md)을 참조한다. M4 전체 제작 흐름 완료로 표기하지 않는다.
