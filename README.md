# Material Forge

**Procedural Texture & Material Tool**

브라우저에서 게임·셰이더용 표면과 마스크를 만드는 도구입니다. [material_forge.html](material_forge.html)을 열면 벽돌 재질로 시작합니다. 실행에는 Node.js나 npm이 필요 없습니다.

[사용 가이드](docs/USER_GUIDE.md) · [개발과 빌드](#개발과-빌드) · [구조와 방향](#구조와-방향) · [검증 명령](#검증-명령) · [문서](#문서)

기존 Noise Forge 사용자는 같은 내용의 [noise_forge.html](noise_forge.html)도 사용할 수 있습니다. 파일 경로가 바뀌면 브라우저에 저장한 프리셋이 보이지 않을 수 있습니다. 기존 파일의 **텍스처·마스크 도구 → 프리셋**에서 먼저 JSON으로 백업하세요.

## 실행과 기본 사용

1. **재질 제작 → 재질 조절**에서 벽돌·돌·콘크리트·타일·자유 조합 중 하나를 선택합니다. 창 너비가 720px 이하면 상단 **설정**을 먼저 누릅니다.
2. Seed와 핵심 값을 조절합니다. 전용 재질에는 각각 [프리셋 2종](docs/USER_GUIDE.md#전용-재질-프리셋)이 있습니다. **자유 조합**에서는 21개 소스와 두 레이어를 직접 조합할 수 있습니다.
3. 2D 맵 썸네일을 선택하거나 3D 평면·구에서 조명과 반복을 확인합니다. **A/B 비교**를 눌러 기준을 보관한 뒤 설정을 바꾸면 두 결과를 비교할 수 있습니다.
4. **저장**으로 현재 프로젝트 JSON을 받습니다. **현재 맵 PNG**는 맵 하나를 저장하고, **내보내기**는 파일 이름·해상도·ZIP 구성을 정하는 설정으로 이동합니다. 비교 중 저장과 출력은 현재 B를 사용합니다.

## 두 작업의 역할

| 선택 | 만들고 확인하는 것 | 대표 작업 |
|---|---|---|
| 재질 제작 | Base Color·Height·Normal·Roughness·AO 5종, 2D/3D | 전용 Brick·Stone·Concrete·Tile 또는 Custom 자유 조합 |
| 텍스처·마스크 도구 | 개별 맵·Color Ramp·Curvature·Edge·RGBA 패킹, 2D 채널 검사 | 흑백 마스크, 용암 색상, 셰이더용 채널 데이터 |


두 작업 간 설정·맵 전송은 지원하지 않습니다. 프로젝트는 저장한 도구와 재질을 선택한 뒤 엽니다. 전환 중에는 각 작업의 설정과 실행 취소 이력을 유지합니다. 새로고침 전에는 필요한 작업을 각각 저장하세요.

## 제품 범위

재질은 불투명 비금속 표면입니다. Metallic은 패킹에서 상수 0을 사용합니다. 3D 요철은 Normal로 표현하며 Height로 메시를 변형하지 않습니다. 노드 편집, 페인팅, 모델·UV 편집과 침식 시뮬레이션은 [제품 범위](docs/PRODUCT_SCOPE.md)에서 제외합니다.

## 현재 기능

| 분류 | 구현된 기능 |
|---|---|
| 벽돌 재질 | Seed·형태·색상·거칠기, Worker 맵 5종, 2D·2×2 반복·평면/구 3D·조명/반복 조절, 독립 Undo/Redo, 재질 JSON 저장/복원·256~2048px PNG·선택 ZIP |
| 돌·콘크리트·타일 | 전용 형태/영역 마스크·영역별 색상/거칠기, 맵 5종·2D/3D·독립 이력·JSON·256~2048px PNG/ZIP |
| 커스텀 재질 | 기존 21개 소스·2레이어/8합성·Levels/필터, 색상·독립 Roughness·맵 5종·2D/3D·JSON·256~2048px PNG/ZIP |
| 재질 채널 패킹 | 5유형 공통 ORM·HDRP·사용자 지정 RGBA, 소스/반전·RGB/R/G/B/A 검사·Packed PNG/ZIP·설정 저장/복원 |
| 노이즈 | Perlin, Value, Worley/Cellular, Domain Warp, fBm |
| 패턴 | Brick, Checker, Hexagon, Grid, Stripes, Weave, Dots, Scales, Crosshatch, Scratches, Herringbone, Spiral, Truchet |
| 그라디언트 | Linear, Radial, Diamond, Concentric Rings |
| 출력 | Height, Normal, AO, Curvature, Edge, Color Ramp |
| 합성·보정 | 2개 레이어, 8가지 블렌드 모드, Levels, Blur, Sharpen, Threshold, Posterize |
| 패킹 | RGBA별 맵·Normal 성분·상수 할당 및 반전 |
| 반복 확인 | Seamless 옵션, 2×2 타일 미리보기 |
| 프리셋 | 내장 프리셋, 기존 `nf_presets` 사용자 프리셋, 버전 있는 프리셋 JSON |
| 작업 저장 | 프로젝트 JSON 전체 복원, 프리셋 부분 적용, 설정 Undo/Redo 최대 100단계 |
| 입력 | 슬라이더와 숫자 직접 입력, 범위 오류 안내, 개별 기본값 복원 |
| 내보내기 | 256·512·1024·2048px 단일·Packed PNG, 선택 맵+설정 ZIP |
| 성능·안내 | Worker 생성·취소·재시도·캐시, 예제 5개·도움말, RGBA 채널 검사 |

텍스처·마스크와 Custom의 새 작업은 v5로 시작합니다. Truchet의 Seed별 방향, 선형 그라디언트의 각도 처리, Worley의 이웃 셀 탐색을 수정했습니다. 기존 JSON은 저장한 생성기 버전으로, 모드가 없는 Saved 프리셋은 호환 v3로 복원합니다. 구현·로컬 검사와 남은 실사용 절차는 [텍스처 안정화](docs/TEXTURE_STABILIZATION.md)를 참조하세요.

## 알아둘 점

- 슬라이더 연속 조작 중에는 96px 초안, 종료 후 256px 미리보기를 계산합니다. ± 버튼은 표시 크기만 바꿉니다.
- 계산·PNG 인코딩·ZIP은 Worker에서 처리합니다. 취소·재시도를 제공하며 Worker 실행이 차단되면 오류를 표시합니다. 실제 브라우저 응답성은 검증 대기입니다.
- 텍스처·마스크의 내장 프리셋 9종은 소스·필터·출력 맵을 함께 적용합니다. 현재 Seed·생성기 모드·파일 이름·해상도는 유지하며 한 번의 Undo로 이전 설정을 복원할 수 있습니다. [프리셋별 용도](docs/USER_GUIDE.md#텍스처마스크-내장-프리셋)
- 사용자 프리셋은 브라우저 저장소에 의존합니다. 브라우저 변경·파일 이동·저장소 삭제 이후 유지된다고 보장할 수 없습니다.
- 선택 맵 ZIP은 PNG와 project.json·manifest.json을 묶습니다. 출력 시작 시점의 설정을 사용하며 이후 편집은 진행 중 출력에 반영되지 않습니다.
- 텍스처의 **현재 맵 PNG**는 선택 중인 맵을 저장합니다. **Packed PNG 저장**은 채널별 소스와 반전을 적용한 RGBA를 저장합니다.
- v4·v5의 Seamless Worley는 옥타브별 정수 셀 수를 사용합니다. v5 선형 그라디언트는 반복 시 밝기가 오르내립니다. 다른 패턴·그라디언트는 경계 혼합으로 겹침·중간 회색이 생길 수 있으므로 반복 미리보기로 확인하세요. 호환 v3는 기존 제한을 유지합니다.
- Height의 RGBA 모드는 Seed별 결과를 채널에 넣는 기능이며 Channel Pack과 다릅니다.

## 개발과 빌드

Node.js 22 이상에서 프로젝트 루트를 기준으로 실행합니다. 최초 의존성 설치에는 네트워크가 필요합니다.

```powershell
npm ci
npm run build
npm test
```

개발 원본은 `src/`이며 기본 배포 파일은 `material_forge.html`입니다. 이번 릴리스에는 이전 경로를 사용하는 분들을 위해 같은 내용의 `noise_forge.html`도 생성합니다. 어느 파일이든 하나만 있으면 실행할 수 있습니다. 배포 파일은 직접 수정하지 않고 원본을 수정한 뒤 다시 빌드합니다. React·ReactDOM 18.3.1, fflate 0.8.2와 esbuild 0.28.2를 lockfile로 고정했습니다. Worker 코드와 예제 이미지도 단일 HTML에 포함합니다. 라이선스는 [고지 문서](THIRD_PARTY_NOTICES.md)와 HTML 안에 포함합니다.

재현하려는 커밋을 새로 체크아웃한 뒤 위 명령을 순서대로 실행하세요. Git에는 `validation/`의 비교 자료와 예제 이미지도 포함되어 있어 별도 생성 단계가 필요 없습니다. `git diff --exit-code -- material_forge.html noise_forge.html THIRD_PARTY_NOTICES.md`로 재빌드 결과가 배포본과 일치하는지 확인할 수 있습니다.

`npm test`는 설정·이력·파일/저장소 오류 처리·출력 모듈·정적 React 렌더·빌드 검사와 M0 대표 설정 5종의 256px 맵 25개 해시 비교를 실행합니다. Node Worker 실행·취소·캐시, ZIP 내부 PNG·설정 및 예제 일치 검사도 포함합니다. 브라우저 조작은 별도로 확인합니다. M0 비교와 Python/Pillow 이미지 검증 명령은 [M1 기반 정비](docs/M1_FOUNDATION.md)에 있습니다.

## 구조와 방향

| 변경하려는 부분 | 먼저 볼 파일 | 함께 확인할 내용 |
|---|---|---|
| 모드 전환과 공통 조작 | [forge-workspace.jsx](src/ui/forge-workspace.jsx), [workspace-tools.jsx](src/ui/workspace-tools.jsx), [workspace-shortcuts.js](src/ui/workspace-shortcuts.js) | 활성 모드의 이력, 입력 중 단축키, 작은 창의 포커스 |
| 재질 생성기 연결 | [material-workspaces.js](src/ui/material-workspaces.js), [brick-workspace.jsx](src/ui/brick-workspace.jsx) | 유형별 기본값·검증·파일 처리, 공통 형태와 5개 맵의 일치 |
| 텍스처 설정과 프리셋 | [app.jsx](src/ui/app.jsx), [texture-controls.jsx](src/ui/texture-controls.jsx), [texture-presets.jsx](src/ui/texture-presets.jsx) | [설정 범위](src/settings/schema.js), [이력](src/settings/history.js), 프리셋 부분 적용 |
| 미리보기 | [worker-preview.js](src/ui/worker-preview.js), [preview-stage.jsx](src/ui/preview-stage.jsx), [map-canvas.jsx](src/ui/map-canvas.jsx) | 초안과 최종 계산, 이전 요청 취소, 확대·분할 |
| 텍스처 출력 | [맵 목록과 패킹](src/settings/texture-output.js), [출력 패널](src/ui/texture-output.jsx), [파일 처리](src/ui/texture-files.js) | 채널별 소스·반전, ZIP 선택, 취소 후 지연 응답 |
| 생성과 파일 변환 | [Worker 작업](src/worker/jobs.js), [텍스처 생성](src/core/generate.js), [재질 출력](src/worker/brick-output.js) | Seed 재현성, 기존 파일 복원, PNG·ZIP 내용 |

생성 함수는 `src/core/`, 파일 형식과 다운로드는 `src/output/`, 프리셋과 설명은 `src/data/`에서 관리합니다. 예제·재질 기본값·프리셋 결과가 바뀌면 `npm run examples`로 예제와 카드용 썸네일 22개를 갱신한 뒤 빌드와 테스트를 실행하세요.

## 검증 명령

일반 변경은 [개발과 빌드](#개발과-빌드)의 명령으로 확인합니다. 아래 명령은 해당 기능을 변경했을 때 추가로 사용합니다. `validation/`에 추적 중인 자료를 갱신할 수 있으므로 생성된 차이를 확인하세요.

| 대상 | 실행 명령 | 비교 자료 또는 검증 절차 |
|---|---|---|
| 기존 출력 | `npm run verify:m0` | [M0 기준 자료](validation/m0/README.md) |
| 예제·반복·해상도 | `npm run verify:m3` | [M3 기록](docs/M3_PERFORMANCE_OUTPUT.md) |
| 텍스처 버전·반복 경계 | `npm run verify:stability` | [Pillow 검증과 실사용 절차](docs/TEXTURE_STABILIZATION.md) |
| 벽돌 형태·맵 | `npm run verify:brick`, `npm run verify:brick-maps` | `m4-brick/`, `m4-brick-maps/` |
| 벽돌 출력 | `npm run verify:brick-output` | `python tools/brick-output-verify.py` · [2048px 측정](docs/M4_PROJECT_OUTPUT.md#2048px-단일-재질-png-측정-2026-12-11) |
| 자유 조합 | `npm run verify:custom` | `python tools/custom-material-verify.py` |
| 과거 Custom 예제 복원 | `npm run verify:custom-presets` | [생성기별 파일 호환](docs/CUSTOM_MATERIAL.md#통합-생성기-선택) |
| 돌·콘크리트·타일 | `npm run verify:surfaces` | `python tools/surface-material-verify.py` |
| 재질 패킹 | `npm run verify:packing` | `python tools/material-packing-verify.py` |

개발 화면에서 확인한 브라우저 조작은 [UI 점검](docs/UI_REVIEW.md)에 기록합니다. 배포 파일을 직접 열어 네트워크를 끈 상태로 실행하는 절차, GPU별 3D 동작과 실제 저장·복원·다운로드 전체 흐름은 검증 대기입니다.

## 문서

| 문서 | 역할 |
|---|---|
| [AGENTS.md](AGENTS.md) | 개발 원칙과 검증 기준 |
| [제품 범위](docs/PRODUCT_SCOPE.md) | 제품명, 재질 범위, 출력, 제외 항목 |
| [사용 가이드](docs/USER_GUIDE.md) | 기능 역할, 사용법, 예제, 출력 해석 |
| [개발 계획](docs/ROADMAP.md) | 현재 상태, 실행 순서(M0~M5), 다음 작업과 완료 기준 |
| [M0 기준 확보](docs/M0_BASELINE.md) | 대표 설정·출력·성능 측정과 브라우저 검증의 남은 범위 |
| [M1 기반 정비](docs/M1_FOUNDATION.md) | 소스 구조, 빌드·의존성, 컨벤션 적용과 검증 범위 |
| [M3 성능·출력·안내](docs/M3_PERFORMANCE_OUTPUT.md) | Worker·캐시·ZIP·예제와 검증 범위 |
| [텍스처 안정화](docs/TEXTURE_STABILIZATION.md) | v5 수정·v3/v4 호환·자동 검사·실사용 검사 절차 |
| [M4 벽돌 코어](docs/M4_BRICK_CORE.md) | 공통 마스크·Height API, 설정, 반복·해상도 검사와 미연결 범위 |
| [M4 벽돌 맵](docs/M4_BRICK_MAPS.md) | 재질 맵 5종 API, 색 공간·Normal 규약, 출력 자료와 한계 |
| [M4 벽돌 Worker·UI](docs/M4_WORKSPACE.md) | 앱 모드·재질 조절·맵 확인, Worker·캐시·취소와 검증 범위 |
| [M4 재질 저장·출력](docs/M4_PROJECT_OUTPUT.md) | 최초 재질 v1 기록, 현재 v2 호환 안내·전체 복원, PNG/ZIP·스냅샷·취소·실패 처리 |
| [전용 재질](docs/DEDICATED_MATERIALS.md) | 돌·콘크리트·타일의 형태·맵·파일 계약 |
| [재질 패킹](docs/MATERIAL_PACKING.md) | ORM·HDRP·사용자 지정 RGBA와 재질 v2 호환 |
| [구현 점검](docs/IMPLEMENTATION_AUDIT.md) | 2026-10-18 기준 코드·문서·검사 대조 결과 |
| [커스텀 재질](docs/CUSTOM_MATERIAL.md) | 소스 조합·맵 5종·2D/3D·파일 계약·출력·검증 범위 |
| [M4 3D 미리보기](docs/M4_3D_PREVIEW.md) | 평면/구·조명·반복, WebGL·맵 해석·자원 관리·미검증 범위 |
| [설정 포맷 v1](docs/SETTINGS_FORMAT.md) | 프로젝트·프리셋 구분, 버전·기본값·검증·구형 데이터 처리 |
| [UI 점검](docs/UI_REVIEW.md) | 코드 기반 UI 진단과 개선 항목 |
| [기존 한국어 가이드](noise_forge_guide_kr.docx) | 기존 Word 참고 문서 |
| [기존 영어 가이드](noise_forge_guide.docx) | 기존 Word 참고 문서 |

기존 Word 문서와 날짜가 있는 점검 기록은 당시 버전을 설명합니다. 현재 조작 방법은 [사용 가이드](docs/USER_GUIDE.md)를 참조하세요.

## 라이선스

Copyright (c) 2026 rniman. 이 프로젝트는 [MIT 라이선스](LICENSE)로 배포합니다. 포함된 외부 라이브러리의 라이선스와 저작권 고지는 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)를 참조하세요.
