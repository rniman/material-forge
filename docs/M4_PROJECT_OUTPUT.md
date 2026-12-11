# M4 벽돌 프로젝트 저장·복원과 출력

기준: 2026-10-17. 벽돌 재질 UI에 **프로젝트 JSON 저장·전체 복원, 256·512·1024·2048px 단일 PNG와 선택 맵 ZIP**을 연결했다. 저장·출력 실패와 취소·재시도 경로를 제공한다. 기존 텍스처·마스크 도구 파일 포맷·프리셋 저장소·생성기 결과는 변경하지 않는다. 이후 [3D 미리보기](M4_3D_PREVIEW.md)를 추가했으며 보기·조명·반복은 저장/출력에서 제외한다. 현재는 [채널 패킹·v2](MATERIAL_PACKING.md)를 추가했으며 기존 v1 복원을 지원한다. 아래 v1 예제/표는 최초 연결 당시 계약이다.

## 사용 흐름

1. 벽돌 재질을 조절한 뒤 상단 **프로젝트 저장**으로 JSON 파일을 받는다.
2. **열기 (JSON)**로 재질 프로젝트를 선택하면 형상·맵 설정·출력 옵션을 전체 교체한다. Undo로 열기 전 작업을 되돌릴 수 있다.
3. 왼쪽 **출력·패킹 → PNG·ZIP 출력**에서 이름과 해상도를 지정한다. 기본 해상도는 1024px다.
4. 미리보기 또는 출력 영역의 **현재 맵 PNG**는 선택한 맵 하나를 지정 해상도로 다시 생성한다.
5. ZIP 맵을 선택하고 **선택 맵 ZIP 저장**을 누르면 선택 PNG·`project.json`·`manifest.json`을 받는다.

확대 크기·2×2 반복 보기·이전 미리보기 이미지를 PNG로 복사하지 않는다. 버튼을 누른 시점의 전체 생성 설정으로 새로 계산한다. 따라서 조작 중 이전 미리보기를 보고 있더라도 출력은 버튼을 누른 시점의 설정을 사용한다. ZIP 선택을 모두 해제하면 ZIP 버튼은 비활성화하며 단일 PNG는 계속 사용할 수 있다.

프로젝트 저장은 파일 다운로드 방식이다. 재질 설정을 localStorage에 자동 저장하지 않으므로 새로고침 전 JSON을 보관해야 한다. 기존 `nf_presets`는 읽거나 다시 쓰지 않는다. 모드 전환은 재질 설정·이력을 유지하고 미리보기 Worker만 중지한다. 이미 시작한 재질 출력은 별도 Worker에서 계속되며 돌아와 취소할 수 있다.

## 저장 기준과 비교 보관본 (2026-10-18)

다섯 재질의 파일 세션은 성공한 JSON 다운로드 요청과 프로젝트 열기 후 정규화한 settings의 안정적인 키를 메모리에 보관한다. UI는 현재 geometry·mapSettings·output 전체와 비교해 변경 상태를 표시한다. Undo/Redo로 기준과 같아지면 해제하며 저장/열기 실패·읽는 중 편집·오래된 파일 응답·PNG/ZIP은 기준을 바꾸지 않는다. 다운로드 요청 이후 실제 디스크 저장 성공은 확인할 수 없으므로 **저장 요청 후 변경 없음**으로 표시한다.

