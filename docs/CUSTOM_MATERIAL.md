# Custom 자유 조합 재질

기준: 2026-10-17. 상단 **재질 제작**은 Brick·Stone·Concrete·Tile·Custom을 제공한다. Custom은 기존 Procedural 생성기의 새 표시 이름이며 `material: custom`, `mf-custom-maps-v1` / `nf-v4-stable` 계약과 결과를 유지한다. 전용 생성기 3종의 구현은 [Stone·Concrete·Tile](DEDICATED_MATERIALS.md)에 기록한다.

## 프리셋 없는 시작

**Generator → Custom**에서 기본 소스부터 Source → Blend → Levels·Filters → Color·Roughness 순으로 조합한다. Stone·Concrete·Tile 예제 버튼을 UI에서 제거했다. 해당 유형은 각각 전용 Generator에서 제작한다. 이전 예제 JSON은 전체 custom 레시피이므로 Custom에서 그대로 열고 수정할 수 있다. 기존 레시피 데이터·검사 도구는 과거 결과의 재현 자료로 보존하며 새 전용 생성기를 대신하지 않는다. 텍스처·마스크 도구의 기존 프리셋은 유지한다.

## 통합 생성기 선택

상단은 **재질 제작 / 텍스처·마스크 도구**, 재질 설정의 **Generator (생성 방식)**는 Brick·Stone·Concrete·Tile·Custom 순서다. 기본은 Brick이다. Brick은 기존 전용 코어·모든 조절값을 그대로 사용한다. Stone·Concrete·Tile은 별도 규칙·파일 material·버전을 갖는다. Custom의 Pattern → Brick은 단순 반복 높이 패턴이다.

`custom-material-workspace.jsx`가 다섯 작업 인스턴스를 고정 위치에 유지한다. 선택 전환은 데이터 변경이나 Undo 단계가 아니며 각 Seed·형상·맵·출력·Undo/Redo·2D/3D·회전/조명/반복·확대를 보존한다. 비선택 미리보기 Worker·전역 키·WebGL을 중지하고 진행 중 출력과 파일 세션은 시작한 생성기에 유지한다. 프로젝트·ZIP은 현재 유형만 저장하므로 새로고침 전 각 작업을 저장해야 한다. 전체 초기화도 현재 유형만 바꾼다.

기존 brick/custom v1 파일과 텍스처 파일·`nf_presets`는 유지한다. 예전 Procedural·예제 JSON은 Custom에서 열고 전용 Stone·Concrete·Tile로 자동 변환하지 않는다. 전용 생성기의 uint32 Seed와 Custom의 int32 Seed를 강제 변환하지 않는다.

## 기본 흐름

1. 상단 **재질 제작 → Generator → Custom**로 전환한다. Material Seed와 Source Type·Scale을 정한다. 기존 21개 소스(노이즈 4·패턴 13·그라디언트 4)를 사용한다.
2. **고급 재질 설정**을 펼쳐 **Blend Layer 2**를 켜 두 번째 소스·Scale·Seed와 8개 Blend Mode·Opacity를 조합한다. fBm·Worley·Warp·패턴 세부 값은 고급의 Source Details에서 해당 소스에 맞춰 표시한다. 레이어 2의 소스·Scale·Seed 이외의 세부 값은 두 레이어가 공유한다.
3. 같은 고급 영역의 Levels·Filters에서 Height를 보정한다. 필터를 켜야 Blur·Sharpen·Threshold·Posterize가 적용된다. Posterize 0·1은 비활성이다. Invert Height는 합성·Levels·필터 뒤 최종 높이를 뒤집는다.
4. 핵심 설정의 Low/High Color·기본 Roughness와 고급의 Micro Variation·Micro Scale·Height Influence를 조절한다. 2D에서 Normal/AO를 선택하면 각 강도·방향·반경을 조절할 수 있다.
5. 3D에서도 Normal·AO 강도를 조절할 수 있으며 저장·Undo/Redo·출력에 반영한다. 맵 5종·2×2 반복과 **3D 재질**의 평면/구·쿼터니언 트랙볼 회전·조명·반복으로 확인한다. 3D는 기존 [공통 렌더러](M4_3D_PREVIEW.md)를 사용한다.
6. 프로젝트 JSON을 저장하고, 원하는 출력 이름·256/512/1024/2048px·ZIP 맵을 지정해 출력한다. PNG는 마지막으로 선택한 2D 맵 하나이고 ZIP은 선택 PNG·project.json·manifest.json이다. 조명·보기·반복은 굽지 않는다.

