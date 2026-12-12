# Material Forge

## 라이선스

Copyright (c) 2026 rniman. 이 프로젝트는 [MIT 라이선스](LICENSE)로 배포합니다. 포함된 외부 라이브러리의 라이선스와 저작권 고지는 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)를 참조하세요.

**Procedural Texture & Material Tool** — 게임·셰이더용 절차적 텍스처와 Seed 기반 재질 제작을 위한 가벼운 브라우저 도구입니다. 기존 Noise Forge에서 이름을 변경했습니다.

현재 배포 HTML의 **재질 제작**에서 **Brick·Stone·Concrete·Tile·Custom**을 선택합니다. 앞의 네 유형은 전용 생성기이며 Custom은 프리셋 없이 기존 21개 소스·두 레이어 합성·Levels·필터를 자유롭게 조합합니다. 모든 유형이 Worker에서 Base Color·Height·Normal·Roughness·AO를 만들고 2D·평면/구 3D·자유 회전·조명·반복, 프로젝트 저장/복원과 PNG/ZIP 출력을 지원합니다. 재질 선형 맵은 **Channel Packing**에서 ORM·Unity HDRP·사용자 지정 RGBA로 PNG/ZIP 출력합니다. 개별 마스크·Color Ramp·기존 텍스처 패킹은 **텍스처·마스크 도구**에서 사용합니다. [전용 생성기와 파일 계약](docs/DEDICATED_MATERIALS.md)을 참조하세요.

벽돌 형상 코어 `mf-brick-v1`과 맵 코어 `mf-brick-maps-v1`을 Worker·재질 UI에 연결했습니다. 공통 벽돌·줄눈·손상 필드를 공유합니다. 사용법과 실제 검증 범위는 [벽돌 Worker·UI](docs/M4_WORKSPACE.md), 코어 API는 [M4 벽돌 코어](docs/M4_BRICK_CORE.md)와 [벽돌 맵 연결](docs/M4_BRICK_MAPS.md)을 참조하세요.

