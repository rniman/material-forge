# 텍스처 생성기 버전과 안정화 검사

이 문서는 텍스처·마스크 도구의 생성기 호환 정책과 버전별 검사 기록을 다룬다. 2026-09-20의 초기 측정과 이후 v5 변경을 구분한다. 배포 HTML과 재질·3D 확인 결과는 [검증 현황](VALIDATION.md)을 참조한다.

## 생성기 선택과 호환

2026-12-12부터 텍스처·마스크의 새 작업과 도움말 예제는 **v5 (`nf-v5`)**로 시작한다. **기본 설정 → 호환성 설정 → 생성기**에서 **안정화 v4 (`nf-v4-stable`)** 또는 **호환 v3 (`nf-v3-m0`)**로 바꿀 수 있으며 전환은 Undo로 되돌릴 수 있다. 전환하면 픽셀이 달라질 수 있다.

문서 구조 `formatVersion: 1`은 유지하고, 생성기 버전과 `settings.generatorMode`를 함께 저장한다. 기존 v3 JSON은 모드 필드가 없어도 호환 v3로 복원한다. 버전과 모드가 충돌하는 파일은 거부한다. 구형 `nf_presets` 항목을 적용·JSON 백업할 때는 모드가 없으면 legacy를 지정하며, 저장소 자체를 자동으로 다시 쓰지 않는다. 모드가 있는 새 프리셋은 그 모드를 유지한다. 내장 부분 프리셋은 현재 모드를 유지한다.

## v5 소스 수정 (2026-12-12)

텍스처·마스크와 Custom의 두 레이어에 공통 적용한다. v4의 파생 맵·필터·패킹 규칙은 유지한다. 기존 파일은 원래 모드로 복원하고, 사용자가 v5로 전환할 때 아래 결과가 바뀐다.

| 소스 | v5 계산 | 이전 버전에서 유지하는 동작 |
|---|---|---|
| Truchet | 셀 좌표와 Seed를 32비트 정수로 혼합한 `cellRandom`으로 방향 결정 | 기존 해시의 반환값이 0.5 미만이라 방향이 일정함 |
| Linear | 중심 기준으로 투영하고 투영 폭으로 정규화. Seamless는 축마다 부드러운 왕복 곡선을 적용 | 원점 기준 투영 후 잘라내므로 180°~270°에서 검은 마스크가 나올 수 있음 |
| Worley | 3×3 탐색 후 필요한 거리가 외부 셀까지의 최소 거리보다 크면 5×5의 바깥 고리도 검사 | 3×3으로 제한하여 Manhattan F2−F1 등에서 가까운 점을 놓칠 수 있음 |

[회귀 검사](../tests/source-corrections.test.mjs)는 Seed별 PNG와 미리보기, 0~360° 방향과 명암 반전, Worley 9×9 비교 계산 및 Seed 5·Scale 14·Manhattan F2−F1·fBm 끔·Seamless 켬의 경계 양쪽을 검사한다. v3·v4 PNG 해시와 Custom의 두 번째 레이어·캐시·ZIP 버전도 확인한다. 해당 설정의 2048px Height PNG에서 y=1856의 경계 전후 3픽셀씩은 v4에서 `139, 141, 142 | 120, 120, 120`, v5에서 `120, 120, 120 | 120, 120, 120`이었다. 별도로 경계 양쪽 UV ±10⁻⁶과 ±10⁻⁹에서 연속성을 검사했다.

저장소의 Custom v4 예제 4개를 복원한 뒤 다시 출력한 PNG 20개가 기존 파일과 바이트 단위로 일치했다. 아래 표와 과거 측정 기록은 v4 도입 시점 기준이다.

## 변경