모드별 설정·Undo/Redo·보기 상태를 전환 중 보존한다. 비활성 모드의 미리보기 Worker·단축키·WebGL은 중지하고 다시 활성화하면 복구한다. JSON 저장·열기는 해당 Generator에서 수행하며 다른 유형의 파일을 자동 변환하지 않는다. 새로고침 전 JSON을 보관해야 한다.

## 맵 의미

```text
Source A + Source B → Blend → Levels → Filters → 선택적 Height 반전
  ├ Height → Normal / 높이 기반 AO
  ├ Height를 색상 마스크로 사용 + Low/High Color → Base Color
  └ 기본 Roughness + 별도 Seed 미세 패턴 + 명시적 Height Influence → Roughness
```

- Height는 0~1 범위의 공통 Float32 높이다. 두 소스·필터 결과를 한 번 계산하고 Normal/AO는 양자화 전 높이에서 파생한다. 길이 단위나 실제 메시 변위가 아니다.
- Base Color는 Low/High 두 sRGB 색을 선형 RGB로 혼합한 뒤 sRGB 바이트로 저장한다. Height는 색 배치용으로 저자가 선택한 마스크이며 조명·AO를 색에 굽지 않는다. 두 색을 같게 하면 단색이다. 임의의 색상 램프·외부 이미지 입력은 이번 범위에 없다.
- Roughness는 `clamp(기본값 + Micro Variation × (2 × micro − 1) + Height Influence × (Height − 0.5), 0, 1)`이다. micro는 Material Seed에서 별도 영역으로 파생한 Perlin fBm이다. Height Influence 0은 높이와 독립, 양수는 높은 곳을 거칠게, 음수는 매끄럽게 만든다. 실제 반사 특성을 자동 추론하지 않는다.
- Normal은 접선 공간 RGBA8, +R 이미지 오른쪽, +G는 `up`(기본)/`down`, +B는 표면 바깥이다. AO는 높이 주변 차폐 추정치다. 두 맵의 픽셀 간격은 `size/256`으로 계산해 기존 256px 기준 강도를 유지한다.
- Base Color는 sRGB, 나머지는 선형 데이터다. 모두 불투명 RGBA8이고 Metallic은 0이다. PNG에는 ICC/sRGB 프로필을 삽입하지 않으므로 엔진의 가져오기 설정을 맞춘다.

Material Seed는 int32(-2147483648~2147483647)이며 기본 소스와 Roughness 미세 패턴에 사용한다. Seed를 쓰지 않는 규칙 패턴에서도 미세 패턴의 Seed에는 적용된다. Layer 2 Seed는 소스 2에 적용한다. 두 Seed 범위는 기존 텍스처 생성기와 같고 벽돌의 uint32와 구분한다.

## 설정과 파일 계약

커스텀 생성기 버전은 `mf-custom-maps-v1`, 형태 생성기는 새 작업에서 `nf-v5`, 기존 작업에서 `nf-v4-stable`이다. **고급 재질 설정 → 형태 생성기 버전**에서 변경할 수 있다. 새 파일은 재질 envelope v2의 `material: "custom"`으로 구분하며 기존 v1을 복원할 수 있다. 패킹 설정과 호환 정책은 [재질 패킹](MATERIAL_PACKING.md)을 참조한다.

```json
{
  "format": "material-forge-material",
  "formatVersion": 2,
  "kind": "project",
  "material": "custom",
  "generatorVersion": "mf-custom-maps-v1",
  "geometryVersion": "nf-v5",
  "settings": { "geometry": {}, "mapSettings": {}, "output": {} }
}
```

