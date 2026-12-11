# M4 벽돌 재질 생성 코어

기준: 2026-10-17. **공통 필드·Height 코어 구현 및 Node 검사 완료**. 이 문서는 형상 코어 단계의 계약과 검사 기록이다. 이후 [재질 맵 5종 연결](M4_BRICK_MAPS.md), [Worker·2D UI](M4_WORKSPACE.md), [프로젝트 저장·PNG/ZIP 출력](M4_PROJECT_OUTPUT.md)과 [3D 미리보기](M4_3D_PREVIEW.md)를 구현했다. M4 전체 완료는 아니며 실제 GPU·브라우저 검증은 후속 작업이다. 기존 소스 기반 Brick 패턴과 v3/v4 텍스처 생성기는 변경하지 않았다.

## 역할과 API

- `src/settings/brick.js`: 기본값·범위 검증과 독립 생성기 버전 `mf-brick-v1`.
- `src/core/materials/seed.js`: 정수 해시와 영역 이름에 따른 파생 Seed. 전역 난수·시간·샘플 순서에 의존하지 않는다.
- `src/core/materials/brick.js`: DOM·React 없는 순수 샘플러와 Float32/Uint32 필드 생성.

```js
import { createBrickSampler, generateBrickFields } from './src/core/materials/brick.js';

const sampler = createBrickSampler({ seed: 42, columns: 4, rows: 8 });
const point = sampler.sample(0.125, 0.0625);
const result = generateBrickFields(sampler.settings, 256);
// result: material, generatorVersion, settings, seeds, size, fields
// point: fields의 각 픽셀과 같은 이름의 숫자 값
```

샘플러는 유한한 UV를 받아 1×1 타일로 반복한다. 래스터는 기존 코어와 같은 `x/size, y/size` 위치를 샘플링한다. `size`는 1~2048 정수이며 실제 제품 출력 선택지는 기존 256·512·1024·2048이다. 설정은 복사·검증 후 동결하고 결과 필드 배열은 호출자에게 새로 반환한다.

이 API의 설정 객체는 기존 프로젝트 JSON 포맷이 아니다. 누락 값은 아래 기본값으로 채우고 알 수 없는 키·문자열 숫자·null·NaN·범위 밖 값·홀수 행은 오류로 거부한다. 자동 보정·구형 프리셋 변환·저장소 쓰기는 수행하지 않는다. 결과에 포함한 전체 설정을 JSON 직렬화 후 API에 다시 넣는 복원은 검사했다. 앱의 열기·저장 UI를 통한 재질 복원은 아직 없다.

## 설정

| 값 | 기본값 | 허용 범위·의미 |
|---|---|---|
| seed | 42 | 0~4294967295 정수. 이 코어는 uint32를 사용하며 기존 텍스처의 signed Seed를 자동 변환하지 않는다 |
| columns | 4 | 1~32 정수. 타일 가로 벽돌 수 |
| rows | 8 | 2~64 짝수 정수. 반 칸 엇갈림이 세로 반복에서도 닫히도록 제한 |
| mortarWidth | 0.08 | 0~0.3. 짧은 셀 변 길이에 대한 줄눈 전체 폭의 비율 |
| mortarDepth | 0.65 | 0~1. 줄눈 높이는 `1-depth`, 표면의 전체 높이 차이도 함께 조절. 0은 평면 |
| bevelWidth | 0.06 | 0~0.2. 짧은 셀 변 길이에 대한 가장자리 경사 폭의 비율 |
| heightVariation | 0.3 | 0~1. 높일수록 벽돌별 높이 차이 증가 |
| surfaceRelief | 0.35 | 0~1. 높일수록 표면 요철의 높이 기여 증가 |
| damage | 0.25 | 0~1. 높일수록 가장자리 손실과 표면 패임 증가. 0은 손상 없음 |

가로·세로 줄눈은 정사각형 UV 타일에서 같은 폭을 갖는다. 기본 4열·8행은 벽돌 폭:높이 약 2:1이다. Seed는 벽돌 수와 엇갈림 규칙을 바꾸지 않고 손상 형태·표면 결·개별 높이와 색상용 편차를 바꾼다. 현재 설정은 개발용 계약이며 제품 UI의 핵심 조절 6~8개는 UI 연결 단계에서 묶는다.

## 공통 필드

| 필드 | 형식 | 의미와 후속 사용 |
|---|---|---|
| brickId | Uint32Array | `1 + 행×columns + 열`의 안정적인 구획 ID. 줄눈에서도 해당 구획 ID가 있으므로 brickMask와 함께 해석 |
| brickMask | Float32Array | 손상과 가장자리 경사를 반영한 벽돌 피복률 0~1 |
| mortarMask | Float32Array | `1-brickMask`. 손상으로 드러난 가장자리 영역도 포함 |
| damageMask | Float32Array | 원래 가장자리에서 제거된 피복률 + 남은 벽돌 면의 패임 강도. 손상이 없는 줄눈은 0 |
| surfaceNoise | Float32Array | 공통 표면 결 0~1. 줄눈에도 값이 있으므로 사용 맵에서 영역 마스크와 조합 |
| brickVariation | Float32Array | 같은 ID에 일정한 색상용 편차 0~1. Height와 별도의 Seed에서 파생하며 아직 RGB 색상이 아님 |
| height | Float32Array | 공통 마스크·벽돌 높이 편차·패임·요철에서 만든 정규화 높이 0~1. 미터 단위가 아님 |

