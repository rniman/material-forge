# 설정 포맷 v1

기준: 2026-09-20. M1에서 순수 설정 모듈과 검사를 구현했다. M2에서 파일 열기·저장 UI를 연결했다. 기존 localStorage의 자동 변환은 수행하지 않는다. 실제 브라우저 파일 동작은 검증 대기다.

이 문서는 **텍스처·마스크 도구**의 기존 포맷이다. 2026-10-17 추가한 [벽돌 재질 프로젝트 v1](M4_PROJECT_OUTPUT.md)은 `format: material-forge-material`로 구분하며 이 포맷이나 `nf_presets`를 자동 변환하지 않는다.

재질 제작의 Custom은 [기존 custom v1](CUSTOM_MATERIAL.md), Stone·Concrete·Tile은 [전용 재질 v1](DEDICATED_MATERIALS.md)의 material·형태/맵 버전을 사용한다. 예전 Procedural·예제 JSON은 Custom에서 복원하며 전용 유형으로 자동 변환하지 않는다.

## 버전과 문서 종류

2026-10-18 재질 문서는 [채널 패킹](MATERIAL_PACKING.md)의 output.packing을 포함하는 v2로 저장한다. 기존 재질 v1은 기본 ORM 패킹을 추가해 v2로 메모리에서 복원하고 생성기·형태 버전/결과는 유지한다. 이 문서의 텍스처 포맷 v1과 nf_presets는 변경하지 않는다.

```json
{
  "format": "material-forge",
  "formatVersion": 1,
  "generatorVersion": "nf-v5",
  "kind": "project",
  "settings": {
    "generatorMode": "v5",
    "noiseType": "perlin",
    "seed": 42,
    "scale": 6
  }
}
```

위 예제는 생략한 설정에 기본값을 적용하는 최소 문서다. `createDocument`가 만드는 project 문서는 [기본값](../src/settings/defaults.js)에 정의한 전체 필드를 포함한다. `formatVersion`은 문서 구조, `generatorVersion`은 픽셀 생성 규칙의 버전이다. 새 작업은 `nf-v5`와 `v5`를 사용한다. 기존 `nf-v4-stable`과 `stable`, `nf-v3-m0`과 `legacy` 조합도 지원한다. 모드가 생략된 입력은 문서의 생성기 버전으로 채우며, 둘이 충돌하면 거부한다. v3 파일의 기존 기본값은 유지하고 모드만 legacy로 지정한다. UI의 v3/v4/v5는 문서 구조 버전과 별개다.

| kind | 누락한 설정 | 적용 범위 |
|---|---|---|
| `project` | v1 기본값으로 채움 | 현재 작업을 전체 교체. 이전 작업의 값이 섞이지 않음 |
| `preset` | 그대로 생략 | 명시한 설정과 문서 생성기 모드를 현재 작업에 덮어씀 |

프로젝트에는 소스·Seed·fBm·패턴·2개 레이어·Levels·필터·출력 유형·Color Ramp·RGBA·반전·채널 패킹·출력 해상도·이름을 저장한다. 패널 너비·접힘·표시 크기·타일 보기·생성 시간·진행 상태·사용자 프리셋 목록은 저장하지 않는다. 벽돌 재질은 별도 형식과 형상/맵 생성기 버전을 사용하므로 이 문서의 구조·생성기 버전은 유지한다.

## 자료형과 범위

구현 기준은 [SETTINGS_RULES](../src/settings/schema.js)이며 기본값은 [DEFAULTS](../src/settings/defaults.js)다. 숫자 문자열을 숫자로 바꾸거나 범위를 자동 보정하지 않는다. 슬라이더의 step은 UI 조작 간격이며, 정수로 명시한 항목 외에는 해당 간격의 배수만 허용하는 제약을 두지 않는다.

| 설정 | 허용 값 |
|---|---|
| `generatorMode` | v5·stable·legacy. JSON의 generatorVersion과 일치해야 함 |
| `noiseType`, `blend2Type` | 현재 Noise/Pattern/Gradient 목록의 21개 식별자 |
| `scale`, `blend2Scale` | 0.5~50 |
| `seed`, `blend2Seed` | 부호 있는 32비트 정수: −2147483648~2147483647 |
| `octaves` / `lacunarity` / `persistence` | 정수 1~10 / 1~4 / 0.1~1 |
| `worleyOutput` / `distanceMetric` | f1·f2·f2-f1 / euclidean·manhattan·chebyshev |
| `warpStrength` / `warpIterations` | 0.1~8 / 정수 1~5 |
| `outputType` | height·normal·ao·curvature·edge |
| `normalStrength` / `aoRadius` | 0~20 / 정수 1~12 |
| `aoIntensity` / `curvatureStrength` | 0~30 / 0~40 |
| `brightness` / `contrast` / `gamma` | −0.5~0.5 / 0.1~3 / 0.2~3 |
| `blendMode` / `blendOpacity` | multiply·add·screen·overlay·subtract·difference·softLight·lerp / 0~1 |
| `colorRampPreset` | terrain·lava·ocean·grayscale·heatmap·moss |
| `patternMortar` / `patternRowOffset` | 0.01~0.2 / 0~1 |
| `patternAngle` / `patternLineWidth` | 0~360 / 0.02~0.8（소스별 UI 범위의 합집합） |
| `patternSoftness` / `patternEdgeWidth` / `patternDotSize` | 0~0.5 / 0.1~0.8 / 0.05~0.5 |
| `filterBlurAmt` / `filterSharpenAmt` | 정수 0~8 / 0~5 |
| `filterThreshold` / `filterPosterizeSteps` | 0~1 / 정수 0~16 |
| `packR`, `packG`, `packB`, `packA` | height·ao·curvature·edge·normalR·normalG·normalB·const0·const1 |
| `resolution` | 문자열 `256`·`512`·`1024`·`2048` |
| `channelMode` | grayscale·rgba |
| `textureName` | 문자열, 최대 256 UTF-16 코드 단위 |
| 토글·반전 필드 | JSON boolean만 허용 |