geometry의 허용 필드·범위는 `src/settings/custom-material.js`의 `CUSTOM_HEIGHT_KEYS`와 기존 `SETTINGS_RULES`를 따른다. 기존 설정 전체를 저장하지 않고 높이에 적용되는 소스·합성·Levels·필터·반전 값만 보관한다. `geometry.generatorMode`는 `v5` 또는 `stable`이다. 누락 시 `geometryVersion`에서 복원하며, 두 값이 충돌하면 파일을 거부한다. v4를 다시 저장할 때는 기존 판독기와의 호환을 위해 JSON과 ZIP의 geometry에서 `generatorMode`를 생략하고 `geometryVersion`을 유지한다. 호환 v3는 지원하지 않는다. 그룹/필드 누락은 커스텀 기본값을 채우며 명시적 null/undefined·배열·알 수 없는 필드·잘못된 값은 거부한다.

| mapSettings | 기본값 | 허용 값 |
|---|---|---|
| lowColor / highColor | #303840 / #b6b3a3 | #RRGGBB, 저장 시 소문자 |
| roughness / roughnessVariation | 0.65 / 0.15 | 0~1 |
| roughnessScale | 8 | 0.5~50 |
| roughnessHeightInfluence | 0 | -1~1 |
| normalStrength / normalY | 4 / up | 0~20 / up·down |
| aoRadius / aoIntensity | 4 / 1.5 | 1~12 정수 / 0~30 |

output은 이름(256자 이하), 해상도(256/512/1024/2048 숫자), 중복 없는 0~6개 맵 선택과 version 1 패킹 채널 구성이다. 기본값은 빈 이름·1024·5맵 전체·ORM 패킹이며 Packed는 별도 선택한다. ZIP 선택이 비어 있으면 저장·단일 PNG는 가능하고 ZIP은 비활성화한다. 전체 기본값은 `CUSTOM_PROJECT_DEFAULTS`에서 관리한다.

열기는 UTF-8 1MiB 이하·포맷/문서/재질/생성기 버전·모든 그룹을 검증한 뒤 전체 복원하며 Undo 대상이다. 읽기 중 편집이나 늦은 완료는 현재 작업을 덮어쓰지 않는다. 기존 벽돌·텍스처 JSON과 `nf_presets`는 그대로 유지하며 벽돌은 Generator → Brick, 텍스처는 텍스처·마스크 도구에서 연다. 기존 문서 v1은 기본 패킹을 추가한 v2로 정규화하고 생성기 버전은 유지한다. 미래 문서/패킹/생성기 버전은 거부한다.

출력은 시작 시점의 검증된 불변 설정을 사용한다. 편집·모드 전환 중에도 별도 출력 Worker를 유지하며 취소·실패 후 재시도는 같은 시작 설정을 사용한다. 다운로드 요청과 디스크 저장 완료는 구분한다. 기본 파일명은 `material-forge-custom_<map>_<size>x<size>_s<seed>.png`이며 ZIP에 복원용 프로젝트와 맵별 색 공간·축·RGBA 메타데이터를 포함한다.

## 구조·성능·제한

