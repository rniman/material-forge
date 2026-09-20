# M0 기준 자료

M0 시점 `noise_forge.html`의 순수 생성 함수를 Node.js에서 실행한 회귀 비교 자료다. M1 이후 당시 원본은 `source.html`에 정확한 바이트로 보존한다. 브라우저 UI, Canvas PNG 인코더, 실제 다운로드와 localStorage 동작을 검증한 자료는 아니다.

## 구성

- `cases.json`: 기본값을 포함한 대표 설정 5개와 해상도 목록. 앱에서 가져오는 프로젝트 JSON이 아니라 검증용 고정 설정이다.
- `reference/report.json`: 소스·설정 SHA-256, 실행 환경, 계산 시간, 출력별 원시 RGBA·PNG 해시, 값 범위·재현성·채널 검사와 경계 측정.
- `reference/*.png`: 함수 출력 RGBA를 별도 PNG 인코더로 저장한 기준 이미지. 생성기는 변경하지 않는다.
- `reference/contact-sheet.png`: 대표 설정별 맵 모음. RGBA·Packed의 알파 때문에 RGB가 가려지지 않도록 RGB만 표시한다.
- `reference/tiled-sheet.png`: 대표 설정과 경계 사례의 2×2 반복 이미지.
- `reference/inspection.json`: Pillow로 PNG를 다시 디코딩한 검증과 동일 UV 위치의 해상도별 차이.
- `channel-checks.json`: RGBA·Color Ramp 반전, Normal+H, 강도 0의 단일·Packed 차이 검사.
- `verification-20260919/`: 별도 프로세스 재생성 자료. 기준 102개와 픽셀 차이·누락 0개이며 기존 검사·경계 결과도 동일했다. `comparison.json`에 비교 결과를 보존한다.

## 실행

프로젝트 루트에서 Node.js와 Python/Pillow가 설치된 환경으로 실행한다. 현재 측정에 사용한 버전은 결과 문서에 기록한다. 앱 실행·빌드에 필요한 의존성을 도입하는 작업은 아니다.

```powershell
node tools/m0-baseline.mjs --out validation/m0/candidate
python tools/m0-inspect.py validation/m0/candidate
node tools/m0-channel-check.mjs validation/m0/candidate/channel-checks.json
python tools/m0-verify.py validation/m0/candidate
```

출력 폴더는 존재하지 않는 경로를 지정해야 한다. 기준 자료의 우발적 덮어쓰기를 막는다. `reference/report.json`이 있으면 새 결과에 `comparison.json`을 생성해 원시 RGBA 해시 차이와 누락을 기록한다. 기준 파일을 자동 갱신하지 않는다. 구조 개편으로 함수 위치가 달라지면 추출 경계가 실패하므로 검증 어댑터를 수정한다. 기존 기준 결과와 설정은 유지한다.

`--init`은 최초 고정 설정 생성에만 사용했으며, 설정 파일이 이미 있으면 실패한다. 코드의 `DEFAULTS`가 바뀌어도 기존 설정을 다시 생성하지 않는다. 알려진 결함 검사는 `knownIssue`로 표시하며 실패 수에 포함하지만 프로세스 실패 조건에서 제외한다. 새로운 검사 실패는 종료 코드 1이다. 알고리즘 변경으로 생긴 해시 차이는 `comparison.json`에서 별도로 확인한다.

`m0-verify.py`는 기준 파일을 읽기만 하며 출력 누락·중복, PNG 구조·파일 해시·픽셀 해시, 검사 수·요약 일치를 확인한다. 인자 없이 실행하면 기존 기준 자료만 검사한다. 새 결과 폴더를 지정하면 기준과 픽셀·검사·Height·경계 측정도 비교하며 불일치 시 실패한다. 회귀 판정에는 이 명령까지 실행한다. 이미 알려진 결함이 그대로 재현되는 것은 기준 일치이며 결함 해결이나 M0 전체 완료를 뜻하지 않는다.

M1부터 기본 명령은 보관 원본을 실행하고, `node tools/m0-baseline.mjs --modules --out 새경로`는 `src/`의 분리된 생성기를 실행한다. 채널 검사에도 `--modules`를 추가할 수 있다. M1에서 생성 스크립트는 기준 대비 픽셀 차이·출력 수 차이도 종료 코드에 반영하도록 보강했다. 기존 기록은 바꾸지 않았다. 현재 HTML의 파일 해시가 M0와 다른 것은 번들링으로 인한 예상된 차이이며 원본 자료 무결성과 생성 결과 비교를 따로 판단한다.

## 측정 범위

| 대상 | 해상도 | 검사 |
|---|---|---|
| 대표 설정 5개 Height | 256·512·1024·2048 | 값 범위·유한성, 재실행, PNG·해시, 계산 시간, 경계 주변 변화 |
| 대표 설정 5개 전체 맵 | 256 | Height·Normal·AO·Curvature·Edge·Color Ramp, 반전, RGBA, Packed |
| Perlin·레이어/필터 Normal·AO | 512·1024·2048 | 픽셀 단위 파생 처리의 해상도 영향 |
| 경계 추가 사례 | 256 | 소수 Scale·Lacunarity, 홀수 벽돌 행, 회전 Grid |

매 설정을 64px로 한 번 준비 실행한 뒤, 각 출력의 렌더 함수 호출을 같은 프로세스에서 두 번 측정한다. PNG 인코딩·해시·파일 저장 시간은 제외한다. 두 결과 해시가 같은지 확인한다. 이는 정밀 벤치마크나 브라우저 응답 시간 목표가 아니며 JIT·캐시·장치 부하 영향을 받는다.

반복 검사는 소스 샘플을 UV에서 1만큼 이동해 비교하고, 최종 Height의 경계 차이를 인접 차이와 함께 기록하며 타일 이미지를 확인한다. 첫/끝 픽셀 동일성을 요구하지 않는다. 일부 좌표와 설정만 검사하므로 모든 소스·회전·옥타브의 Seamless 지원을 보장하지 않는다.

## 브라우저에서 남은 확인 절차

브라우저 도구의 로컬 파일 URL 정책 때문에 이 세션에서는 실행하지 못했다. 우회 실행하지 않는다. 아래 절차는 실행 결과가 아닌 후속 점검 목록이다.

1. 브라우저명·버전·장치·창 크기를 기록하고 원본 HTML을 연다. CDN 로딩 성공과 초기 결과를 확인한다.
2. Reset All 후 `cases.json`의 값을 적용한다. 기본 256px 결과와 기준 이미지의 형태를 대조한다.
3. 4개 출력 해상도에서 Export PNG를 실행해 크기·RGBA·반전을 검사한다. Canvas 인코더 차이 때문에 PNG 파일 해시보다는 디코딩한 픽셀을 비교한다.
4. Export All Maps의 5개 파일, Color Ramp 사용 중 일괄 출력, Height RGBA 사용 중 일괄 출력을 확인한다. 브라우저의 다중 다운로드 제한과 오류도 기록한다.
5. Packed 미리보기 → Export Packed와 일반 Export PNG를 각각 실행해 실제 대상과 채널을 확인한다. `const0` 알파와 반전 결함의 재현 여부를 기록한다.
6. 고유 이름의 테스트 프리셋을 저장하고 새로고침 후 복원한다. 기존 사용자 프리셋을 덮어쓰지 않는다. 저장 실패 안내와 기본·좁은 창·키보드 조작도 확인한다.

브라우저 실행이 끝날 때까지 M0 전체 상태는 **검증 대기**로 유지한다. M1의 코드 분리·오프라인 빌드는 이 자료 확보 작업에 포함하지 않는다.