미리보기의 비교 기준 A는 현재 설정과 일치하는 256px 맵 5종·메타데이터·패킹을 포함한 설정 복사본이다. 현재 B와 화면만 전환하며 저장/출력 세션은 항상 B를 읽는다. 보관/전환/해제는 이력·Worker 생성·저장 기준에 영향을 주지 않는다. 재질 설정을 편집하면 B로 돌아온다. 각 생성기의 메모리 상태로 유지하며 파일 포맷 v2·기존 파일/생성기 버전에는 필드를 추가하지 않는다. [사용 방법](USER_GUIDE.md#저장-후-변경-상태와-재질-비교)을 참조한다.

## 재질 프로젝트 포맷 v1

구현: `src/settings/brick-project.js`. 기존 텍스처의 `format: material-forge`와 구분한다.

```json
{
  "format": "material-forge-material",
  "formatVersion": 1,
  "kind": "project",
  "material": "brick",
  "generatorVersion": "mf-brick-maps-v1",
  "geometryVersion": "mf-brick-v1",
  "settings": {
    "geometry": { "seed": 42, "columns": 4, "rows": 8 },
    "mapSettings": { "brickColor": "#a8543b", "roughness": 0.72, "normalY": "up" },
    "output": {
      "name": "brick",
      "resolution": 1024,
      "maps": ["baseColor", "height", "normal", "roughness", "ao"]
    }
  }
}
```

예제에서 생략한 설정은 해당 생성기 v1의 기본값으로 채운다. 실제 저장은 모든 형상·맵·출력 값을 포함한다. 열기는 이전 작업에 일부 필드를 섞는 프리셋 적용이 아니라 전체 복원이다.

| 항목 | 정책 |
|---|---|
| 형상·맵 설정 | [형상 코어](M4_BRICK_CORE.md)와 [맵 설정](M4_BRICK_MAPS.md)의 기본값·자료형·범위 사용 |
| 출력 이름 | 문자열 0~256자, 기본값 빈 문자열. 다운로드 파일명만 경로 구분자·제어문자 등을 치환하고 최대 80자로 제한 |
| 출력 해상도 | 숫자 256·512·1024·2048, 기본 1024. 숫자 문자열은 거부 |
| ZIP 맵 | 위 5개 식별자의 중복 없는 배열. 기본 5개 모두. 빈 배열도 저장·복원할 수 있지만 ZIP 생성은 거부 |
| 저장 제외 | 현재 확인 맵·타일 보기·확대 크기·패널 접힘·이력·진행 상태 등 표시 상태 |
| 파일 제한 | 파일 크기와 읽은 UTF-8 텍스트 모두 1MiB 이하 |
| 잘못된 입력 | 문법 오류·null·미지원 종류/재질/버전·알 수 없는 필드·자료형·범위 오류를 거부. 현재 작업 유지 |
| 읽기 중 편집 | 읽기 시작 이후 작업 설정이 바뀌면 복원을 중단하고 다시 열도록 안내. 늦게 완료된 이전 읽기도 무시 |
| 호환 | 새 재질 파일은 이 v1부터 지원. 저장 파일이 없던 코어 단계의 임의 JSON은 자동 변환하지 않음. 텍스처 v1·v3/v4·구형 프리셋은 기존 모드에서 계속 처리 |

문서 구조 버전과 두 생성기 버전을 모두 검증한다. 미래 버전은 현재 기본값으로 조용히 바꾸지 않고 거부한다. 기존 텍스처 파일은 재질 모드에서 거부하며 텍스처·마스크 도구에서 열도록 안내한다. 재질 프로젝트 역시 기존 텍스처 파서에서 거부한다.

## PNG·ZIP과 메타데이터

- PNG: Base Color·Height·Normal·Roughness·AO 중 하나, 정사각 RGBA8, Alpha=255. 미리보기 해상도와 관계없이 출력 해상도로 계산한다. 반전이나 Packed 변환을 추가하지 않는다.
- Base Color: sRGB. 나머지 4맵: 선형 데이터. PNG 자체에는 ICC/gamma 프로필을 넣지 않으므로 엔진 가져오기 설정을 맞춘다.
- Normal: 양의 R은 이미지 오른쪽, 양의 G는 설정에 따른 이미지 위/아래쪽, 양의 B는 표면 바깥쪽. `manifest.json`의 `files.normal`에 기록한다.
- Height: 정규화 높이로 물리 단위가 아니다. Roughness: 0은 매끈함, 1은 거침이며 Height나 Smoothness가 아니다. AO: 높이 기반 차폐 추정이며 흰색은 비차폐다. Metallic은 상수 0이며 별도 맵을 만들지 않는다.
- ZIP: 선택한 PNG만 포함한다. `project.json`은 출력 시작 설정의 재질 프로젝트다. `manifest.json`은 재질·생성기 버전·크기·선택 맵·실제 파일명·RGBA·색 공간·Normal 방향·Metallic 0과 한계를 설명한다.

파일명은 `<이름>_<맵>_<가로>x<세로>_s<Seed>.png`, ZIP은 `<이름>_<가로>x<세로>_s<Seed>.zip`이다. 이름이 비어 있으면 `material-forge-brick`을 사용한다. ZIP 내부 경로는 루트의 파일명만 사용하며 사용자 이름으로 하위 경로를 만들지 않는다.

## Worker·취소·실패

`material-png`·`material-zip` 작업은 기존 미리보기와 별도 WorkerClient를 사용한다. 시작 시 문서와 전체 설정을 검증·복사해 고정한다. 이후 편집·프로젝트 열기는 진행 중 출력에 영향을 주지 않는다. 출력 해상도·이름·ZIP 선택 변경은 미리보기 계산도 무효화하지 않는다.

문서·상태 검증은 `src/settings/brick-project.js`, 읽기·다운로드는 `src/output/brick-project-file.js`, 비동기 읽기·출력 제어는 `src/output/brick-file-session.js`, React 연결은 `src/ui/brick-files.js`, Worker 출력은 `src/worker/brick-output.js`에서 관리한다.

단계는 맵 생성 → PNG 인코딩 → ZIP 묶기이며 완료 단계 수를 표시한다. 취소하면 Worker를 종료하고 늦은 결과·진행 상태를 무시한다. **이전 출력 재시도**는 실패·취소한 시작 설정을 그대로 사용한다. 바꾼 설정으로 출력하려면 PNG/ZIP 버튼을 새로 눌러야 한다. 시작 설정의 Seed·해상도·맵을 상태 영역에 표시한다.

파일 읽기·저장·계산·다운로드 오류는 메시지로 알리고 설정을 보존한다. 다운로드 요청이 정상 처리된 경우에도 실제 디스크 저장 완료로 선언하지 않고 브라우저 다운로드 목록을 확인하도록 안내한다. 창을 닫으면 진행 중 읽기·Worker를 폐기하며 뒤늦게 복원하거나 다운로드하지 않는다.

현재 코어는 PNG 하나를 출력할 때도 공통 필드와 5맵을 한 번 계산한다. 2048px에서 코어의 배열은 약 208MiB이며 인코딩 버퍼·GC·브라우저 오버헤드는 별도다. 출력 작업은 고해상도 배열을 캐시에 남기지 않고 선택하지 않은 맵과 인코딩한 맵을 해제한다. 작은 미리보기 캐시의 64MiB 한도를 전체 출력의 메모리 상한으로 해석하지 않는다.

## 실제 검증과 남은 범위

```powershell
npm run build
npm test
npm run verify:brick-output
node tools/brick-output-inspect.mjs --high-resolution
python tools/brick-output-verify.py
```

Python 검사는 표준 라이브러리만 사용하며 앱 실행·빌드의 필수 의존성이 아니다.

- 빌드 성공, **66개 자동 검사 통과**(기존 56개 + 저장/출력 10개). [실행 로그](../validation/m4-output/unit-tests.tap)와 [산출물·검사 요약](../validation/m4-output/build.json)을 보존했다. 기존 생성기·벽돌 필드·맵 기준 해시도 유지한다.
- 재질 JSON 저장·복원과 Undo, 누락 기본값, 잘못된 파일·버전·자료형·크기 거부, 읽기 경합·편집 중 복원 중단, 늦은 콜백 무시를 확인했다.
- 맵 5종의 256px PNG를 코어 바이트와 대조하고, ZIP 선택 3종/전체 5종·설정·메타데이터·시작 시점 고정을 확인했다. ZIP 내부 PNG와 단일 PNG도 동일했다.
- Height PNG는 256·512·1024·2048px에서 크기·전체 RGBA·Alpha와 같은 UV 값을 확인했다. 별도 도구의 high-resolution 검사로 2048px 전체 5맵 ZIP을 만들고, PNG를 독립 디코딩해 기존 [맵 코어 해상도 자료](M4_BRICK_MAPS.md)의 RGBA 해시와 대조했다. 모든 해상도·설정·선택 조합을 전부 열거한 검사는 아니다.
- 실제 Node Worker에서 PNG·ZIP 생성, 고해상도 작업 취소·재시도와 미리보기 재사용을 확인했다. 파일/출력 세션 검사에서 다운로드 실패·중복 실행 방지·같은 설정 재시도·취소 후 늦은 성공 결과 무시를 확인했다.
- [샘플 ZIP](../validation/m4-output/sample.zip)·[프로젝트](../validation/m4-output/project.json)·[manifest](../validation/m4-output/manifest.json)와 [보고서](../validation/m4-output/report.json)를 생성했다. Node zlib로 5개 PNG를 디코딩해 복원 후 코어 결과와 대조했다. Python zipfile/struct/zlib로 ZIP·PNG CRC, JSON, RGBA·Alpha·해시를 [독립 확인](../validation/m4-output/python-report.json)했다. 샘플 Base Color·Normal도 육안으로 확인했다.
- React 정적 렌더에서 저장/열기·출력 컨트롤·체크박스·레이블·고유 ID·버튼 타입을 검사했다. 실제 브라우저의 파일 선택·다운로드·배치·키보드·오프라인 실행은 기존 로컬 file URL 보안 차단으로 미실행이다. 보안 차단을 우회하지 않았다.

HTML 컨벤션 사이트는 웹 도구에서 접근하지 못해 최신 내용·채택 상태를 확인하지 못했다. 기존 M1/M2 기록을 임시 참고했다. 새 범위에 기본 button/input/select/fieldset·legend·연결된 label·상태/진행 알림과 기존 focus-visible을 사용했다. 전체 컨벤션 채택이나 실제 접근성 검증 완료로 표기하지 않는다.

게임 엔진·재질 Packed 출력과 실제 GPU·브라우저 제작 흐름은 남아 있으며 M4 전체 완료가 아니다. 위 66개와 빌드 해시는 저장/출력 최초 연결 당시 기록이며 현재 검사는 [3D 기록](M4_3D_PREVIEW.md)을 참조한다.

커스텀 모드 추가 후 파일 세션·PNG/ZIP runner는 검증·이름·생성 adapter를 주입해 공통으로 사용한다. 벽돌 파일/픽셀 계약은 유지하고 커스텀은 `material: "custom"`과 별도 생성기 버전으로 구분한다. [커스텀 파일 계약](CUSTOM_MATERIAL.md)을 참조한다.


## 현재 재질 제작 구성

상단 재질 제작에서 Brick·Stone·Concrete·Tile·Custom을 선택한다. 전용 3종은 [전용 생성기](DEDICATED_MATERIALS.md), 자유 조합은 [Custom](CUSTOM_MATERIAL.md)을 참조한다. 기존 Brick 생성기·파일 계약을 유지하며 앞 절의 완료 수치·초기 UI 이름은 당시 기록이다. 실제 브라우저/GPU 검증 대기 상태도 유지한다.

## 2048px 단일 재질 PNG 측정 (2026-12-11)

재질 5종의 출력 Worker는 선택한 맵에 필요한 형상 필드와 파생 맵을 계산한다. 예를 들어 Normal에는 공통 높이 샘플이 필요하지만 Height PNG용 RGBA 버퍼는 필요하지 않다. Packed와 선택 ZIP은 참조한 맵을 한 번씩 계산한다. 상수 채널만 패킹하면 형상 생성을 건너뛴다.

Windows x64, Ryzen 5 5600X, Node 22.15.0에서 커밋 `4199822`와 변경 후 코드를 비교했다. Brick 4열·12행, Seed 42, 기본 맵 설정, 2048×2048로 고정했다. 각 버전의 측정 도구를 같은 esbuild로 번들하고, 맵마다 독립 Node 프로세스에서 3회 순차 실행했다. 표는 중앙값이다. 시간은 Worker가 사용하는 작업 함수의 생성·패킹·PNG 인코딩을 포함한다. 메모리는 PNG를 디코딩하기 직전까지 해당 프로세스가 기록한 최대 RSS다. 브라우저 UI와 다운로드 시간은 측정 범위 밖이다.

| 단일 PNG | 시간 전 → 후 (초) | 최대 RSS 전 → 후 (MiB) |
|---|---:|---:|
| Base Color | 6.59 → 3.39 | 250.3 → 139.8 |
| Height | 6.82 → 2.65 | 250.4 → 92.5 |
| Normal | 7.42 → 3.75 | 250.4 → 95.6 |
| Roughness | 6.97 → 2.66 | 250.3 → 140.2 |
| AO | 6.70 → 4.57 | 250.3 → 107.9 |
| Packed (ORM) | 7.47 → 5.13 | 266.5 → 186.2 |

여섯 출력 모두 전후 2048px PNG에서 디코딩한 RGBA의 SHA-256이 같았다. 256px에서도 재질 5종 × 설정 2종 × 출력 6종의 RGBA 전체 배열 60쌍이 기준 커밋과 일치했다. 256px 비교에는 Normal 방향과 강도 0, AO 강도 0, 커스텀 거칠기의 높이 영향, Normal 성분을 사용하는 채널 패킹을 포함했다.

현재 버전의 단일 측정은 `node tools/material-png-benchmark.mjs height`로 실행한다. 인자는 표의 맵 키(`baseColor`, `height`, `normal`, `roughness`, `ao`, `packed`)다. [측정 도구](../tools/material-png-benchmark.mjs)와 [36회 측정값 및 픽셀 해시](../validation/single-map-output/benchmark.json)를 참조한다.