- 순수 코어: `src/core/materials/custom.js`. `generateBaseHeights`와 v4·v5의 공통 파생 맵 계산을 사용한다.
- 설정·파일: `src/settings/custom-material.js`, `custom-project.js`, `src/output/custom-project-file.js`.
- Worker: `custom-material-preview`·`custom-material-png`·`custom-material-zip`. 미리보기는 96px 초안/256px, 버전·전체 생성 설정·크기를 키로 맵만 캐시하고 전송 시 복사한다. 출력은 고해상도 맵을 캐시하지 않는다.
- UI: `custom-controls.jsx`와 공통 `brick-workspace.jsx`를 사용한다. 이력·미리보기·파일 세션은 인스턴스별로 분리하고, 파일 세션과 출력 runner는 검증/파일 adapter를 주입해 재사용한다. 3D 셰이더·회전·수명 관리는 다섯 재질이 공유한다.
- 최대 2048px에서 맵 5종 80MiB와 Height·미세 패턴·AO 등 중간 배열이 필요하며 필터·PNG·ZIP·드라이버·런타임 비용이 추가된다. 복잡한 Domain Warp·옥타브·큰 AO 반경은 느릴 수 있다. 진행 상태·취소·재시도와 5분 제한을 제공한다.
- Seamless 기본값은 true다. [v5 변경 사항](TEXTURE_STABILIZATION.md)을 참조한다. 끄면 파생 맵은 가장자리를 clamp하고 반복 경계가 이어지지 않을 수 있다는 안내를 표시한다. 패턴·그라디언트의 경계 혼합이 원래 형태를 바꿀 수 있다. 모든 설정에서 경계의 시각적 자연스러움을 보장하지 않는다.
- 자유 조합은 두 소스와 공유 세부 값 범위다. 노드·임의 다중 레이어·사진 입력은 제공하지 않는다. Packed PNG/ZIP은 공통 [재질 패킹](MATERIAL_PACKING.md)에서 제공한다. 돌/콘크리트처럼 보이는 결과를 만들 수 있어도 해당 재질의 물성을 보장하지 않는다.

## 실제 검증

```powershell
npm run build
npm test
npm run verify:custom
python tools/custom-material-verify.py
```

커스텀 최초 연결 당시 빌드와 자동 검사 **88개 통과**(기존 77개 + 커스텀 11개). [로그](../validation/custom-material/unit-tests.tap)·[빌드 기록](../validation/custom-material/build.json)·[샘플 보고서](../validation/custom-material/report.json)·[Python 보고서](../validation/custom-material/python-report.json)를 보존한다.

- 설정/버전/자료형/범위/크기·교차 모드 파일 거부, 전체 복원·5맵 재현·Undo/no-op, 읽기 경합·편집 보존·출력 스냅샷 재시도·JSON 다운로드 대역 검사.
- 21개 소스×Seamless on/off와 8개 합성 모드·필터·반전이 기존 안정화 v4 Height와 일치한다. 새 기본 96px 5맵 SHA-256을 고정했다. 색상 선형 혼합·Roughness 독립/높이 영향/파생 Seed·Normal/AO의 공통 Float32·경계 규약과 필터 포함 256/512px 공통 UV를 검사했다.
- 실제 Node Worker의 5맵·전송 뒤 캐시·PNG/ZIP·고해상도 취소·복구, 선택 ZIP/빈 선택 처리, 원본 PNG·ZIP 바이트 일치·설정·manifest를 검사했다.
- 256/512/1024/2048px 전체 5맵 ZIP에서 크기·RGBA·Alpha·공통 UV 샘플을 확인했다. 이 고해상도 조합은 checker·Normal/AO/미세 편차 0의 기준으로, 모든 설정의 최대 해상도 정밀도·성능 보증은 아니다. 비평탄 Normal/AO는 256/512px 검사와 기존 공통 알고리즘 검사를 함께 사용한다.
- 정적 React 렌더에서 세 모드 중 두 모드 숨김·고유 ID·입력 레이블·커스텀 전용 소스·합성·필터·2D/3D·저장/출력을 확인했다. 기존 벽돌·텍스처 해시와 저장/출력·3D 회귀도 통과했다.
- 샘플에서 JSON 복원·5개 단일 PNG와 ZIP의 픽셀/바이트를 대조하고 Python 표준 라이브러리로 ZIP/PNG CRC·크기·RGBA·Alpha·해시를 독립 확인했다. [맵 모음](../validation/custom-material/maps.png)은 좌상 Base Color·우상 Normal·좌하 Roughness·우하 AO이며 육안 확인했다. [Height](../validation/custom-material/height.png)·[프로젝트](../validation/custom-material/project.json)·[ZIP](../validation/custom-material/sample.zip)도 보존했다.

