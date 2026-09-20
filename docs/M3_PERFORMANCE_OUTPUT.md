# M3 성능·출력·안내

기준: 2026-09-20. **구현·Node 검사 완료, 실제 브라우저 검증 대기**다. 사용자 진행 요청에 따라 M0~M2의 미검증 항목을 유지한 채 진행했다. 재질 생성·3D·Roughness 생성은 추가하지 않았다.

## 변경

### 생성과 취소

- 생성·파생 맵 계산·PNG 인코딩·ZIP 묶기를 Worker에서 실행한다. 미리보기와 출력은 서로 다른 Worker를 사용한다.
- Worker 코드는 빌드에서 문자열로 HTML 안에 넣고 Blob URL로 시작한다. 별도 파일·서버·CDN은 요구하지 않는다. 실제 file:// 브라우저 실행과 오프라인 검증은 아직 하지 않았다.
- 새 미리보기 요청은 진행 중인 이전 Worker를 종료하며 요청 ID가 다른 응답을 무시한다. 이전 이미지가 남아 있는 동안에는 이전 결과임을 표시한다.
- 슬라이더 드래그·방향키 연속 조작 중에는 60ms 대기 후 96px 초안, 종료 후에는 100ms 대기 후 256px 정밀 미리보기를 요청한다. 빠르게 움직이면 중간 계산은 생략된다. 이름·출력 해상도 변경은 미리보기를 다시 계산하지 않는다.
- 취소는 Worker 종료 방식이다. 진행 중 작업과 그 Worker의 캐시를 버리며 재시도 때 다시 만든다. 완료되어 대기 중인 Worker는 유지한다.
- Worker 시작·실행·메시지 오류 및 5분 요청 제한 시간 초과 시 실패를 표시한다. 메인 스레드 동기 계산으로 자동 전환하지 않는다. 출력 해상도·AO Radius·Octaves를 낮춰 재시도할 수 있다.
- 진행률은 맵 계산·PNG 인코딩·ZIP 완료 **단계 수**다. 한 맵 내부의 행별 진척도나 남은 시간을 추정하지 않는다.

### 캐시와 재현성

각 Worker가 독립적인 최대 64MiB LRU 캐시를 가진다. Height 키는 소스·Seed·레이어·Levels·필터·Seamless·해상도를 포함하고 출력 선택·이름과 독립적이다. 파생 맵은 Height 키와 종류·해당 강도/반경을 포함한다. 최종 RGBA도 캐시한다. 제한을 넘는 개별 항목은 저장하지 않는다. 캐시 제한은 작업 전체의 최대 메모리 사용량이 아니다.

Worker는 미리보기 RGBA의 사본을 전송해 캐시 배열이 detach되지 않도록 한다. 생성 수식과 `nf-v3-m0` 버전을 유지한다. Packed의 기존 기본 강도 대체 동작도 별도 유효 키로 보존한다. PNG 인코더 변경으로 PNG 파일 바이트·압축 크기는 M0와 달라질 수 있으나 RGBA 데이터는 동일해야 한다.

### 출력

- 단일 일반 PNG·Packed PNG와 선택 맵 ZIP을 제공한다. 기존 5개 개별 다운로드 버튼은 선택 ZIP 버튼으로 바꿨다.
- 선택 가능한 맵은 Height, Normal, AO, Curvature, Edge, Color Ramp, Packed다. Color Ramp는 선택한 Ramp를 사용하며 Packed는 채널 할당·채널별 반전을 사용한다.
- ZIP은 PNG들, 전체 설정 `project.json`, 출력 목록·해상도·채널 모드·반전·패킹 설명을 담은 `manifest.json`을 포함한다.
- 출력 시작 시 설정 스냅샷을 고정한다. 이후 UI 설정을 바꿔도 진행 중인 파일은 바뀌지 않는다. 완료 전 취소하면 다운로드를 요청하지 않는다.
- 파일명은 UI와 출력에서 공통 함수를 사용한다. 예: `brick_height_1024x1024_s42.png`, `brick_1024x1024_s42.zip`. 이름이 비어 있으면 `material-forge`를 쓰며 경로·금지 문자와 긴 접두사는 정리한다. 기존 PNG 이름 형식과 다르며 프로젝트 설정 자체의 이름은 그대로 저장한다.
- PNG는 8비트 RGBA, fflate 0.8.2의 zlib 압축을 사용한다. ZIP은 이미 압축된 PNG를 다시 압축하지 않는 저장 방식이다. 고해상도 다중 맵 출력은 캐시 외에 PNG·ZIP 작업 버퍼를 사용해 메모리가 증가한다.
- 다운로드 요청 성공을 디스크 저장 완료로 표현하지 않는다. 브라우저 다운로드 차단·디스크 저장 여부는 직접 확인해야 한다.