기본 Seed에서 `brick/height`, `brick/surface`, `brick/micro`, `brick/damage`, `brick/color`, `brick/roughness`를 독립적으로 파생한다. 형상 API는 Roughness 맵을 생성하지 않고 파생 Seed를 반환한다. 별도의 [맵 API](M4_BRICK_MAPS.md)가 이 Seed와 공통 필드로 Roughness를 생성하며 Height를 거칠기로 재명명하지 않는다.

맵마다 벽돌 영역을 다시 추첨하지 않고 위 필드를 공유한다. 이 형상 API의 범위는 Height와 공통 필드다. Base Color·Roughness와 같은 Height의 Normal·높이 기반 AO 연결 및 위치 일치 검사는 [맵 연결 기록](M4_BRICK_MAPS.md)에서 관리한다.

## 반복·해상도와 한계

정수 열·짝수 행의 반 칸 엇갈림, 감싼 벽돌 ID와 정수 주기의 값 노이즈로 타일을 만든다. 복사본 혼합은 사용하지 않는다. UV는 정수 이동에 따른 부동소수점 차이를 줄이기 위해 10⁻¹² 단위로 정규화한다.

반복은 타일 이동의 일치와 경계 양쪽 값·기울기를 별도로 검사한다. 첫·마지막 픽셀의 동일성으로 판단하지 않는다. `bevelWidth=0`은 날카로운 마스크이며 줄눈 폭도 0이면 벽돌별 높이·편차가 바로 바뀔 수 있다. 이런 설정의 연속성이나 모든 조합의 시각적 자연스러움을 보장하지 않는다. ID와 벽돌별 편차는 구획 사이에서 불연속인 분류 데이터다.

해상도는 모양·Seed·요철의 UV 크기를 바꾸지 않는다. 다만 점 샘플링이므로 작은 줄눈·손상은 저해상도에서 누락되거나 aliasing이 생길 수 있다. 같은 UV 값의 일치는 축소 이미지의 외관 일치와 다르다.

필드 7개는 픽셀당 28바이트, 2048px에서 **112MiB**다. 이는 결과 배열만의 크기다. 이 코어 API 자체는 동기 함수다. [재질 미리보기 Worker](M4_WORKSPACE.md)는 96/256px에서 호출하고 7개 중간 필드를 버린 뒤 맵만 제한 캐시에 보관한다. [고해상도 출력 Worker](M4_PROJECT_OUTPUT.md)는 맵을 한 번 생성한 뒤 필드를 캐시에 남기지 않는다. 출력 배열·인코딩 메모리는 별도로 계산한다.

## 실제 검증

```powershell
npm run build
npm test
npm run verify:brick
```

- 빌드 성공, 기존 34개 + 벽돌 7개 = **41개 검사 통과**. 기존 M0 대표 맵 25개의 해시 비교도 포함한다.
- 벽돌 검사: 잘못된 설정 거부, 0값, 입력 불변성, 파생 Seed, JSON 설정 복원, 샘플 순서 독립성, Seed 변화, 256px 기준 7필드 해시 고정, 대표/극단 설정의 값 범위·유한성, 줄눈 폭·엇갈림·구획 ID·경사, 손상 증가 시 높이 감소 확인.
- 반복 검사: 4열 수 × 3행 수 × 3Seed = **36개 설정**, 축별 33개 비격자 위치. 정수 UV 이동 오차 0, 기본 경사 설정의 경계 양쪽 값·기울기 검사 통과.
- 해상도: 기본 설정의 **256·512·1024·2048px 7필드**를 같은 UV에서 비교해 차이 0. 별도 자동 검사에서 96px 초안과 256·512px의 공통 UV도 비교한다.
- Node CPU 실행 환경·단일 측정 시간·필드 메모리·해시는 [보고서](../validation/m4-brick/report.json)에 기록한다. 브라우저 반응성이나 성능 보증이 아니다.
- [필드 모음](../validation/m4-brick/fields.png): 좌상 Height, 우상 brickMask, 좌하 damageMask, 우하 surfaceNoise. [Seed 비교](../validation/m4-brick/seed-comparison.png): 좌상 0, 우상 42, 좌하 73, 우하 4294967295. [2×2 Height](../validation/m4-brick/tiled-height.png)와 함께 육안으로 확인했다. PNG는 검사 자료이며 앱 출력 경로로 생성한 결과가 아니다.

실제 브라우저·오프라인 배포·게임 엔진·Normal 방향·색 공간·3D와 재질 맵 세트 출력은 이번 코어 검사 범위에 포함하지 않는다.
