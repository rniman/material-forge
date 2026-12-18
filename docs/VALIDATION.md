# Material Forge 검증 현황

[개발 계획](ROADMAP.md) · [자동 검사 명령](DEVELOPMENT.md#검증-명령) · [UI 점검](UI_REVIEW.md) · [예제 파일](SHOWCASE.md)

## 출시 전 확인 절차

**2026-12-18 기준 판정** — Windows의 Chrome과 Edge에서 배포 HTML의 기본 제작·복원·출력 흐름을 통과했다. 확인한 범위에서 출시를 막는 오류는 발견되지 않았다. [브라우저별 실행 절차와 증거](../validation/browser-20261218/README.md) · [검사 결과 JSON](../validation/browser-20261218/report.json)

| 검증 대상 | 실제 결과 |
|---|---|
| 자동 검사 | Node.js 22.15.0에서 `npm test` 133개 통과 |
| 오프라인 제작 | 설치된 Chrome에서 `material_forge.html`, Edge에서 `noise_forge.html`을 직접 열었다. 네트워크를 차단한 임시 브라우저 컨텍스트 9건에서 외부 HTTP(S) 요청과 처리되지 않은 페이지 예외 각 0건 |
| 저장·호환 | 5개 재질과 텍스처의 저장 전후 설정·미리보기·출력 일치. 벽돌·자유 조합 v1의 기존 PNG 10장과 픽셀 일치. 텍스처 v3·v4와 자유 조합 v4의 v5 전환 및 실행 취소 확인 |
| PNG·ZIP | [ZIP 40개와 맵 PNG 244장](../validation/browser-20261218/zip-checks.json)의 크기·구성·채널 검사. 같은 설정으로 출력한 브라우저 간 ZIP 16쌍의 SHA-256 일치 |
| 취소·복구 | 96px 초안에서 256px 최종 결과 전환, 2048px ZIP 취소 후 이전 설정 재시도와 새 설정 출력, 작업 중 편집 확인. 잘못된 JSON·손상 저장소·모의 권한 오류·Worker 시작 실패에서 복구 |
| 키보드 | Chrome에서 1340·720·390·320px 너비로 두 도구의 Seed 오류 복구, JSON 저장, 내보내기 포커스, PNG 저장 확인. [UI 점검](UI_REVIEW.md) |
| 3D | RTX 3060 Ti와 D3D11에서 평면·구·조명·회전·반복 확인. Edge에서 WebGL 연결 손실 후 같은 화면 복구 및 브라우저 터치 이벤트 확인 |
| 엔진 | [Unity 6000.3.31f1의 GPU 비교](../validation/browser-20261218/README.md#unity-가져오기)에서 PNG 13장을 무압축으로 검사. 선형 데이터 맵의 RGBA와 Normal X·Y 일치 |

### 결과를 해석할 때 주의할 점

- [반복 경계 측정](../validation/browser-20261218/seams.json)과 2×2 보기에서 홀수 Scale의 Brick 패턴과 회전 Grid의 경계 혼합을 확인했다. 겹친 선이 보이면 Scale과 각도를 바꿔 출력 크기로 확인한다.
- Unity에서 Base Color의 sRGB 변환 오차는 최대 1/255였다. Normal의 X·Y로 다시 계산한 Z는 원본 B와 최대 17/255 차이가 났다.
- 실제 장치의 터치·화면 읽기 도구, 사용자의 다운로드 확인창과 저장소 정책, 다른 브라우저 엔진과 GPU, 플랫폼 압축 및 개별 게임 셰이더의 최종 외관은 검증 범위 밖이다.

새 배포본은 HTML 해시와 환경을 기록하고 [재현 순서](../validation/browser-20261218/README.md#실행별-결과와-재현-방법)에 따라 확인한다. 버전별 텍스처 사례는 [생성기 검사](TEXTURE_STABILIZATION.md#다음-단계-실제-사용-검사)를 따른다. 개발 서버에서의 이전 결과는 [UI 점검](UI_REVIEW.md#확인한-범위)에 따로 기록했다.

## 배포본에서 확인한 범위

아래는 출시 전 GPU 검사에 앞서 진행한 Showcase 촬영 기록이다.

[Showcase](SHOWCASE.md) 제작에 사용한 환경은 Windows, Chrome 159.0.8154.108, WebGL 소프트웨어 렌더러 SwiftShader다. 새 브라우저 컨텍스트에서 네트워크를 차단하고 로컬 `material_forge.html`을 열었다. 두 배포 HTML의 SHA-256은 아래와 같았다. 직접 실행한 파일은 기본 파일이다.

```text
95C60ED87A05BD1AB1F411C90BE7CFCB80706BFB6C00596B1601A2010EF56376
```

| 입력과 조작 | 관찰한 결과 |
|---|---|
| [재질 프로젝트 5종](SHOWCASE.md#재질-프로젝트-5종)을 저장하고 해당 카드에서 열어 다시 저장 | 다섯 JSON의 설정이 각각 원본과 일치했다. 구·반복 2·기본 조명을 다시 지정한 400px 캡처가 이 환경에서 처음 촬영한 PNG와 각각 일치했다. |
| 낡은 적벽돌, Seed 42, 출력 256px, 기본 5맵 ZIP | PNG 5개와 `project.json`, `manifest.json`을 확인했다. 프로젝트는 예제에서 출력 해상도만 256px로 바꾼 설정과 일치했다. [추출한 맵](SHOWCASE.md#벽돌-한-장에서-나온-맵-5종) |
| 벽돌 A/B 비교 중 분할선에 오른쪽 방향키 입력, 390×844에서 Enter로 내보내기 | 분할 위치가 50에서 51로 바뀌었다. 출력 이름에 포커스가 왔고 Base Color PNG 다운로드를 받아 너비 1024px를 확인했다. |
| 텍스처 프리셋 구름 농도·가는 균열·직물 짜임·물결 Normal | 각 프리셋을 적용하고 256px 계산 완료 후 캔버스를 확인했다. [결과](SHOWCASE.md#텍스처와-마스크) |