### 안내와 예제

- 디졸브·용암·얼음 균열·벽돌·돌 표면 예제 5개를 전체 프로젝트 설정으로 제공한다. 적용은 하나의 Undo 단계이며 기존 내장 프리셋의 부분 적용과 구분한다.
- 설명·조절값·제작 순서·한계와 이미지가 `src/data/examples.js`를 기준으로 연결된다. `npm run examples`가 96px 내장 썸네일, 256px 예제 PNG와 프로젝트 JSON을 생성한다. 설정이 바뀐 뒤 썸네일 갱신을 잊으면 테스트가 실패한다.
- 역할 → 주요 값 → 변화 방향 → 예시 → 한계 순의 도움말을 제공한다. RGBA 개별 채널을 불투명 회색조로 검사할 수 있으며 검사 보기는 실제 출력에 적용하지 않는다.
- 패킹 프리셋의 실제 채널 구성과 Height≠Roughness/Smoothness, 알려진 const0 제한을 표시한다.
- [Unreal Engine 공식 Material Inputs](https://dev.epicgames.com/documentation/unreal-engine/material-inputs-in-unreal-engine)의 조회 당시 5.8 문서와 [Unity HDRP 17.0 문서 경로](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/Mask-Map-and-Detail-Map.html)의 실제 17.0.4 내용을 2026-09-20 확인했다. Unity의 채널 할당과 sRGB/Default 임포트 안내를 버전과 함께 명시했다. 엔진 실행·셰이더 호환성 검증은 아니다.

## 명령과 구조

```powershell
npm run examples
npm run build
npm test
npm run verify:m3
python tools/m3-verify.py
```

예제 설정을 바꾸지 않았다면 examples 명령은 생략할 수 있다. `verify:m3`는 반복 경계·해상도 자료와 샘플 ZIP을 생성하는 별도 Node 검사다. Python 검사는 Pillow를 사용하며 최신 `npm test`를 직접 실행해 `validation/m3/unit-tests.tap`에 기록한다. 이전 로그를 따로 준비할 필요가 없다. 브라우저 테스트 명령이 아니다.

| 경로 | 역할 |
|---|---|
| `src/worker/entry.js`, `jobs.js`, `client.js` | 작업 프로토콜·계산/출력·취소/오류 |
| `src/core/cache.js`, `cached-renderer.js` | 바이트 제한 캐시와 순수 렌더 연결 |
| `src/output/png-bytes.js`, `download.js`, `names.js` | PNG 바이트·브라우저 다운로드·파일명 |
| `src/ui/worker-preview.js`, `guide.jsx` | 요청 수명·예제·도움말 |
| `src/data/examples.js`, `guidance.js`, `example-thumbnails.js` | 예제·안내·생성된 내장 이미지 |
| `tools/examples.mjs`, `m3-inspect.mjs` | 예제 자료 및 알고리즘 진단 생성 |

fflate는 정확한 버전을 lockfile에 고정하고 라이선스를 HTML 및 THIRD_PARTY_NOTICES에 포함했다. 생성기 단독 API는 기존 호출도 유지한다. 기존 Canvas PNG 도우미는 이전 검사·호환용으로 남아 있으나 앱의 출력은 Worker PNG 바이트 경로를 사용한다.

## 실제 검증

`npm test`: **23개 통과**. [최종 로그](../validation/m3/unit-tests.tap), [산출물 보고서](../validation/m3/report.json).

- 빌드 재현성, 내장 Worker 문법·외부 import 부재, 라이선스, SSR 레이블·버튼·채널·예제 마크업.
- M0 설정 5종×5맵의 256px 해시 유지. 21개 소스에서 합성·필터·RGBA·반전·파생 맵·Packed의 캐시 유무 결과 일치.
- Height 재사용, 설정·해상도·강도 키와 바이트 제한·퇴거 정책.
- 실제 **Node worker_threads**에서 빌드된 Worker 코드 실행, 결과 전송 이후 캐시 보존, 무거운 출력 취소·재시도, Worker 오류. 가짜 Worker에서는 늦은 응답·시간 초과·시작 실패를 별도로 검사했다. 실제 브라우저 Worker 검증은 아니다.
- ZIP 선택 맵 7개·프로젝트·manifest, 원본 RGBA·반전 일치와 결정적인 ZIP 바이트. 256/512/1024/2048px PNG 크기·RGBA·Alpha를 Node zlib로 독립 해제해 비교했다.
- 예제 설정·썸네일·프로젝트 JSON·256px 이미지 일치, 채널 검사 시 원본 보존.
- [샘플 ZIP](../validation/m3/sample-output.zip)을 Python zipfile CRC와 Pillow로 독립 확인: 5개 PNG 256px RGBA 및 프로젝트 JSON 통과.
- [예제 이미지 모음](../validation/m3/examples-gallery.png)을 직접 확인했다. 벽돌 줄눈·표면 변화, 디졸브 연속 마스크, 얼음 균열 선, 용암 흐름, 돌의 셀·표면이 구분된다. 이는 생성 이미지 확인이며 앱 화면 검증은 아니다.

### 반복 경계·해상도 진단

[반복 경계 자료](../validation/m3/seams.json)는 21종 × Scale 6/7 × 회전 0/33° × Octaves 1/4 × Lacunarity 2/2.2 = **336조합**이다. 축별 33개 비격자 지점에서 UV 주기, 경계 이웃 차이와 내부 이웃 차이를 기록했다. 줄눈이 경계 오차를 가리는 것을 피하려고 경계에서 떨어진 좌표도 UV+1과 비교했다. 첫·끝 픽셀 동일성만으로 판정하지 않는다. 이 유한 표본 검사는 모든 설정의 Seamless 보증이 아니다.

- Perlin·Value·Domain Warp는 이번 표본의 주기 차이가 수치 오차 수준이었다.
- Worley, 홀수 Scale의 Brick 및 여러 패턴·회전·그라디언트에서 주기 불일치를 관찰했다. UI에서 해당 위험을 안내한다. 이 단계에서 소스 수식을 바꾸지 않았다.

[해상도 자료](../validation/m3/resolution.json)는 Perlin 고정 설정의 필터 꺼짐/Blur 2px, 256/512/1024/2048px, Height/Normal/AO 24개를 실제 계산했다. 같은 UV 위치를 비교한 256→2048의 채널 평균 차이는 필터 꺼짐에서 Height 0, Normal 약 17.06, AO 약 19.92(0~255 기준)였다. Blur 2px에서도 해상도 차이를 관찰했다. 기존 픽셀 기반 강도를 유지하며 자동 보정하지 않는다는 한계를 안내한다. 실행 시간은 순수 Node 캐시 렌더 측정이며 브라우저 성능 수치가 아니다.

## M3 이후 오류 처리 보완

안정화 전 코드 점검에서 드래그 값을 시작 값으로 되돌렸을 때 Undo/Redo 이력이 소실되는 문제, 다운로드 준비 실패 시 Blob URL이 남는 문제, Worker 진행 콜백 예외로 요청이 대기하는 문제를 수정했다. 순변경 없는 드래그는 시작 이력을 복구하고, JSON·PNG·ZIP은 공통 다운로드 정리를 사용하며, 콜백 예외는 요청 실패와 Worker 정리로 처리한다.

이때 회귀 검사 3개를 추가해 자동 검사 26개를 통과했다. `tools/m3-verify.py`는 최신 테스트 결과에서 통과 수를 계산하고 검사 전후 HTML이 같은지 확인하도록 보완했다. [검사 로그](../validation/m3/unit-tests.tap)와 [산출물 보고서](../validation/m3/report.json)는 해당 점검 기록이며, 이후 생성기 변경·최신 검사·남은 실사용 절차는 [텍스처 안정화](TEXTURE_STABILIZATION.md)를 기준으로 한다.

## 남은 확인과 제한

이 대화에서 앞서 확인한 HTML 컨벤션은 2026-09-20 기준 초안이다. 신규 details·fieldset·legend·label·progress·상태·오류와 키보드로 접근 가능한 버튼에 적용했으며 기존 전체 포맷은 유지했다. 실제 브라우저의 포커스·가독성·좁은 창은 미검증이다.

기존 로컬 파일 URL 접근 차단을 우회하지 않았다. 다음 확인 전까지 M3 전체 완료로 표시하지 않는다.

1. 네트워크를 끈 브라우저에서 HTML·Blob Worker·내장 이미지 실행, 콘솔 오류·외부 요청 확인.
2. 빠른 슬라이더 조작과 맵 전환에서 최신 결과·96→256 전환·이전 결과 표기·취소·재시도 확인.
3. 2048px 출력 중 UI 조작·취소, ZIP 저장·압축 해제·JSON 복원, 출력 중 설정 변경 시 스냅샷 확인.
4. Worker 차단·메모리/인코딩 실패·다운로드 차단의 오류 복구, 실제 사용 메모리 확인.
5. 좁은 창·키보드·포커스·예제부터 출력까지 흐름 확인.

Packed const0·강도 0의 기존 동작, 일부 반복 경계, 픽셀 단위 필터·파생 맵의 해상도 의존성은 해결하지 않았다. 이미 시작된 다운로드는 취소 버튼으로 취소하지 않는다. 지원 브라우저 최소 버전은 아직 확정하지 않았다.
