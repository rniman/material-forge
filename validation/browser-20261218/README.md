# 배포 HTML 브라우저 검증 · 2026-12-18

[검증 현황](../../docs/VALIDATION.md) · [브라우저별 결과와 다운로드 이름](report.json) · [ZIP과 맵 해시](zip-checks.json) · [반복 경계 측정](seams.json) · [Unity GPU 비교](unity-linear.txt)

## 판정

아래에서 실행한 Windows Chrome·Edge 범위에서는 출시를 막는 오류가 재현되지 않았다. 두 브라우저에서 같은 설정으로 만든 ZIP 16쌍은 **파일 전체의 SHA-256이 일치**했다. 회전 Grid·홀수 Scale의 Brick은 반복 시 선이 겹칠 수 있다. Unity에서 Normal의 Z를 복원한 값은 PNG의 B와 차이가 있었다.

## 환경과 방법

- Windows 10.0.26300, Chrome 159.0.8154.108, Edge 159.0.4402.55, NVIDIA GeForce RTX 3060 Ti, ANGLE D3D11.
- Playwright 1.62.1로 설치된 브라우저를 헤드리스로 실행했다. 브라우저 컨텍스트를 오프라인으로 설정한 뒤 Chrome은 [기본 파일](../../material_forge.html), Edge는 [이전 이름의 파일](../../noise_forge.html)을 로컬 파일 경로로 열었다. 두 파일의 SHA-256은 `95c60ed87a05bd1ab1f411c90be7cfcb80706bfb6c00596b1601a2010ef56376`이다.
- 각 검사에 격리된 임시 프로필을 사용했다. 페이지에서 `navigator.onLine`이 false임을 확인했다. 최종 실행 9건에서 페이지의 HTTP(S) 요청과 처리되지 않은 페이지 예외는 각각 0건이었다. OS 전체의 네트워크 설정은 유지했다.
- 다운로드 128건 중 ZIP 40개의 CRC·구성 파일·맵 이름·크기·Seed를 확인하고 내장 PNG 244장을 Pillow로 디코딩했다. `mapChannelsSha256`은 디코딩한 8비트 채널을 R 전체, G 전체, B 전체, A 전체 순으로 이어 계산했다. `zipSha256`은 압축 파일 자체의 해시다.
- 아래 표의 이름은 [결과 파일](report.json)의 `suite`와 같다. 이 자료는 검증 시점의 기록이다. `npm test`는 브라우저와 Unity를 실행하지 않는다.

## 실행별 결과와 재현 방법