실제 브라우저/GPU·모드 전환 조작·긴 라벨·좁은 화면·키보드/터치·파일 선택/다운로드·오프라인 실행은 기존 file URL 보안 차단으로 미검증이다. 우회하지 않았다. HTML 컨벤션 사이트도 재접근 실패로 최신 내용·채택 상태를 확인하지 못했다. 기존 M1/M2 기록을 임시 참고해 기본 컨트롤·연결된 label·fieldset/legend·aria-pressed·오류/진행 안내·포커스 구조를 유지했다. 전체 컨벤션 준수나 실제 접근성 검증 완료로 표기하지 않는다.


## 예제 추가 후 검증

이 절은 예제 버튼을 제공하던 당시 UI 기록이다. 현재는 버튼을 제거했으며 이전 JSON 복원과 레시피 재현 자료만 유지한다. 최신 전체 검사는 [전용 생성기 기록](DEDICATED_MATERIALS.md)을 기준으로 한다.

`npm run build`, `npm test`, `npm run verify:custom-presets`를 실행했다. 전체 자동 검사 **91개 통과**(예제 검사 3개 추가)와 [현재 로그](../validation/custom-presets/unit-tests.tap)·[빌드 기록](../validation/custom-presets/build.json)을 보존한다.

예제 3종의 완전한 설정·동결·서로 다른 결과, 이전 설정 잔류 방지·출력 보존·Undo/Redo/no-op·미지원 id 거부, JSON 복원 후 같은 맵·레지스트리 없는 ZIP 출력을 검사했다. 기존 커스텀 정적 UI 검사에서 세 버튼·설명·벽돌 구분 안내를 확인했다. 생성기·프로젝트 포맷 버전과 기존 기준 해시는 바꾸지 않았다.

[예제 보고서](../validation/custom-presets/report.json)에 각 레시피·설명·256px 5맵 해시·ZIP 비교를 기록했다. 돌·콘크리트·타일의 Base Color/Normal/Roughness/AO 모음과 Height를 육안 확인했다. 맵 모음은 좌상 Base Color·우상 Normal·좌하 Roughness·우하 AO다. [돌](../validation/custom-presets/stone/maps.png), [콘크리트](../validation/custom-presets/concrete/maps.png), [타일](../validation/custom-presets/tile/maps.png)을 참조한다. 각 폴더에 project.json과 sample.zip도 보존한다.

실제 브라우저 버튼 조작·좁은 패널·키보드·3D 외관·다운로드는 기존 file URL 보안 차단으로 미검증이다. HTML 컨벤션도 재접근 실패로 최신 내용·채택 상태를 확인하지 못했으며 기존 M1/M2의 기본 버튼·이름 있는 영역·설명·포커스 구조를 임시 참고했다.


## 전용 벽돌 통합 후 검증

`npm run build`와 `npm test`를 실행해 **93개 통과**(통합 검사 2개 추가). [현재 실행 로그](../validation/material-integration/unit-tests.tap)와 [빌드 기록](../validation/material-integration/report.json)을 보존한다.

정적 React 렌더에서 상단 두 모드·두 Generator 선택 옵션·비선택 작업 숨김·고유 ID·전용 벽돌의 높이/손상/줄눈/영역별 조절·Procedural의 소스/예제·저장/출력/3D를 확인했다. 생성기별 이력 독립·기존 v1 파일·서로 다른 Seed 범위·완전한 벽돌 설정 복원·Worker runner와 원래 코어 5맵의 바이트 일치를 확인했다. 기존 기준 해시·실제 Node Worker·파일/출력·3D 검사도 통과했다. 코어 알고리즘과 파일/생성기 버전은 변경하지 않았다.

실제 브라우저에서 선택 전환 후 입력/이력/보기 복구·좁은 창·키보드/터치·GPU·다운로드는 기존 file URL 보안 차단으로 미검증이다. 컨벤션 사이트도 재접근 실패로 최신 내용·채택 상태를 확인하지 못했고 기존 M1/M2의 기본 select/label·영역·hidden·포커스를 임시 참고했다. 정적 렌더·Node 검사를 실제 브라우저 완료로 해석하지 않는다.
