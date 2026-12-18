# Material Forge

**Procedural Texture & Material Tool**

[v1.0.0 다운로드](https://github.com/rniman/material-forge/releases/tag/v1.0.0) · [릴리스 노트](docs/releases/v1.0.0.md) · [변경 이력](CHANGELOG.md)

게임과 셰이더에 쓸 재질과 마스크를 브라우저에서 만듭니다. 벽돌의 줄눈이나 타일의 거칠기를 바꾸고, 3D로 표면을 확인한 뒤 같은 무늬에서 생성한 맵 5종을 PNG로 내보낼 수 있습니다.

**[실행 파일 받기](material_forge.html)** · [빠른 시작](#빠른-시작) · [Showcase와 예제 파일](docs/SHOWCASE.md) · [사용 가이드](docs/USER_GUIDE.md) · [개발 안내](docs/DEVELOPMENT.md)

| 벽돌 | 돌 | 콘크리트 | 타일 | 자유 조합 |
|:---:|:---:|:---:|:---:|:---:|
| ![낡은 적벽돌](docs/images/showcase/brick.png) | ![밝은 석회암 판석](docs/images/showcase/stone.png) | ![노출 골재](docs/images/showcase/concrete.png) | ![청록 유광 모자이크](docs/images/showcase/tile.png) | ![보랏빛 Domain Warp](docs/images/showcase/custom.png) |

앱에서 Seed 42로 만든 다섯 재질을 같은 조명 아래 구에 입혔습니다. [예제 프로젝트](docs/SHOWCASE.md#재질-프로젝트-5종)를 열면 각 재질의 설정을 직접 바꿔 볼 수 있습니다.

## 빠른 시작

1. **[material_forge.html](material_forge.html)** 하나를 내려받아 브라우저로 엽니다. GitHub에서는 파일 화면의 **Download raw file**을 누르세요. 실행에 Node.js나 npm은 필요 없습니다.
2. **재질 제작 → 재질 조절**에서 **타일 → 청록 유광 모자이크**를 선택합니다. 창 너비가 720px 이하면 상단 **설정**에서 조절한 뒤 **미리보기**로 돌아옵니다.
3. **3D 재질**을 누르고 미리보기 아래 **3D 형태·조명·반복**을 펼칩니다. 형태는 **Sphere (구)**, 반복 횟수는 **2**로 설정하고 구를 드래그해 반사광을 확인합니다.
4. **2D 맵**으로 돌아와 **Normal → 현재 맵 PNG**를 누르면 노멀 맵 한 장을 받습니다. 여러 맵은 **내보내기**에서 해상도와 맵을 고른 뒤 **선택 맵 ZIP 저장**을 누릅니다.

![청록 유광 모자이크의 타일 수와 줄눈 폭을 조절하고 3D 구에서 반사를 확인하는 화면](docs/images/showcase/workspace.png)

**나중에 이어서 작업하려면** 상단 **저장**으로 프로젝트 JSON을 받으세요. 저장은 현재 재질 또는 도구에만 적용됩니다. 같은 재질 카드를 선택한 뒤 **열기**로 복원할 수 있습니다. 조명과 회전은 저장되지 않습니다.

## 무엇을 만들 수 있나요?

| 작업 | 주요 기능 |
|---|---|
| **[재질 제작](docs/USER_GUIDE.md#재질-제작-화면-구성)** | 전용 재질 4종과 프리셋 8개, 자유 조합, 2×2 반복 확인, 평면·구 미리보기, [A/B 비교](docs/SHOWCASE.md#두-벽돌-비교하기) |
| **[텍스처·마스크 도구](docs/USER_GUIDE.md#텍스처마스크-도구-기본-흐름)** | 노이즈·패턴·그라디언트 21종, 두 레이어와 합성 모드 8종, 필터·Color Ramp·Curvature·Edge, RGBA 채널 검사 |

| 구름 농도 | 가는 균열 | 직물 짜임 | 물결 Normal |
|:---:|:---:|:---:|:---:|
| ![휘어진 흑백 구름 무늬](docs/images/showcase/cloud.png) | ![검은 바탕 위의 밝은 셀 경계](docs/images/showcase/cracks.png) | ![가로세로로 교차하는 실](docs/images/showcase/weave.png) | ![잔물결 방향을 담은 노멀 맵](docs/images/showcase/ripple.png) |

[텍스처 프리셋 9종](docs/USER_GUIDE.md#텍스처마스크-내장-프리셋) 중 네 가지입니다. 노이즈를 색상·거칠기까지 갖춘 재질로 만들 때는 **재질 제작 → 자유 조합**에서 시작하세요. 두 도구 사이에 설정이나 맵을 직접 전송할 수 없습니다.

## 맵과 출력

- [**재질 맵 5종**](docs/SHOWCASE.md#벽돌-한-장에서-나온-맵-5종)은 Base Color, Height, Normal, Roughness, AO입니다. 불투명 비금속 표면을 다루며 AO는 높이에서 추정합니다.
- [**채널 패킹**](docs/MATERIAL_PACKING.md)으로 ORM, Unity HDRP Mask Map 또는 사용자 지정 RGBA를 출력합니다. 재질의 Metallic은 0입니다.
- **PNG와 ZIP**은 256·512·1024·2048px를 지원합니다. ZIP에는 선택한 PNG와 `project.json`, `manifest.json`이 들어갑니다. 256px 미리보기의 확대율과 3D 조명은 출력에 영향을 주지 않습니다.

## 기존 Noise Forge 사용자

이번 배포에는 내용이 같은 [noise_forge.html](noise_forge.html)도 포함합니다. 파일 경로가 바뀌면 브라우저에 저장한 프리셋이 보이지 않을 수 있습니다. 기존 파일의 **텍스처·마스크 도구 → 프리셋**에서 먼저 JSON으로 백업하세요. [생성기 버전과 이전 파일 호환](docs/TEXTURE_STABILIZATION.md)

## 개발과 문서

Node.js 22 이상에서 `npm ci` → `npm run build` → `npm test` 순으로 실행합니다. 개발 원본은 [src/](src/), 기본 배포 파일은 [material_forge.html](material_forge.html)입니다.

배포용 ZIP과 SHA-256 목록은 `npm run release:prepare`로 생성합니다. [릴리스 준비 절차](docs/DEVELOPMENT.md#릴리스-준비)를 참고하세요.

[소스 구조](docs/ARCHITECTURE.md) · [검증 명령](docs/DEVELOPMENT.md#검증-명령) · [검증 현황](docs/VALIDATION.md) · [제품 범위](docs/PRODUCT_SCOPE.md) · [개발 계획](docs/ROADMAP.md) · [전체 문서](docs/DEVELOPMENT.md#문서-목록)

## 라이선스

Copyright (c) 2026 rniman · [MIT License](LICENSE) · [외부 라이브러리 고지](THIRD_PARTY_NOTICES.md)