| 항목 | 안정화 v4 | 호환 v3 |
|---|---|---|
| Packed 상수 | RGBA 모두 const0=0, const1=255. 반전 적용 | 기존 A=const0 → 255, const0 반전 무시 유지 |
| Packed 강도 0 | Normal·AO·Curvature 강도 0을 그대로 사용 | 기존 `||` 기본값 대체 유지 |
| Normal 성분 패킹 | 단일 Normal의 8비트 성분과 동일하게 양자화 | Float32 변환 후 내림 동작 유지 |
| Seamless Worley | 각 옥타브의 `ceil(scale × 0.5 × frequency)` 정수 셀 수로 좌표와 해시 주기를 일치시킴 | 비정수 좌표 주파수와 정수 해시 주기 혼용 유지 |
| Seamless 패턴·그라디언트 | 이동한 4개 복사본을 smoothstep 가중치로 혼합 | 원래 소스 그대로 |
| Normal·AO·Curvature·Edge | 256px 기준 UV 간격에서 높이를 샘플링 | 출력의 1픽셀 간격 기준 |
| Blur·Sharpen | 256px 기준 UV 범위. Blur는 분리형 고정 탭 커널 | 출력 픽셀 기준 기존 커널 |

UI·JSON에서 Normal Strength 0~20, AO Intensity 0~30, Curvature Strength 0~40을 허용한다. Normal 강도 0은 (127,127,255), AO 강도 0은 255, Curvature 강도 0은 127, Edge 강도 0은 0으로 출력한다. Packed 반전은 각 채널에 적용하며 일반 Normal의 Invert는 R/G만 반전한다.

Seamless 패턴 처리는 기하학적으로 새로운 타일 배치를 만드는 기능이 아니다. 홀수 Scale·회전·불규칙 소스는 겹친 무늬와 중간 회색을 만들 수 있다. 딱딱한 마스크 경계·Threshold가 만든 불연속도 남는다. 정수 UV 이동의 주기 일치와 시각적으로 자연스러운 반복은 다른 기준이다. 좌표 이동의 부동소수점 차이로 이진 마스크가 바뀌지 않도록 반복 UV를 10⁻¹² 단위로 정규화한다.

파생 맵·필터는 해상도 증가에 비례해 샘플 간격을 넓히며 탭 수는 유지한다. 고해상도 전체 픽셀을 평균내는 면적 필터가 아니므로 작은 결의 aliasing·96px 초안·비반복 가장자리에는 차이가 남을 수 있다. AO는 높이 기반 음영 추정치이며 물리적 AO를 보장하지 않는다.

## 재현 가능한 검사

```powershell
npm run examples
npm run build
npm test
npm run verify:stability
node tools/m0-baseline.mjs --modules --out validation/stability/legacy-regression
python tools/stability-verify.py
```

M0 명령은 기존 결과를 덮어쓰지 않는다. 재실행할 때에는 새 출력 디렉터리를 지정하고 비교 결과를 확인한다. Python 검사에는 Pillow가 필요하다. `verify:m3`는 과거 v3 진단용이며 새 모드 검사는 `verify:stability`를 사용한다.

- 자동 검사: 버전 복원·충돌 거부, Packed 상수/반전/0강도/Normal 바이트, 21개 소스의 유한성과 주기, 연속 소스의 경계 양쪽 값·미분, 캐시 모드 분리.
- 반복 측정: 21소스 × 5스케일 × 2각도 × 2옥타브 × 2lacunarity = 840조합. 내부·경계 밖 좌표의 UV 이동, 경계 인접 변화와 내부 변화를 기록한다. 첫·마지막 픽셀 동일성으로 판정하지 않는다.
- 해상도 측정: Seamless Perlin의 원본/Blur 2 × 256/512/1024/2048 × 5맵 = 40개. 같은 UV의 바이트 차이를 기록한다. 별도 회귀 검사에서 레이어 합성·Blur·Sharpen의 256/512px 일치를 확인한다.
- 기존 결과: M0 102개 출력의 RGBA 해시를 비교하며 알려진 v3 결함은 호환 모드에서 유지한다.
- 출력: Node Worker, PNG RGBA·크기, ZIP·설정 복원 및 별도 Python/Pillow 디코딩. 실제 브라우저 다운로드 검사는 아니다.

