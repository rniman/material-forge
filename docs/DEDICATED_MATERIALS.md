# 재질 제작: Brick·Stone·Concrete·Tile·Custom

기준: 2026-10-17. 상단 ‘커스텀 재질’을 **재질 제작**으로 바꾸고 기본 Brick 및 Stone·Concrete·Tile·Custom을 선택하도록 구현했다. 전용 3종은 예제 레시피를 적용하는 방식이 아니라 별도 형태 규칙·설정·버전을 갖는다. Custom은 프리셋 버튼 없이 기본 소스부터 조합한다. 이전 예제 JSON은 Custom에서 열 수 있으며 기존 Brick·Custom 코어 결과와 파일 형식은 유지한다.

## 형태와 맵

| 유형 | 전용 형태·영역 마스크 | 색상·거칠기 |
|---|---|---|
| Stone | 정수 개수의 반복 셀에 Seed로 점을 흔들어 불규칙한 돌 경계를 생성. 가까운 두 점의 거리 차로 틈·경사, 가장자리 깨짐과 돌별 높이 편차를 계산 | 돌 면·틈·깨진 면 색, 면·틈·깨짐별 거칠기 |
| Concrete | 서로 다른 파생 Seed의 골재·기포 셀, 골재 크기/비율·기포 크기/깊이와 시멘트 바탕 요철 | 바탕·골재 색과 거칠기. 기포 깊이를 색상에 곱하지 않음 |
| Tile | 독립 행·열의 규칙 배치, UV상 균일한 줄눈 폭·경사·깊이와 타일별 높이 편차 | 타일·줄눈 색과 거칠기 |

`src/core/materials/surface.js`의 순수 샘플러가 Height·coverage·detail·damage·variation·grain을 공유한다. Base Color와 Roughness는 같은 영역 마스크를 사용하고, Normal/AO는 양자화 이전 Float32 Height에서 계산한다. 새 전용 생성기는 항상 반복하며 소스 스케일은 정수 격자다. 돌 틈·타일 줄눈 폭은 셀 크기에 대한 비율이다. 직사각형 타일에서는 더 짧은 셀 변을 기준으로 폭을 맞춘다.

Base Color는 지정한 sRGB 색을 선형 RGB에서 혼합한 뒤 sRGB 바이트로 저장한다. 조명·AO·높이 음영을 굽지 않는다. Roughness는 지정한 영역별 값에 결정적 미세 변화를 더한 값으로 Height의 대체 이름이 아니다. Base Color 외 네 맵은 선형 데이터이며 모두 불투명 RGBA8, Metallic은 0이다. Normal +R은 이미지 오른쪽, +G는 up(기본)/down, +B는 표면 바깥이다. Normal·AO는 256px 기준 UV 간격을 사용한다.

## UI·상태·Worker

`surface-material.js`의 동일 정의에서 기본값·범위·전체 조절 목록·설명을 가져와 `surface-controls.jsx`에 표시한다. 적용되는 영역의 색상/거칠기만 보여 준다. Seed는 uint32, 각 형태 값·색상·Roughness와 2D/3D Normal/AO 강도 설정에 기존 숫자 입력·기본값 복원·Undo/Redo를 사용한다.

