# Material Forge 소스 구조

[개발과 빌드](DEVELOPMENT.md) · [검증 현황](VALIDATION.md) · [설정 형식](SETTINGS_FORMAT.md)

## 설정에서 출력까지

1. [공통 작업 화면](../src/ui/forge-workspace.jsx)은 두 도구를 유지하고 활성 작업의 버튼과 상태를 상단·하단에 표시한다. [재질 작업 화면](../src/ui/custom-material-workspace.jsx)은 재질별 설정과 이력을 따로 유지한다. 내부 모드 이름 `custom`은 재질 제작 전체를 가리키고, 파일의 `material: custom`은 자유 조합만 가리킨다.
2. [재질별 연결](../src/ui/material-workspaces.js)은 기본 설정, 검증, 설정 비교, Worker 작업 종류, 파일 처리를 묶는다. 공통 재질 UI의 파일명에 `brick`이 남아 있으므로 수정 시 다른 네 유형도 확인한다. 텍스처는 [스키마](../src/settings/schema.js)와 [기본값](../src/settings/defaults.js)을 따른다.
3. [미리보기 요청](../src/ui/worker-preview.js)은 조작 중 96px, 확정 후 256px로 보낸다. [Worker 클라이언트](../src/worker/client.js)는 진행 중인 이전 요청을 취소하고, [작업 분기](../src/worker/jobs.js)는 작업 유형과 설정을 확인해 생성기를 호출한다. [캐시](../src/core/cache.js)의 기본 한도는 64MiB다. Worker를 종료하면 해당 캐시도 사라진다.
4. 재질은 공통 형태에서 맵 5종을 계산한다. [2D 캔버스](../src/ui/map-canvas.jsx)는 선택한 맵과 채널을 보여 주고, [3D 렌더러](../src/preview/material-renderer.js)는 Base Color·Normal·Roughness·AO를 사용한다. 조명·회전은 보기 상태다. Normal·AO 강도는 맵을 다시 만드는 설정이다.
5. 출력은 시작 시점의 설정과 맵 목록을 사용한다. [재질 파일 처리](../src/output/brick-file-session.js)와 [텍스처 파일 처리](../src/ui/texture-files.js)는 미리보기와 별도로 출력을 요청한다. [PNG 인코더](../src/output/png-bytes.js)가 바이트를 만들고 ZIP에는 맵과 두 JSON이 들어간다.

## 변경 위치

| 변경하려는 부분 | 먼저 볼 파일 | 함께 확인할 내용 |
|---|---|---|
| 모드 전환과 공통 조작 | [forge-workspace.jsx](../src/ui/forge-workspace.jsx), [workspace-tools.jsx](../src/ui/workspace-tools.jsx), [workspace-shortcuts.js](../src/ui/workspace-shortcuts.js) | 활성 모드의 이력, 입력 중 단축키, 작은 창의 포커스 |
| 재질 생성기 연결 | [material-workspaces.js](../src/ui/material-workspaces.js), [brick-workspace.jsx](../src/ui/brick-workspace.jsx) | 유형별 기본값·검증·파일 처리, 공통 형태와 5개 맵의 일치 |
| 텍스처 설정과 프리셋 | [app.jsx](../src/ui/app.jsx), [texture-controls.jsx](../src/ui/texture-controls.jsx), [texture-presets.jsx](../src/ui/texture-presets.jsx) | [설정 범위](../src/settings/schema.js), [이력](../src/settings/history.js), 프리셋 부분 적용 |
| 미리보기 | [worker-preview.js](../src/ui/worker-preview.js), [preview-stage.jsx](../src/ui/preview-stage.jsx), [map-canvas.jsx](../src/ui/map-canvas.jsx) | 초안과 최종 계산, 이전 요청 취소, 확대·분할 |
| 텍스처 출력 | [맵 목록과 패킹](../src/settings/texture-output.js), [출력 패널](../src/ui/texture-output.jsx), [파일 처리](../src/ui/texture-files.js) | 채널별 소스·반전, ZIP 선택, 취소 후 지연 응답 |
| 생성과 파일 변환 | [Worker 작업](../src/worker/jobs.js), [텍스처 생성](../src/core/generate.js), [재질 출력](../src/worker/brick-output.js) | Seed 재현성, 기존 파일 복원, PNG·ZIP 내용 |

## 생성기별 경계

| 대상 | 원본과 확인할 사항 |
|---|---|
| 벽돌 | [형태](../src/core/materials/brick.js)와 [맵](../src/core/materials/brick-maps.js)이 줄눈과 손상 위치를 공유한다. [형태 설정](../src/settings/brick.js) 변경 시 기존 Seed와 출력 자료를 비교한다. |
| 돌·콘크리트·타일 | [유형 정의](../src/settings/surface-material.js)에 설정과 버전이 있고 [전용 생성기](../src/core/materials/surface.js)가 영역별 마스크를 만든다. 핵심·고급 구분은 [표시 설정](../src/data/material-presentation.js)에서 확인한다. |
| 자유 조합 | [형태 소스와 맵](../src/core/materials/custom.js), [설정과 호환](../src/settings/custom-material.js)을 함께 확인한다. 텍스처와 소스 규칙을 공유하므로 기존 v4 파일의 재현성을 검사한다. |
| 패킹 | [재질 패킹](../src/settings/material-packing.js)은 Roughness를 사용할 수 있다. [텍스처 프리셋](../src/data/options.js)의 UE5 ORM은 G에 Height를 넣는다. [채널별 할당](USER_GUIDE.md#패킹-프리셋의-실제-할당)을 기준으로 PNG·ZIP을 대조한다. |

## 저장과 복원

재질 프로젝트는 현재 생성기의 `geometry`, `mapSettings`, `output`을 저장한다. 패킹과 ZIP 맵 목록은 `output`에 포함된다. 텍스처 프로젝트는 생성·출력 설정을 저장하지만 [텍스처 ZIP 목록](../src/ui/texture-output.jsx)은 컴포넌트 상태다. 두 도구 모두 표시 크기·비교 기준·편집 이력을 프로젝트에 넣지 않는다.

텍스처의 `project`는 누락된 설정을 기본값으로 채워 전체 복원하고 `preset`은 포함한 설정만 적용한다. [브라우저 프리셋](../src/settings/preset-storage.js)의 저장 키는 `nf_presets`다. 파일 구조 버전과 픽셀 생성 규칙을 독립적으로 관리한다. [텍스처 설정](SETTINGS_FORMAT.md) · [재질 포맷 v2](MATERIAL_PACKING.md#저장-형식-v2와-호환) · [자유 조합 파일](CUSTOM_MATERIAL.md#설정과-파일-계약)
