# Material Forge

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
4. Export에서 이름·해상도를 지정하고 PNG를 저장합니다.

현재 React 18, ReactDOM, Babel을 CDN에서 불러옵니다. 네트워크 연결이 필요하며 오프라인 실행은 보장하지 않습니다. 설치·빌드 명령은 아직 없습니다.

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
| 프리셋 | 내장 프리셋, localStorage 사용자 프리셋 |
| 내보내기 | 256·512·1024·2048px PNG, 단일·5개 맵 일괄·Packed 출력 |

## 알아둘 점

- 미리보기 계산은 256×256 고정입니다. ± 버튼은 표시 크기만 바꿉니다.
- 계산은 메인 스레드에서 실행되어 복잡한 설정·고해상도 출력 중 UI가 멈출 수 있습니다.
- 내장 프리셋은 일부 설정만 덮어씁니다. 독립적인 예제를 시작하려면 기존 작업을 저장하고 Reset All을 적용하세요.
- 사용자 프리셋은 브라우저 저장소에 의존합니다. 브라우저 변경·파일 이동·저장소 삭제 이후 유지된다고 보장할 수 없습니다.
- Export All Maps는 Height·Normal·AO·Curvature·Edge를 각각 다운로드합니다. ZIP 출력은 없습니다.
- Packed 미리보기는 Export Packed로 저장합니다. 일반 Export PNG는 일반 출력 설정을 사용합니다.
- Seamless가 모든 패턴·설정 조합의 연속성을 보장하지는 않습니다. 반복 미리보기로 확인하세요.
- Height의 RGBA 모드는 Seed별 결과를 채널에 넣는 기능이며 Channel Pack과 다릅니다.

## 문서

| 문서 | 역할 |
|---|---|
| [AGENTS.md](AGENTS.md) | 개발 원칙과 검증 기준 |
| [제품 범위](docs/PRODUCT_SCOPE.md) | 제품명, 재질 범위, 출력, 제외 항목 |
| [사용 가이드](docs/USER_GUIDE.md) | 기능 역할, 사용법, 예제, 출력 해석 |
| [개발 계획](docs/ROADMAP.md) | 개발 단계와 완료 기준 |
| [UI 점검](docs/UI_REVIEW.md) | 코드 기반 UI 진단과 개선 항목 |
| [기존 한국어 가이드](noise_forge_guide_kr.docx) | 기존 Word 참고 문서 |
| [기존 영어 가이드](noise_forge_guide.docx) | 기존 Word 참고 문서 |

기존 Word 문서는 이번 정리에서 내용 대조·갱신하지 않았습니다. 현재 동작은 HTML 코드와 Markdown 문서를 기준으로 확인합니다. 현재 폴더에는 `presets/`와 `Assets/Textures/Generated/`가 포함되어 있지 않습니다.

## 구조와 방향

현재 UI와 생성 로직은 `noise_forge.html`에 들어 있습니다. React, JavaScript 생성 알고리즘, Canvas 2D 출력을 사용합니다.

```text
Source → Height 생성 → 선택적 레이어 합성 → Levels → Filters
       → 출력 맵 / Color Ramp / 채널 패킹 → PNG
```

개발 소스는 역할별로 분리하고 배포는 단일 HTML을 유지할 계획입니다. 먼저 오프라인 실행·저장·반응성을 정비하고, 벽돌의 공통 마스크에서 일관된 재질 맵을 생성한 뒤 간단한 3D 확인과 돌·콘크리트로 확장합니다. 자유로운 다중 레이어 편집은 후속 범위입니다.