Color Ramp는 `useColorRamp=true`와 `outputType=height`의 조합으로 표현하고 렌더 시 `colorRamp`로 파생한다. 표시 상태와 생성 파라미터 변환은 [render-params.js](../src/settings/render-params.js)에서 관리한다. 안정화 v4에서는 Packed 상수·반전·0강도와 Normal 성분 양자화를 수정했다. 호환 v3는 기존 결함까지 보존한다. [변경과 검사](TEXTURE_STABILIZATION.md)를 참조한다.

## 실패와 이전 데이터

- UTF-8 인코딩 기준 1MiB를 넘는 JSON, 파싱 실패, 배열·null 문서는 거부한다.
- 문서 식별자·종류·포맷 버전·생성기 버전·settings 객체를 확인한다. 알 수 없는 문서 필드와 설정 필드도 거부한다.
- NaN·Infinity·범위 초과·자료형 불일치를 거부하고 `SettingsError`에 원인을 담는다. 적용 함수는 현재 객체를 변경하지 않고, 전체 검증 후 새 상태를 반환한다. M2 UI는 이 오류를 표시하고 실패한 파일로 현재 작업을 덮어쓰지 않는다.
- v1 이전에 공식 프로젝트 JSON은 없었다. 지원하지 않는 포맷·생성기 버전은 조용히 해석하지 않고 명시적인 변환을 요구한다. 미래 버전은 마이그레이션 함수와 검증 자료를 추가한 뒤 지원한다.
- 기존 `nf_presets`의 `{ 이름: 부분 또는 전체 설정 }` 구조와 저장 키를 유지한다. M2는 저장 형식을 유지하고 적용 전 검증과 실패 안내를 추가했다. 저장소 전체 파싱 실패 시 쓰기를 막고 유효하지 않은 개별 항목은 자동 삭제하지 않는다. 파일 이동으로 브라우저 저장소 접근 범위가 바뀔 수 있으므로 실행 경로도 유지한다.
- `convertLegacyPreset`은 사용자가 선택한 구형 프리셋 하나를 명시적으로 변환하기 위한 순수 함수다. 유효한 필드와 부분 적용 의미를 유지하며 localStorage를 읽거나 쓰지 않는다. 구형 입력이 새 계약 범위를 벗어나면 변환을 거부하고 원본을 유지한다. 자동 이름 변경·자동 삭제·자동 마이그레이션은 하지 않는다.

M2 상단의 프리셋 JSON 저장은 이름·해상도를 제외한 현재 설정을 저장한다. Saved 항목의 JSON 버튼은 해당 항목을 v1 preset 문서로 검증·저장한다. 생성기 모드가 없는 구형 항목에는 legacy를 명시하고, 새 항목의 모드는 유지한다. 저장소 원본은 변경하지 않는다. 파일 열기와 Undo/Redo는 사용자 프리셋 저장소를 되돌리지 않는다. Node 테스트의 객체 복원 통과를 브라우저 저장 후 복원 완료로 해석하지 않는다.

## 커스텀 재질 프로젝트

커스텀 파일은 `material-forge-material` v2의 `material: "custom"`, `generatorVersion: "mf-custom-maps-v1"`로 구분한다. `geometryVersion`은 새 작업에서 `nf-v5`, 기존 작업에서 `nf-v4-stable`이다. 재질 v1도 읽는다. geometry·mapSettings·output 세 그룹을 전체 복원하며 기존 벽돌/텍스처 파일과 자동 변환하지 않는다. 기본값·범위·오류 처리와 버전 정책은 [커스텀 파일 계약](CUSTOM_MATERIAL.md#설정과-파일-계약)을 참조한다. 기존 텍스처 포맷·nf_presets 키는 유지한다.

재질 제작에서는 Generator → Brick이 기존 material: brick 파일, Generator → Custom이 material: custom 파일을 사용한다. Stone·Concrete·Tile은 각 전용 material과 두 생성기 버전을 사용한다. 각 파일은 현재 생성기의 작업만 저장하며 유형을 자동 변환하거나 함께 저장하지 않는다. 기존 포맷/버전·Seed 범위는 유지한다. [통합 정책](CUSTOM_MATERIAL.md#통합-생성기-선택)을 참조한다.