넓은 창에서는 설정과 미리보기를 나란히 사용합니다. 720px 이하에서는 벽돌 미리보기로 시작하며 상단 **설정**에서 재질과 Seed를 바꿀 수 있습니다. 두 도구 모두 상단에서 실행 취소·다시 실행, JSON 열기·저장, **내보내기**를 이용합니다. 하단에서 생성 상태를 확인합니다. 2D에서는 휠로 확대하고 드래그로 이동합니다. 재질의 **A/B 비교**에서 기준을 보관한 뒤 2D 분할 보기 또는 3D 전환으로 비교합니다. **현재 맵 PNG**와 ZIP은 현재 B를 출력합니다. [화면 구성과 사용법](docs/USER_GUIDE.md#재질-제작-화면-구성)

## 제품 범위

재질 제작의 Brick·Stone·Concrete·Tile에는 전용 프리셋이 각각 2종 있습니다. **재질 조절**에서 같은 Seed로 형태·색·거칠기를 비교하고 프로젝트 JSON으로 저장할 수 있습니다. [전용 재질 프리셋 사용법](docs/USER_GUIDE.md#전용-재질-프리셋)

단일 HTML 배포를 유지합니다. 기존 초기 범위인 벽돌·돌·콘크리트에 사용자 요청의 Tile·Custom을 추가했으며 모두 **불투명 비금속 표면**을 다룹니다. 개발 화면에서 [브라우저 조작 일부](docs/UI_REVIEW.md)를 확인했습니다. 배포 파일 직접 실행·오프라인·실제 GPU별 검증은 남아 있습니다.

- 조작: 재질 선택, Seed, 크기·요철·균열 또는 줄눈·색상·거칠기 등 재질별 핵심 값 약 6~8개.
- 목표 출력: Base Color, Height, Normal, Roughness, AO와 설정 JSON. Metallic은 비금속 상수 0으로 패킹하며 별도 생성기는 만들지 않습니다.
- 목표 미리보기: 2D 맵·타일 확인, 간단한 3D 구·평면과 조명 조절.
- 목표 출력 해상도: 512~2048px, 기존 256px 출력도 유지. 초기 파일 형식은 8비트 PNG입니다.
- 기존 노이즈·패턴·마스크 기능은 텍스처·마스크 도구 작업으로 유지합니다.

사용자 요청으로 두 소스·필터와 색상·거칠기를 조합하는 커스텀 재질 모드를 추가했습니다. 노드 편집기, 임의 다중 레이어, 페인팅, 모델·UV 작업, 침식 시뮬레이션은 제외합니다. 자세한 포함·제외 기준은 [제품 범위](docs/PRODUCT_SCOPE.md)에 있습니다.

## 두 작업의 역할

기존 ‘고급 텍스처’는 **텍스처·마스크 도구**로 이름을 바꿨습니다. 재질 제작과 개별 데이터 제작을 구분해 두 작업을 유지합니다.

| 선택 | 만들고 확인하는 것 | 대표 작업 |
|---|---|---|
| 재질 제작 | Base Color·Height·Normal·Roughness·AO 5종, 2D/3D | 전용 Brick·Stone·Concrete·Tile 또는 Custom 자유 조합 |
| 텍스처·마스크 도구 | 개별 맵·Color Ramp·Curvature·Edge·RGBA 패킹, 2D 채널 검사 | 흑백 마스크, 용암 색상, 셰이더용 채널 데이터 |

소스·합성·필터 일부를 공유하지만 작업 간 설정·맵 전송은 지원하지 않습니다. 재질 제작은 실제 Roughness·AO·Height·Normal 성분·비금속 상수를 패킹하고, 텍스처 도구의 기존 패킹은 원래 소스 맵을 사용합니다. 기존 텍스처 JSON·프리셋은 텍스처·마스크 도구에서 사용하며 저장 키·파일 포맷·생성 결과는 유지합니다.

## 실행과 기본 사용

1. [material_forge.html](material_forge.html)을 브라우저에서 엽니다. 기본 화면은 **재질 제작 → Brick**입니다.
2. 설정 패널에서 **벽돌·돌·콘크리트·타일·자유 조합** 카드 중 하나를 선택합니다.
3. Stone은 불규칙한 돌·틈·깨짐, Concrete는 골재·기포, Tile은 행·열·줄눈·경사, Brick은 기존 개별 높이·손상을 조절합니다. Custom은 기본 소스부터 Source·Blend·Levels·Filters·색상·Roughness를 조합합니다.
4. 맵 5종·2×2·3D 평면/구·조명·반복·자유 회전을 확인합니다. 조절값은 영문과 한국어를 함께 표시합니다.
5. 프로젝트 JSON과 PNG·ZIP을 저장합니다. 왼쪽 **출력·패킹 → 채널 패킹 설정**에서 ORM/HDRP 또는 채널별 소스·반전을 정하고 Packed PNG나 ZIP 포함을 선택할 수 있습니다. 기존 파일은 해당 Generator를 선택한 뒤 엽니다. 생성기별 설정·Undo/Redo·출력·보기를 전환 중 유지하며 JSON에는 선택한 생성기의 설정을 저장합니다. 새로고침 전 각 작업을 보관하세요.
6. 기존 소스·프리셋·텍스처 JSON·Packed 출력은 상단 **텍스처·마스크 도구**에서 사용합니다.

배포 HTML에 React·ReactDOM과 변환된 JavaScript를 포함합니다. CDN·브라우저 Babel 의존성은 제거했습니다. 다만 네트워크를 끈 실제 브라우저 실행은 아직 검증하지 않아 오프라인 동작 완료로 표기하지 않습니다. HTML 이용에는 Node·npm 설치가 필요하지 않습니다.

## 개발과 빌드

Node.js 22 이상에서 프로젝트 루트를 기준으로 실행합니다. 최초 의존성 설치에는 네트워크가 필요합니다.

```powershell
npm ci
npm run build
npm test
```

개발 원본은 `src/`이며 기본 배포 파일은 `material_forge.html`입니다. 이번 릴리스에는 이전 경로를 사용하는 분들을 위해 같은 내용의 `noise_forge.html`도 생성합니다. 어느 파일이든 하나만 있으면 실행할 수 있습니다. 배포 파일은 직접 수정하지 않고 원본을 수정한 뒤 다시 빌드합니다. React·ReactDOM 18.3.1, fflate 0.8.2와 esbuild 0.28.2를 lockfile로 고정했습니다. Worker 코드와 예제 이미지도 단일 HTML에 포함합니다. 라이선스는 [고지 문서](THIRD_PARTY_NOTICES.md)와 HTML 안에 포함합니다.

재현하려는 커밋을 새로 체크아웃한 뒤 위 명령을 순서대로 실행하세요. Git에는 `validation/`의 비교 자료와 예제 이미지도 포함되어 있어 별도 생성 단계가 필요 없습니다. `git diff --exit-code -- material_forge.html noise_forge.html THIRD_PARTY_NOTICES.md`로 재빌드 결과가 배포본과 일치하는지 확인할 수 있습니다.

`npm test`는 설정·이력·파일/저장소 오류 처리·출력 모듈·정적 React 렌더·빌드 검사와 M0 대표 설정 5종의 256px 맵 25개 해시 비교를 실행합니다. Node Worker 실행·취소·캐시, ZIP 내부 PNG·설정 및 예제 일치 검사도 포함합니다. 실제 브라우저 테스트는 아닙니다. M0 비교와 Python/Pillow 이미지 검증 명령은 [M1 기반 정비](docs/M1_FOUNDATION.md)에 있습니다.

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
- 미리보기의 현재 맵 PNG는 Packed 여부에 따라 해당 경로로 저장합니다. 패널의 현재 맵 PNG도 같은 일반/Packed 대상을 저장하며, Export Packed는 패킹 출력입니다.
- v4·v5의 Seamless Worley는 옥타브별 정수 셀 수를 사용합니다. v5 선형 그라디언트는 반복 시 밝기가 오르내립니다. 다른 패턴·그라디언트는 경계 혼합으로 겹침·중간 회색이 생길 수 있으므로 반복 미리보기로 확인하세요. 호환 v3는 기존 제한을 유지합니다.
- Height의 RGBA 모드는 Seed별 결과를 채널에 넣는 기능이며 Channel Pack과 다릅니다.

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
| [커스텀 재질](docs/CUSTOM_MATERIAL.md) | 소스 조합·맵 5종·2D/3D·파일 계약·출력·검증 범위 |
| [M4 3D 미리보기](docs/M4_3D_PREVIEW.md) | 평면/구·조명·반복, WebGL·맵 해석·자원 관리·미검증 범위 |
| [설정 포맷 v1](docs/SETTINGS_FORMAT.md) | 프로젝트·프리셋 구분, 버전·기본값·검증·구형 데이터 처리 |
| [UI 점검](docs/UI_REVIEW.md) | 코드 기반 UI 진단과 개선 항목 |
| [기존 한국어 가이드](noise_forge_guide_kr.docx) | 기존 Word 참고 문서 |
| [기존 영어 가이드](noise_forge_guide.docx) | 기존 Word 참고 문서 |

기존 Word 문서는 이번 정리에서 내용 대조·갱신하지 않았습니다. 현재 동작은 HTML 코드와 Markdown 문서를 기준으로 확인합니다. 현재 폴더에는 `presets/`와 `Assets/Textures/Generated/`가 포함되어 있지 않습니다.

## 구조와 방향

UI는 `src/ui/`, 순수 생성 로직은 `src/core/`, 설정은 `src/settings/`, 프리셋·설명 데이터는 `src/data/`, 브라우저 PNG 출력은 `src/output/`에서 관리합니다. React, JavaScript 생성 알고리즘, Canvas 2D 출력을 사용하며 빌드에서 단일 HTML로 묶습니다.

구조 개편 전 비교를 위한 Node 기반 검증 도구와 기준 이미지는 [M0 자료 안내](validation/m0/README.md)에 있습니다. 앱 빌드 명령은 아니며, 실제 실행한 범위와 브라우저 미검증 항목을 구분해 기록합니다.

```text
Source → Height 생성 → 선택적 레이어 합성 → Levels → Filters
       → 출력 맵 / Color Ramp / 채널 패킹 → PNG
```

개발 소스 분리와 단일 HTML 빌드, 전용 Brick·Stone·Concrete·Tile과 Custom의 맵 5종·Worker·2D/3D·저장/복원·PNG/ZIP을 구현했습니다. 3D는 Normal 기반 요철을 표시하며 실제 Height 변위는 적용하지 않습니다. 개발 화면에서 일부 조작을 확인했습니다. 배포 파일의 실제 GPU별 동작·오프라인 실행·반응성·전체 제작 흐름은 검증 대기입니다. 자유로운 다중 레이어 편집은 후속 범위입니다.

예제·재질 기본값·내장 프리셋의 결과가 달라지면 `npm run examples`로 예제와 카드용 썸네일 22개를 갱신하고 `npm run build`를 실행합니다. `npm run verify:m3`는 반복 경계 336조합·해상도 영향과 샘플 ZIP 자료를 생성합니다. 자세한 명령·제한은 [M3 기록](docs/M3_PERFORMANCE_OUTPUT.md)을 참조하세요.

`npm test`에는 벽돌 코어 7개·맵 9개·Worker/UI 6개 검사도 포함합니다. UI는 정적 렌더 검사이고 실제 브라우저 검사가 아닙니다. `npm run verify:brick`은 벽돌 반복 36개 설정, 256~2048px 필드 비교와 검사 이미지를 `validation/m4-brick/`에 생성합니다. `npm run verify:brick-maps`는 재질 맵 5종의 256~2048px 비교·PNG와 96px 초안 차이를 `validation/m4-brick-maps/`에 기록합니다. 재질의 브라우저 출력 검사는 아닙니다.

자동 검사 129개에는 카드 이미지 재현성·2D 확대와 이동·분할 보기, Truchet·선형 그라디언트·Worley 및 이전 버전 복원, 벽돌 가로 수 입력, Undo/Redo, 재질 저장·출력, 선택 맵 계산과 패킹 회귀 검사가 포함됩니다. [2048px 단일 PNG 전후 측정](docs/M4_PROJECT_OUTPUT.md#2048px-단일-재질-png-측정-2026-12-11)을 참조하세요. 3D 검사는 형상·반복·Normal 규약·기록용 WebGL 대역·정적 UI 범위이며 실제 GPU 검사는 아닙니다. [3D 기록](docs/M4_3D_PREVIEW.md)을 참조하세요. `npm run verify:brick-output`은 샘플 재질 ZIP·PNG·프로젝트와 복원 비교 자료를 `validation/m4-output/`에 만듭니다. `python tools/brick-output-verify.py`는 Python 표준 라이브러리로 샘플 ZIP·PNG를 독립 확인합니다. 자세한 범위는 [저장·출력 기록](docs/M4_PROJECT_OUTPUT.md)을 참조하세요.

`npm run verify:custom`은 커스텀 샘플 5맵 PNG·JSON·ZIP과 복원 비교 자료를 `validation/custom-material/`에 생성합니다. `python tools/custom-material-verify.py`는 Python 표준 라이브러리로 ZIP/PNG CRC·RGBA·해시를 독립 확인합니다. 실제 브라우저/GPU 검사는 아닙니다.

`npm run verify:custom-presets`는 과거 Custom 예제 레시피의 호환 자료를 `validation/custom-presets/`에 생성합니다. 해당 예제 버튼은 UI에서 제거했으며 기존 파일은 Custom에서 엽니다. Custom의 Pattern → Brick은 단순 높이 패턴이고, Generator → Brick은 기존 전용 벽돌입니다.

`npm run verify:surfaces`는 전용 Stone·Concrete·Tile의 맵 15개·JSON·ZIP·복원 비교와 맵 모음을 `validation/dedicated-materials/`에 생성합니다. `python tools/surface-material-verify.py`는 ZIP/PNG CRC·RGBA·해시를 독립 확인합니다. [전용 생성기와 검증](docs/DEDICATED_MATERIALS.md)을 참조하세요.

`npm run verify:packing`과 `python tools/material-packing-verify.py`는 5유형의 15개 Packed PNG·6맵 ZIP을 생성하고 채널 소스·상수·반전·알파 데이터를 독립 확인합니다. [채널 패킹 사용법·v2 계약·검증](docs/MATERIAL_PACKING.md)을 참조하세요.

기존 버전의 생성 결과와 Seed 범위를 유지합니다. v5로 전환하면 수정한 세 소스와 이를 사용하는 파생 맵의 픽셀이 달라질 수 있습니다. 새 재질 JSON/manifest는 패킹을 포함하는 v2이며 기존 재질 v1도 복원합니다. 텍스처 파일·nf_presets는 유지합니다. 생성기별 상태·파일 정책은 [통합 생성기](docs/CUSTOM_MATERIAL.md#통합-생성기-선택), UI 변경 기록은 [UI 점검](docs/UI_REVIEW.md)을 참조하세요.

2026-10-18 [구현 점검](docs/IMPLEMENTATION_AUDIT.md)에서 코드·문서·자동 검사를 대조하고 잘못된 출력 맵 배열 검증을 보완했습니다. 수정 후 110개를 통과했으며 실제 브라우저 전체 흐름 검증은 여전히 대기 상태입니다.