최종 통과 수·HTML 해시·측정 결과는 [보고서](../validation/stability/report.json), [자동 검사 로그](../validation/stability/unit-tests.tap), [반복](../validation/stability/seams.json), [해상도](../validation/stability/resolution.json), [v3 비교](../validation/stability/legacy-regression/comparison.json)에 기록한다.

이번 실행 결과: 자동 검사 **31개 통과**, 기존 출력 **102개 해시 일치**, 반복 측정 **840조합의 주기 오차 0**, 지정한 해상도 측정 **40개에서 같은 UV의 바이트 차이 0**. ZIP 내부 PNG 5개와 예제 PNG 5개를 Pillow로 독립 확인하고 예제 모음을 육안으로 확인했다. 이는 브라우저·엔진 실사용 검사가 아니다. v3 회귀 보고서의 실패 2건은 보존 대상인 기존 Packed const0 결함이며 예상 밖 실패는 없다. 문서의 로컬 링크·파일 존재도 확인했다.

새 JSX 범위는 2026-09-20 확인한 [HTML 컨벤션 초안](https://rniman.github.io/convention/coding/html/)을 참고해 기존 레이블 연결 Select와 설명 문단을 사용했다. 전체 컨벤션 채택·기존 JSX 일괄 정리·실제 키보드 검증을 완료한 것은 아니다.

## 다음 단계: 실제 사용 검사

아래는 반복해서 사용할 검사 절차다. 2026-12-18에 Chrome·Edge에서 수행한 범위와 입력값은 [브라우저별 기록](../validation/browser-20261218/README.md)에 정리했다. 텍스처 v3·v4의 v5 전환과 복원, 출력 비교, 일부 반복 조건을 확인했다. 실제 셰이더 교체와 플랫폼별 압축은 별도 확인이 필요하다.

| 순서 | 조작 | 확인할 결과 |
|---|---|---|
| 1 | 네트워크를 끄고 배포 HTML 열기 | 초기 생성·Worker·예제·도움말 동작, 외부 요청 불필요 |
| 2 | 디졸브 예제 → Seed/Scale 연속 조절 → Undo/Redo | 96→256 전환, 마지막 설정과 표시 일치, UI 응답 |
| 3 | 구형 JSON·Saved 프리셋 적용 → v4 전환 → 저장·다시 열기 | v3 자동 선택, 전환 이력, 모드·설정·픽셀 복원 |
| 4 | 잘못된 JSON·저장소 오류·Worker 오류 후 재시도 | 실패 안내, 기존 작업 보존, 재시도 가능 |
| 5 | Worley Scale 7.3/Lacunarity 2.2, Brick 홀수 Scale, 회전 Grid | 2×2 반복 확인, 경계 혼합 모양의 실용성 판단 |
| 6 | 일반·Packed·ZIP 256/1024/2048 출력 | 파일 크기·RGBA·선택 맵·설정, 출력 시작 시점의 상태 일치 |
| 7 | Packed RGBA 상수 0/1·반전·Normal 성분 확인 | Alpha 검사와 파일 바이트의 일치, Normal 단일 출력과 성분 일치 |
| 8 | 긴 출력 취소 → 다른 설정 출력 | 취소 상태 해제, 오래된 결과 미표시, 재출력 성공 |
| 9 | 좁은 창·Tab·Enter/Space·방향키·숫자 오류·패널 조절 | 잘림/겹침 없음, 포커스 보임, 키보드 조작 가능 |
| 10 | 실제 셰이더에서 같은 텍스처를 다른 출력 크기로 교체 | Normal 방향·데이터 색 공간·타일·작은 결·강도 수용 여부 |

브라우저에서 파일을 열어 본 결과와 엔진에 가져온 결과는 구분해 기록한다. Base Color·Roughness·재질 선택·3D는 [재질 제작](USER_GUIDE.md#재질-제작-화면-구성)에서 확인한다.