| 검사 | 입력과 조작 | 결과 |
|---|---|---|
| materials · 두 브라우저 | [예제 5종](../../docs/SHOWCASE.md#재질-프로젝트-5종)을 연다. 벽돌은 [Seed 137·손상 0.4](brick-project.json)로 바꾼다. 출력 256px, Packed 포함 6맵으로 저장한 뒤 탭을 닫고 새 탭에서 복원한다. | 다섯 프로젝트 각각 저장 전후 JSON·2D 미리보기·ZIP 맵 픽셀이 일치했다. 단일 Base Color와 ZIP의 같은 맵도 일치했다. |
| materials · 두 브라우저 | 2×2 보기와 3D 평면·구, 반복 2를 선택한다. 벽돌은 드래그, Home·방향키, 조명 좌우 67°도 적용한다. | 재질별 평면과 구 이미지가 서로 달랐고 같은 구도의 브라우저 간 캡처 해시는 일치했다. 회전과 조명에 따라 그림이 바뀌었다. [구 캡처](brick-gpu.png) |
| texture · 두 브라우저 | [가는 균열 변형](texture-project.json)을 256px로 저장한다. 7맵을 체크하고 ZIP 출력 후 탭을 새로 열어 복원한다. ZIP 목록을 다시 선택하고 256·1024·2048px로 출력한다. | 복원 전후 256px 설정·미리보기·7맵이 일치했다. ZIP 체크 목록은 텍스처 프로젝트에 저장되지 않았다. 디졸브 예제에서 Seed와 Scale 변경 후 Undo·Redo로 양쪽 결과를 재현했다. |
| stress · Chrome | 벽돌 슬라이더를 연속 드래그해 8열로 바꾼 뒤 Undo·Redo와 복원을 비교한다. A/B에서 Seed 987인 B를 만들고 A를 보며 JSON과 ZIP을 저장한다. | 96px 초안 후 256px 결과가 복원과 일치했다. 저장된 두 파일의 Seed는 B의 987이었다. ZIP의 `project.json`을 열어 재출력한 맵도 같았다. |
| stress · Chrome | 디졸브 노이즈 4채널에서 A만 보며 출력한다. 프리셋 JSON을 저장한 뒤 이름과 해상도를 바꿔 다시 연다. 별도로 Seed 712로 2048px ZIP을 시작하고 713으로 편집한다. | RGBA 각 채널이 Seed 42·1042·2042·3042의 개별 Height와 일치했다. 프리셋은 바꾼 이름·512px를 유지했다. ZIP은 712, 다음 저장은 713이었다. |
| cancel · Edge | Seed 101의 2048px 벽돌 ZIP을 취소하고 102·256px로 바꾼다. **이전 출력 재시도** 후 새 ZIP을 저장한다. 텍스처도 2048px 취소 후 256px로 출력한다. | 취소한 작업은 다운로드를 만들지 않았다. 재시도는 101·2048px, 새 출력은 102·256px였다. 텍스처 새 출력도 256px였다. |
| compat · Edge | [벽돌 v1](../m4-output/project.json)과 [자유 조합 v1·형태 v4](../custom-material/project.json)를 열고 v2로 저장한다. Truchet Seed 527·Scale 8의 텍스처 v3와 v4를 각각 복원한다. | 재질 두 종류의 기본 ORM과 기존 5맵씩 총 10장 픽셀 일치를 확인했다. 텍스처 두 버전은 저장 후 다시 열어도 같았고 v5에서 무늬가 달라졌다. 세 소스 버전 전환을 취소해 원래 결과로 돌아왔다. |
| compat · Edge | 모드 없는 브라우저 프리셋, 손상된 저장소, 두 도구에서 손상 JSON·지원하지 않는 버전·1MiB 초과 입력을 확인한다. | 구형 항목은 v3로 적용됐고 새 이름으로 저장 후 탭을 다시 열어 복원했다. 손상된 저장소는 덮어쓰지 않았고 거부된 파일은 현재 미리보기를 바꾸지 않았다. |
| keys · Chrome | 1340×844, 720×844, 390×844, 320×640에서 두 도구를 각각 사용한다. Tab과 Shift+Tab으로 이동해 Seed 4.5를 거부하는지 보고 Esc로 복원한다. 827을 입력하고 JSON 저장 후 내보내기에서 Home으로 256px를 선택한다. | 8개 경로에서 출력 이름에 포커스가 왔다. 각 JSON·PNG에 Seed 827이 반영됐고 같은 도구의 네 크기에서 PNG 픽셀이 일치했다. 페이지 가로 넘침이 없었다. [320px 화면](keyboard-320.png) |
| recovery · Edge | WebGL 연결을 강제로 잃고 복구한 뒤 브라우저 터치 이벤트를 입력한다. 별도 탭에서 Worker 시작과 저장소 접근 실패를 모의한다. | 복구된 3D 이미지가 원본과 일치했고 터치 입력으로 회전했다. Worker 차단을 풀고 재시도해 생성했다. 저장소 오류 안내 후 JSON 백업을 받았다. 실제 터치 기기나 OS 권한 변경은 사용하지 않았다. |

## 채널과 반복 경계

- 재질 ORM은 AO·Roughness·0·255, HDRP는 0·AO·0·반전 Roughness를 대조했다. HDRP 단일 Packed PNG와 ZIP 파일의 픽셀도 같았다.
- 텍스처에서는 Normal+H, Unity Mask, UE5 ORM, HN-AO-CV, 상수와 채널별 반전을 확인했다. **일반 맵 반전과 Packed 채널 반전은 독립적**이다. 일반 반전이 켜진 예제에서 Normal의 R·G를 되돌려 비교하고, 높이·차폐·곡률의 실수 반전과 8비트 변환 순서에는 1단계까지 허용했다. 채널 A를 검사한 상태에서도 PNG에 전체 RGBA가 남았다.
- [경계 수치](seams.json)는 각 맵 R 채널의 좌우·상하 경계에서 1차 차분과 2차 차분의 절댓값 평균을 바로 안쪽의 같은 지표와 비교한다. 각 배열의 순서는 경계 변화량, 안쪽 변화량, 경계 기울기 변화량, 안쪽 기울기 변화량이다. `medium`은 같은 벽돌의 512px 결과다. 단일 임계값으로 모든 패턴을 판정하지 않았다.
- Edge에서 Seed 51·Seamless로 Worley(Scale 7.3, Lacunarity 2.2, Octaves 5), [Brick 패턴](brick-pattern.png)(Scale 5), [Grid](grid.png)(Scale 7.5, 37°)를 2×2로 보고 256·1024px 출력을 비교했다. 후자 두 경우에는 회색 선이 겹쳐 보인다. 줄눈이나 격자의 선명도가 중요하면 스케일·회전을 바꿔 재확인한다.

## Unity 가져오기

임시 Unity 6000.3.31f1 프로젝트에서 Linear 색 공간, 무압축, 밉맵 해제, Point 샘플링으로 벽돌 256·512px 각각 6장과 256px HDRP Packed 1장을 가져왔다. GPU 셰이더로 원래 해상도에 그린 뒤 픽셀을 읽었다. [13개 결과](unity-linear.txt)

- Base Color는 sRGB로 가져왔다. 선형 변환 후 기대값과의 최대 차이는 8비트 기준 1이었다.
- Height·Roughness·AO·ORM·HDRP는 선형 데이터로 가져왔다. 알파를 포함한 최대 차이는 0이었다.
- Normal Map은 녹색 반전을 끄고 Unity의 `UnpackNormal`로 읽었다. `maxDiff`는 이 경우 X·Y 성분만 비교하며 둘 다 차이가 0이었다. X·Y로 복원한 Z와 원본 B의 최대 차이(`reconstructedZ`)는 두 크기에서 모두 17이었다. 원본 PNG와 엔진의 재구성 결과를 구분한다.

이 결과는 해당 설정의 텍스처 가져오기와 샘플링에 한정한다. 실제 HDRP Lit·URP·Unreal 셰이더의 최종 외관, 플랫폼별 압축, 다른 GPU·브라우저 엔진, 실기기 터치와 화면 읽기 도구는 별도 확인이 필요하다.
