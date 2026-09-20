# M1 기반 정비

기준: 2026-09-20. 상태: **구현·로컬 검사 완료, 브라우저 오프라인 실행 검증 대기**.

사용자의 M1 진행 요청에 따라 착수했다. M0의 함수 기준 자료는 확보됐지만 브라우저 UI·다운로드 확인은 미완료이며, 그 제한을 M1에서도 유지한다.

## 구현 범위

| 경로 | 역할 |
|---|---|
| `src/core/` | 난수·좌표·노이즈·패턴·Height, 합성·필터, 파생 맵·색상·패킹. DOM·React 의존성 없음 |
| `src/settings/` | 기존 기본값, UI 설정 → 생성 파라미터, 버전 있는 JSON 계약·검증 |
| `src/data/` | 내장 프리셋·색상 램프·선택 항목·기존 설명 문자열 |
| `src/ui/` | React 앱·공통 컨트롤·표시 테마·debounce 훅 |
| `src/output/png.js` | 브라우저 Canvas·다운로드 경계, 단일·Packed 출력과 파일명 |
| `src/main.jsx`, `src/index.html`, `src/styles.css` | 앱 시작점·문서 골격·공통 스타일 |
| `tools/build.mjs` | JSX 사전 변환, 의존성 번들, CSS·JS·라이선스 내장 |
| `noise_forge.html` | 기존 실행 경로를 유지하는 생성된 단일 배포물. 직접 편집하지 않음 |

React·ReactDOM 18.3.1, esbuild 0.28.2를 정확한 버전으로 지정하고 `package-lock.json`을 추가했다. 런타임 의존성은 HTML에 포함하며 CDN 및 브라우저 Babel을 제거했다. 생성물의 외부 JS/CSS 참조 없음과 classic script 문법은 자동 검사한다. **정적 의존성 제거를 실제 오프라인 실행 성공과 동일시하지 않는다.**

라이선스 전문은 [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)와 배포 HTML 주석에 포함한다. 개발 의존성을 처음 설치할 때는 네트워크가 필요하다. `npm ci` 후 빌드는 로컬 설치된 패키지를 사용하며, 배포 HTML 이용자는 Node·npm을 설치할 필요가 없다.

## 실행 명령

프로젝트 루트, Node.js 22 이상:

```powershell
npm ci
npm run build
npm test
npm run verify:m0 -- --out validation/m1/another-run
python tools/m0-inspect.py validation/m1/another-run
python tools/m0-verify.py validation/m1/another-run
node tools/m0-channel-check.mjs validation/m1/another-run/channel-checks.json --modules
```

마지막 두 명령은 Python/Pillow가 필요하다. 출력 폴더는 새 경로를 사용한다. `npm test`는 Node 내장 테스트 러너이며 실제 브라우저를 실행하지 않는다. `.cache/`의 테스트용 JSX 번들은 배포 대상이 아니다. 빌드는 타임스탬프 없이 동일 소스·lockfile·도구 버전에서 재현 가능하게 생성한다.

## 호환성

- 생성 수식·양자화·채널 처리·Seed 파생 규칙을 유지한다. 생성기 식별자는 `nf-v3-m0`다.
- `nf_presets`, 실행 파일명, `NoiseForgeFinal` 식별자와 기존 내장 프리셋의 부분 적용을 유지한다.
- 구형 HTML 원본은 [M0 원본](../validation/m0/source.html)에 정확한 바이트로 보존했다. M0 검증 도구의 기본 실행은 이 원본을 사용하고 `--modules`는 분리된 생성기를 사용한다.
- `tools/split-m1.py`는 최초 추출 기록이며 일반 빌드 명령이 아니다. 원본 해시와 `src/` 부재를 확인하고 실행하므로 완료된 작업에 다시 사용하지 않는다.
- [설정 포맷 v1](SETTINGS_FORMAT.md)은 함수로 구현·검사했으나 JSON 파일 UI·자동 저장소 변환은 도입하지 않았다.
- 기존 Packed `const0`, 강도 0의 Packed 차이, 일부 Seamless 제한은 유지한다. 수정은 알고리즘 변경으로 별도 기록한다.

## HTML 컨벤션 적용