핵심 형태 목록은 UI 전용 `src/data/material-presentation.js`에서 구분하며 나머지 형태·영역별 색상/거칠기·편차는 고급 재질 설정에 둔다. 기본값·범위·저장 키·생성 결과는 변경하지 않는다. 상세 배치는 [사용 가이드](USER_GUIDE.md#핵심-설정과-고급-설정)를 참조한다.

다섯 생성기의 인스턴스를 유지하고 선택한 미리보기·키보드·WebGL만 활성화한다. 유형 전환은 Undo 대상이 아니며 설정을 변환하지 않는다. 각 생성기의 설정·이력·출력 옵션·맵 선택·2D/3D·표시 크기·회전·조명·반복은 전환 중 보존한다. 저장·전체 초기화는 현재 생성기에만 적용한다. 브라우저 새로고침 전 각 작업을 별도 JSON으로 저장해야 한다.

새 작업 종류는 `{stone|concrete|tile}-material-{preview|png|zip}`이다. 미리보기는 96px 초안/256px, 버전·유형·설정·해상도를 포함한 기존 64MiB 캐시를 사용한다. 전송할 때 RGBA 사본을 보내 캐시 버퍼를 분리한다. 출력은 별도 Worker와 시작 시점의 검증된 설정 스냅샷을 사용하고 캐시하지 않는다. 취소·실패·재시도·늦은 파일 읽기 처리에는 기존 파일 세션을 재사용한다.

공통 3D 평면/구·쿼터니언 드래그·조명·반복과 PNG·ZIP을 연결했다. 보기 값은 생성·파일·Undo·출력에 포함하지 않는다. WebGL 오류 후 2D 복귀·표시 재시도 경로도 공통이다. [3D 규약](M4_3D_PREVIEW.md)을 참조한다.

## 파일 계약과 호환

문서는 `format: material-forge-material`, `formatVersion: 2`, `kind: project`, `material: stone|concrete|tile`을 사용한다.

| material | geometryVersion | generatorVersion |
|---|---|---|
| stone | mf-stone-v1 | mf-stone-maps-v1 |
| concrete | mf-concrete-v1 | mf-concrete-maps-v1 |
| tile | mf-tile-v1 | mf-tile-maps-v1 |

`settings`는 geometry·mapSettings·output이다. 누락한 값은 해당 버전 기본값으로 채우며 미지원 그룹·필드·잘못된 값/객체·미래 버전·다른 유형·UTF-8 1MiB 초과 파일을 거부하고 현재 작업을 유지한다. 출력은 이름(256자 이하)·해상도(256/512/1024/2048)·중복 없는 0~6개 맵과 패킹 설정이다. 기본 ZIP 선택은 기존 5맵이다. 빈 맵 선택은 저장·단일 PNG에서 허용하지만 ZIP은 거부한다.

기존 Brick·Custom v1, 텍스처 JSON과 `nf_presets`는 변경하지 않는다. 기존 Procedural·Stone/Concrete/Tile 예제 파일의 material은 custom이므로 **Generator → Custom**에서 연다. 새 전용 생성기로 자동 변환하지 않는다. 내부 상단 mode의 기존 custom/texture 식별자도 호환 목적으로 유지한다.

단일 PNG는 현재 선택한 2D 맵, ZIP은 선택한 PNG·정규화된 project.json·색 공간/Normal 축/채널을 설명하는 manifest.json이다. 이름을 정리해 경로 문자를 제거하며 미리보기의 2×2·조명·회전을 굽지 않는다. 현재는 공통 [재질 패킹](MATERIAL_PACKING.md)에서 Packed PNG/ZIP도 지원한다. 새 문서는 패킹 설정을 포함하는 v2이며 기존 v1은 생성 결과를 유지해 복원한다.

## 검증과 한계

`npm run build` 성공, `npm test` **101개 통과**. [전체 로그](../validation/dedicated-materials/unit-tests.tap)와 [빌드 기록](../validation/dedicated-materials/build.json)을 보존한다. 전용 검사 8개는 스키마·경계값·잘못된 파일·Seed 재현/범위/기준 해시, 모든 형태 조절값의 적용, 임의 UV 반복과 경계 기울기, 공유 Height의 Normal/AO, 영역별 색상·거칠기 독립성, PNG·ZIP·프로젝트 복원과 미리보기 캐시, 네 출력 크기, 실제 Node Worker·전송·취소 후 복구, 파일 어댑터·독립 이력·시작 설정 재시도, 5개 UI·고유 ID·레이블·숨김·2D/3D 연결을 검사한다. 최대 크기 전체 ZIP은 세 유형의 5맵 RGBA·UV 일치를 확인하며 Normal Strength/AO Strength는 0으로 설정했다. 기본 Normal/AO 출력은 256px에서 검증했다.

`npm run verify:surfaces`는 세 유형의 기본값 256px 맵 15개·JSON·ZIP을 만들고, ZIP을 복원해 PNG의 압축 데이터를 해제한 픽셀과 코어를 비교하며 단일 PNG와 ZIP의 바이트도 비교한다. `python tools/surface-material-verify.py`는 별도로 ZIP/PNG CRC·크기·RGBA·Alpha·픽셀 해시를 확인한다. [맵 모음](../validation/dedicated-materials/maps.png)은 위부터 Stone·Concrete·Tile, 왼쪽부터 Base Color·Height·Normal·Roughness이며 AO는 각 폴더에 있다. Node [보고서](../validation/dedicated-materials/report.json), Python [보고서](../validation/dedicated-materials/python-report.json)를 보존한다.

실제 브라우저/GPU·좁은 창·키보드/터치·파일 선택/다운로드·오프라인은 앞선 로컬 file URL 보안 차단으로 미검증이다. 차단을 다른 경로로 우회하지 않는다. 3D는 Height 메시 변위가 없고 AO는 높이 기반 추정치다. 돌은 불규칙한 다각형 포장/벽면 형태의 근사이고 기포·골재는 규칙 격자에서 흔든 점이므로 지질·공극·유약의 물리 시뮬레이션이 아니다. 작은 결·가는 틈은 해상도에 따라 다르게 표현되며 실제 제작 흐름/성능 검증 후 M5 완료를 판단한다.
