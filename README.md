# Material Forge

## 라이선스

Copyright (c) 2026 rniman. 이 프로젝트는 [MIT 라이선스](LICENSE)로 배포합니다. 포함된 외부 라이브러리의 라이선스와 저작권 고지는 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)를 참조하세요.

**Procedural Texture & Material Tool** — 게임·셰이더용 절차적 텍스처와 Seed 기반 재질 제작을 위한 가벼운 브라우저 도구입니다. 기존 Noise Forge에서 이름을 변경했습니다.

현재 구현은 노이즈·패턴·Height 및 파생 맵 생성입니다. 재질 선택, Base Color·Roughness 생성, 3D 미리보기는 아직 구현되지 않았습니다. 실행 파일명 `noise_forge.html`과 저장 키는 기존 사용 환경과의 호환성을 위해 유지합니다.

## 제품 범위

단일 HTML 배포를 유지하며, 초기 재질 생성은 **벽돌·돌·콘크리트 3종의 불투명 비금속 표면**으로 한정합니다. 벽돌부터 검증하고 나머지 두 종류로 확장합니다.

- 조작: 재질 선택, Seed, 크기·요철·균열 또는 줄눈·색상·거칠기 등 재질별 핵심 값 약 6~8개.
- 목표 출력: Base Color, Height, Normal, Roughness, AO와 설정 JSON. Metallic은 비금속 상수 0으로 패킹하며 별도 생성기는 만들지 않습니다.
- 목표 미리보기: 2D 맵·타일 확인, 간단한 3D 구·평면과 조명 조절.
- 목표 출력 해상도: 512~2048px, 기존 256px 출력도 유지. 초기 파일 형식은 8비트 PNG입니다.
- 기존 노이즈·패턴·마스크 기능은 고급 텍스처 작업으로 유지합니다.

노드 편집기, 페인팅, 모델·UV 작업, 침식 시뮬레이션, 범용 재질 생성은 초기 범위에서 제외합니다. 자세한 포함·제외 기준은 [제품 범위](docs/PRODUCT_SCOPE.md)에 있습니다.

## 실행과 기본 사용

1. `noise_forge.html`을 브라우저에서 엽니다.
2. Source Type을 선택하고 Scale·Seed·세부 설정을 조절합니다.
3. Output Map에서 결과를 확인합니다.
4. 상단에서 프로젝트 JSON을 저장하거나, 미리보기의 현재 맵 PNG 버튼으로 출력합니다. 이름·해상도는 Export에서 지정합니다.
5. JSON 열기는 프로젝트 전체 복원 또는 프리셋 부분 적용을 수행합니다. Undo/Redo로 설정 변경을 되돌릴 수 있습니다.

배포 HTML에 React·ReactDOM과 변환된 JavaScript를 포함합니다. CDN·브라우저 Babel 의존성은 제거했습니다. 다만 네트워크를 끈 실제 브라우저 실행은 아직 검증하지 않아 오프라인 동작 완료로 표기하지 않습니다. HTML 이용에는 Node·npm 설치가 필요하지 않습니다.

## 개발과 빌드

Node.js 22 이상에서 프로젝트 루트를 기준으로 실행합니다. 최초 의존성 설치에는 네트워크가 필요합니다.

```powershell
npm ci
npm run build
npm test
```

개발 원본은 `src/`이며 빌드 산출물은 기존 경로의 `noise_forge.html`입니다. 배포 파일은 직접 수정하지 않고 원본을 수정한 뒤 다시 빌드합니다. React·ReactDOM 18.3.1, fflate 0.8.2와 esbuild 0.28.2를 lockfile로 고정했습니다. Worker 코드와 예제 이미지도 단일 HTML에 포함합니다. 라이선스는 [고지 문서](THIRD_PARTY_NOTICES.md)와 HTML 안에 포함합니다.

`npm test`는 설정·이력·파일/저장소 오류 처리·출력 모듈·정적 React 렌더·빌드 검사와 M0 대표 설정 5종의 256px 맵 25개 해시 비교를 실행합니다. Node Worker 실행·취소·캐시, ZIP 내부 PNG·설정 및 예제 일치 검사도 포함합니다. 실제 브라우저 테스트는 아닙니다. M0 비교와 Python/Pillow 이미지 검증 명령은 [M1 기반 정비](docs/M1_FOUNDATION.md)에 있습니다.

## 현재 기능

| 분류 | 구현된 기능 |
|---|---|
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

새 작업은 안정화 v4, 기존 JSON·모드 없는 Saved 프리셋은 호환 v3로 실행합니다. Packed 상수·0강도·Normal 성분, 반복 주기와 256px 기준 UV 파생 맵을 정비했습니다. 구현·로컬 검사와 남은 실사용 절차는 [텍스처 안정화](docs/TEXTURE_STABILIZATION.md)를 참조하세요.

## 알아둘 점

- 슬라이더 연속 조작 중에는 96px 초안, 종료 후 256px 미리보기를 계산합니다. ± 버튼은 표시 크기만 바꿉니다.
- 계산·PNG 인코딩·ZIP은 Worker에서 처리합니다. 취소·재시도를 제공하며 Worker 실행이 차단되면 오류를 표시합니다. 실제 브라우저 응답성은 검증 대기입니다.
- 내장 프리셋은 일부 설정만 덮어씁니다. 독립적인 예제를 시작하려면 기존 작업을 저장하고 Reset All을 적용하세요.
- 사용자 프리셋은 브라우저 저장소에 의존합니다. 브라우저 변경·파일 이동·저장소 삭제 이후 유지된다고 보장할 수 없습니다.
- 선택 맵 ZIP은 PNG와 project.json·manifest.json을 묶습니다. 출력 시작 시점의 설정을 사용하며 이후 편집은 진행 중 출력에 반영되지 않습니다.
- 미리보기의 현재 맵 PNG는 Packed 여부에 따라 해당 경로로 저장합니다. 패널의 현재 맵 PNG도 같은 일반/Packed 대상을 저장하며, Export Packed는 패킹 출력입니다.
- 안정화 v4의 Seamless Worley는 옥타브별 정수 셀 수를 사용합니다. 패턴·그라디언트는 경계 혼합으로 겹침·중간 회색이 생길 수 있으므로 반복 미리보기로 확인하세요. 호환 v3는 기존 제한을 유지합니다.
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
| [텍스처 안정화](docs/TEXTURE_STABILIZATION.md) | v4 수정·v3 호환·자동 검사·실사용 검사 절차 |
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

개발 소스 분리와 단일 HTML 빌드를 도입했습니다. 실제 오프라인 실행 검증·저장·반응성을 정비한 뒤 벽돌의 공통 마스크에서 일관된 재질 맵을 생성하고, 간단한 3D 확인과 돌·콘크리트로 확장합니다. 자유로운 다중 레이어 편집은 후속 범위입니다.

예제 설정을 바꾸면 `npm run examples` 후 `npm run build`를 실행합니다. `npm run verify:m3`는 반복 경계 336조합·해상도 영향과 샘플 ZIP 자료를 생성합니다. 자세한 명령·제한은 [M3 기록](docs/M3_PERFORMANCE_OUTPUT.md)을 참조하세요.