2026-09-20 [HTML 기본 컨벤션](https://rniman.github.io/convention/coding/html/)의 본문과 상태를 확인했다. 상태는 **초안**이며, 문서의 필수·권장 표시는 채택 시 제안 강도다. 이 프로젝트는 참조 기준으로 사용하며 공통 채택 완료라고 기록하지 않는다.

- 새 HTML 골격에 doctype·주 UI 언어 en·UTF-8·viewport·title·noscript를 적용했다. 인코딩 선언을 첫 1024바이트 안에 둔다.
- 공통 Slider·Select·GroupedSelect·SeedInput에 고유 ID와 연결된 레이블을 적용했다. 제목 바로 아래의 Source Type, 프리셋 이름, RGBA 채널 선택은 기존 배치를 유지하기 위해 접근 가능한 이름을 지정했다. Texture Name에는 보이는 label을 연결했다.
- 토글·접기·패킹 반전을 기본 button으로 옮기고 `aria-checked`·`aria-expanded`·`aria-pressed`를 적용했다. 제출이 아닌 버튼은 `type="button"`, 공통 포커스는 `:focus-visible`을 사용한다. Canvas 설명과 main 영역을 추가했다.
- `.editorconfig`는 새 소스의 UTF-8·LF·들여쓰기 기준을 제공하고 `.gitattributes`는 빌드·기준 자료의 개행과 원본 바이트를 보존한다. 기존 생성 수식과 나머지 UI 전체를 재포맷하지 않았다. 생성물·외부 코드는 빌드 도구 형식을 유지한다.
- 미반영: 숫자 직접 입력, 화면 재배치, 좁은 창, 패널 리사이저의 키보드 조작, 전체 제목 계층, 오류·진행 알림. M2~M3 범위다. 자동 정적 렌더 검사는 실제 포커스·클릭·키보드 검증을 대체하지 않는다.

## 실제 검사 결과

- `npm run build`: 단일 HTML 생성, 372,813바이트. SHA-256 `97f6c46f9b093bc42663cc0513f60e5f21c9b2ecedb679e0669bb2e5a227fe73`.
- `npm test`: 8개 테스트 통과. [실행 기록](../validation/m1/unit-tests.tap)에 결과를 보존했다. 설정 전체 복원·부분 적용·형식/범위 오류·구형 프리셋 변환, 21개 소스의 2가지 반복 옵션, 빌드 재현성·의존성 포함·classic JS 문법, React 정적 렌더를 검사했다.
- PNG 출력 모듈은 **mock DOM**으로 파일명·크기·호출 픽셀·콜백을 검사했다. 실제 Canvas 인코딩이나 사용자 다운로드가 아니다.
- [M0 비교 기록](../validation/m1/regression-20260920/comparison.json): 102개 RGBA 해시 모두 일치, 누락 0개. [함수 검사](../validation/m1/regression-20260920/report.json)는 M0와 동일하게 274개 통과·기존 Packed 상수 결함 2개 실패. Height 20개와 경계 9개 사례의 측정값도 동일하다.
- [추가 채널 검사](../validation/m1/regression-20260920/channel-checks.json): 정상 의미 검사 3개 통과, 기존 강도 0 경계 사례 3개 실패. 기존 결함을 고치거나 숨긴 기준이 아니다.
- Python/Pillow로 새 PNG 102개의 크기·RGBA·원시 해시를 다시 확인했다. [이미지 검사 기록](../validation/m1/regression-20260920/inspection.json)에 결과를 남겼다.
- 현재 HTML은 번들로 바뀌었으므로 `m0-verify.py`의 `sourceMatchesReference=false`는 예상된 파일 차이다. 보관한 M0 원본의 해시는 유지되며 `pixelDifferences=[]`, `sameCheckResults=true`, `sameHeightAndSeamResults=true`를 확인했다.

## 검증의 한계

기존 브라우저 도구의 로컬 파일 URL 차단을 우회하지 않았다. 네트워크를 끈 파일 실행, 실제 Canvas PNG, 다운로드, localStorage 저장·복원, 화면과 키보드 조작은 미검증이다. M1을 전체 완료로 처리하려면 배포 HTML의 이 흐름을 실제 브라우저에서 확인해야 한다. 지원 브라우저와 최소 버전은 아직 확정하지 않았으며 esbuild의 ES2020 대상은 브라우저 호환성 보증이 아니다.

정적 빌드 방식의 참고 자료: [esbuild API](https://esbuild.github.io/api/). 이 문서의 실행·검사 결과는 프로젝트 로컬 도구 결과를 기준으로 기록한다.
