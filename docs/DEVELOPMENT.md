# Material Forge 개발 안내

[README](../README.md) · [릴리스 준비](#릴리스-준비) · [소스 구조](#소스-구조) · [검증 명령](#검증-명령) · [문서 목록](#문서-목록)

## 개발과 빌드

Node.js 22 이상에서 프로젝트 루트를 기준으로 실행합니다. 최초 의존성 설치에는 네트워크가 필요합니다.

```powershell
npm ci
npm run build
npm test
```

개발 원본은 `src/`이며 기본 배포 파일은 `material_forge.html`입니다. 이번 릴리스에는 이전 경로를 사용하는 분들을 위해 같은 내용의 `noise_forge.html`도 생성합니다. 어느 파일이든 하나만 있으면 실행할 수 있습니다. 배포 파일은 직접 수정하지 않고 원본을 수정한 뒤 다시 빌드합니다. React·ReactDOM 18.3.1, fflate 0.8.2와 esbuild 0.28.2를 lockfile로 고정했습니다. Worker 코드와 예제 이미지도 단일 HTML에 포함합니다. 라이선스는 [고지 문서](../THIRD_PARTY_NOTICES.md)와 HTML 안에 포함합니다.

재현하려는 커밋을 새로 체크아웃한 뒤 위 명령을 순서대로 실행하세요. Git에는 `validation/`의 비교 자료와 예제 이미지도 포함되어 있어 별도 생성 단계가 필요 없습니다. `git diff --exit-code -- material_forge.html noise_forge.html THIRD_PARTY_NOTICES.md`로 재빌드 결과가 배포본과 일치하는지 확인할 수 있습니다.

`npm test`는 설정·이력·파일/저장소 오류 처리·출력 모듈·정적 React 렌더·빌드 검사와 M0 대표 설정 5종의 256px 맵 25개 해시 비교를 실행합니다. Node Worker 실행·취소·캐시, ZIP 내부 PNG·설정 및 예제 일치 검사도 포함합니다. 브라우저 조작은 별도로 확인합니다. M0 비교와 Python/Pillow 이미지 검증 명령은 [M1 기반 정비](M1_FOUNDATION.md)에 있습니다.

## 릴리스 준비

배포 버전은 `package.json`과 `package-lock.json`의 루트 버전에 맞춥니다. 프로젝트 포맷과 생성기 버전은 별도로 관리합니다. 의존성을 설치한 뒤 아래 명령을 실행합니다.

```powershell
npm run release:prepare
git diff --exit-code -- material_forge.html noise_forge.html THIRD_PARTY_NOTICES.md
Get-FileHash -Algorithm SHA256 -Path dist/v1.0.0/*.html, dist/v1.0.0/*.zip
Get-Content dist/v1.0.0/SHA256SUMS.txt
```

`release:prepare`는 빌드와 자동 검사 후 [패키징 스크립트](../tools/prepare-release.mjs)를 실행합니다. 두 HTML이 서로 같고 [브라우저 검증 기록](../validation/browser-20261218/report.json)의 SHA-256과 일치해야 합니다. HTML이 바뀌면 [검증 절차](VALIDATION.md)에 따라 새 배포본을 확인하고 `package.json` 명령의 보고서 경로를 갱신하세요. 이전 검증 기록은 보존합니다.

스크립트는 HTML에 포함한 라이선스 고지와 예제 5종의 복원을 검사하고 ZIP을 다시 풀어 각 파일의 바이트를 비교합니다. Git에서 제외한 `dist/v1.0.0/`에 다음 파일을 생성합니다.

| 게시할 파일 | 확인할 내용 |
|---|---|
| `material_forge.html`, `noise_forge.html` | 기본 실행 파일과 이전 경로용 사본의 해시가 같습니다. |
| `material-forge-v1.0.0.zip` | 두 HTML, 릴리스 노트를 담은 `README.md`, `CHANGELOG.md`, `LICENSE`, `THIRD_PARTY_NOTICES.md`, `examples/`의 재질 JSON 5개가 들어 있습니다. |
| `SHA256SUMS.txt` | 위 HTML 두 개와 ZIP의 파일명 및 SHA-256이 실제 파일과 일치합니다. |

### 게시 전 체크리스트

- [ ] [변경 이력](../CHANGELOG.md), [릴리스 노트](releases/v1.0.0.md), 예제·이미지, 검증 보고서와 패키징 도구가 릴리스 커밋에 포함됐는지 확인합니다.
- [ ] 해당 커밋의 깨끗한 체크아웃에서 `npm ci` 후 위 명령을 다시 실행합니다. Git 차이가 없고 세 해시가 배포 후보와 같은지 확인합니다.
- [ ] 게시할 때 확인한 커밋에 `v1.0.0` 태그를 지정합니다. GitHub Release 본문에 릴리스 노트를 사용하고 위 네 파일을 첨부합니다.
- [ ] 공개 후 첨부 파일을 다시 내려받아 해시를 비교하고, ZIP의 `examples/tile.json`을 타일 카드에서 열어 PNG 출력을 확인합니다.

## 소스 구조

[설정에서 출력까지](ARCHITECTURE.md)에서 두 도구의 상태 관리, 재질별 생성기, Worker, 파일 형식을 확인하세요. 파일을 바로 찾으려면 [변경 위치 표](ARCHITECTURE.md#변경-위치)를 이용하세요.

생성 함수는 `src/core/`, 파일 형식과 다운로드는 `src/output/`, 프리셋과 설명은 `src/data/`에서 관리합니다. 예제·재질 기본값·프리셋 결과가 바뀌면 `npm run examples`로 앱의 예제와 카드용 썸네일 22개를 갱신한 뒤 빌드와 테스트를 실행하세요. README용 `docs/images/showcase/`와 `docs/examples/`는 이 명령의 대상에서 제외됩니다.

## 검증 명령

일반 변경은 [개발과 빌드](#개발과-빌드)의 명령으로 확인합니다. 아래 명령은 해당 기능을 변경했을 때 추가로 사용합니다. `validation/`에 추적 중인 자료를 갱신할 수 있으므로 생성된 차이를 확인하세요.

| 대상 | 실행 명령 | 비교 자료 또는 검증 절차 |
|---|---|---|
| 기존 출력 | `npm run verify:m0` | [M0 기준 자료](../validation/m0/README.md) |
| 예제·반복·해상도 | `npm run verify:m3` | [M3 기록](M3_PERFORMANCE_OUTPUT.md) |
| 텍스처 버전·반복 경계 | `npm run verify:stability` | [Pillow 검증과 실사용 절차](TEXTURE_STABILIZATION.md) |
| 벽돌 형태·맵 | `npm run verify:brick`, `npm run verify:brick-maps` | [형태](../validation/m4-brick/), [재질 맵](../validation/m4-brick-maps/) |
| 벽돌 출력 | `npm run verify:brick-output` | `python tools/brick-output-verify.py` · [2048px 측정](M4_PROJECT_OUTPUT.md#2048px-단일-재질-png-측정-2026-12-11) |
| 자유 조합 | `npm run verify:custom` | `python tools/custom-material-verify.py` |
| 과거 Custom 예제 복원 | `npm run verify:custom-presets` | [생성기별 파일 호환](CUSTOM_MATERIAL.md#통합-생성기-선택) |
| 돌·콘크리트·타일 | `npm run verify:surfaces` | `python tools/surface-material-verify.py` |
| 재질 패킹 | `npm run verify:packing` | `python tools/material-packing-verify.py` |

[검증 현황](VALIDATION.md)에서 자동 검사와 브라우저 확인 범위, 미완료 항목을 구분합니다. 문서만 수정한 경우에는 로컬 링크와 제목, 예제 경로, 명령과 화면 용어가 현재 구현과 일치하는지 확인하세요.

## 문서 목록

### 현재 사용과 개발

| 필요한 정보 | 문서 |
|---|---|
| 시작과 예제 | [README](../README.md) · [사용 가이드](USER_GUIDE.md) · [Showcase](SHOWCASE.md) |
| 버전과 배포 | [변경 이력](../CHANGELOG.md) · [v1.0.0 릴리스 노트](releases/v1.0.0.md) · [릴리스 준비](#릴리스-준비) |
| 범위와 다음 작업 | [제품 범위](PRODUCT_SCOPE.md) · [개발 계획](ROADMAP.md) |
| 코드 변경 | [개발 지침](../AGENTS.md) · [소스 구조](ARCHITECTURE.md) · [검증 명령](#검증-명령) |
| 확인한 환경과 남은 절차 | [검증 현황](VALIDATION.md) · [UI 점검](UI_REVIEW.md) |
| 텍스처 파일·버전 | [설정 포맷](SETTINGS_FORMAT.md) · [생성기 v3~v5](TEXTURE_STABILIZATION.md) |
| 재질별 설정과 출력 | [전용 재질](DEDICATED_MATERIALS.md) · [자유 조합](CUSTOM_MATERIAL.md) · [재질 패킹과 포맷 v2](MATERIAL_PACKING.md) |

### 단계별 구현과 이전 점검 기록

과거 수치와 검증 대기 표시는 각 기록을 작성한 시점의 결과입니다. 기존 기술 문서는 참조 경로를 유지했습니다.

| 구분 | 기록 |
|---|---|
| 진행 이력 | [이전 로드맵](archive/ROADMAP.md) · [날짜별 UI 점검](archive/UI_REVIEW.md) · [구현 점검](IMPLEMENTATION_AUDIT.md) |
| M0~M3 | [기준 확보](M0_BASELINE.md) · [빌드와 컨벤션](M1_FOUNDATION.md) · [M2 검사 자료](../validation/m2/) · [Worker·출력·예제](M3_PERFORMANCE_OUTPUT.md) |
| M4 벽돌과 공통 재질 기능 | [형태](M4_BRICK_CORE.md) · [맵 API](M4_BRICK_MAPS.md) · [Worker·UI](M4_WORKSPACE.md) · [프로젝트·출력](M4_PROJECT_OUTPUT.md) · [WebGL 미리보기](M4_3D_PREVIEW.md) |
| Noise Forge 참고 문서 | [기존 한국어 가이드](../noise_forge_guide_kr.docx) · [기존 영어 가이드](../noise_forge_guide.docx) |
