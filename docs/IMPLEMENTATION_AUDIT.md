# 구현 사항 점검

기준: 2026-10-18. 현재 소스·배포 HTML·설정/출력 계약·문서와 자동 검사를 대조했다. 실제 브라우저 조작 검증을 대신하지 않는다. 앞선 브라우저 실행은 URL 정책이 file:// 프로토콜을 거부했으며 우회하지 않았다. 이번 점검에서는 브라우저를 다시 실행하지 않았다.

## 기능별 결과

| 항목 | 코드에서 확인한 구현 | 실제 확인한 범위 |
|---|---|---|
| 작업 구성 | 재질 제작 / 텍스처·마스크 도구, 기본 Brick | 정적 React 렌더·숨김·입력 이름/고유 ID |
| 재질 생성 | Brick·Stone·Concrete·Tile 전용, Custom 프리셋 없는 21소스 자유 조합 | Seed·범위·기준 해시·전용 조절 적용·반복/해상도 검사 |
| 맵 5종 | 공통 형태/영역의 Base Color·Height·Normal·Roughness·AO | 맵 바이트·Normal 축·색 공간·높이 기반 AO·영역별 속성 검사 |
| 2D/3D | 맵·Packed 채널 검사, 평면/구·트랙볼·조명·반복·해제/복구 경로 | 순수 형상·입력 이벤트 대역·기록용 GL·정적 UI. 실제 GPU 미검증 |
| 상태·Worker | 생성기별 설정/이력/출력/보기, 비선택 미리보기·단축키·GL 중지 | 이력 reducer·Worker 전송/캐시·취소/최신 요청·수명 코드 검토 |
| 저장·복원 | 재질 v2 저장, v1을 기본 패킹과 함께 복원, 잘못된 유형/버전/값 거부 | 실제 이전 파일·JSON 왕복·Undo/Redo·파일 읽기 경쟁/오류·출력 스냅샷 검사 |
| PNG·ZIP | 256~2048px, 단일·선택 ZIP·5맵+Packed·Packed 단독, manifest | 실제 Node Worker·PNG 해제 픽셀·프로젝트/manifest·크기/RGBA 검사 |
| 패킹 | ORM·HDRP·사용자 채널·상수·반전, 알파 데이터 유지 | 모든 소스/반전·R/G/B/A 검사 보기·PNG/ZIP 대조 |
| 기존 호환 | 텍스처 도구·nf_presets·구형 파일·기존 생성기 결과 | 기존 해시·파일/프리셋 검사 유지 |

## 발견 및 수정

출력 맵 배열의 빈 항목을 `Array.some`이 건너뛰어 JS API에서 `['ao', , 'packed']` 같은 설정으로 프로젝트를 만들 수 있었다. JSON으로 저장하면 빈 항목이 null이 되고 다시 열 때 거부되어 왕복 계약을 만족하지 못했다. 일반 UI 조작이나 올바른 JSON에서 재현된 문제는 아니다.

공통 `validateBrickOutput`이 배열을 조밀하게 만든 뒤 모든 항목을 검증하도록 보완했다. 다섯 재질에서 빈 배열 항목·undefined·null을 생성 시점에 거부하는 회귀 검사를 기존 패킹 검사에 추가했다. 정상적인 빈 목록 `[]`은 계속 허용하며 ZIP 출력만 비활성화한다. 생성기 버전·형태/맵 결과·저장 포맷 버전은 변경하지 않았다.

문서에서도 현재 검사 수와 공유 렌더러 대상 수를 정리했다. 새로운 기능은 추가하지 않았다.

## 실행한 검사

- 수정 전 `npm test`: 110개 통과. 추가 입력 반례는 기존 검사에 없었다.
- 수정 후 `npm run build`, `npm test`: 성공, **110개 통과**. [전체 로그](../validation/implementation-audit/unit-tests.tap)·[현재 빌드와 검사 기록](../validation/implementation-audit/report.json).
- `python tools/material-packing-verify.py`: 기존 5유형 6맵 ZIP·Packed PNG 15개 CRC/채널/상수/반전/알파 독립 재확인.
- `python tools/surface-material-verify.py`: 기존 전용 3유형 ZIP·PNG 15개 CRC/RGBA/해시 재확인.
- `python tools/custom-material-verify.py`, `python tools/brick-output-verify.py`: 기존 Custom·Brick 샘플 ZIP/JSON/PNG 독립 재확인.
- 문서의 로컬 링크·앵커와 `git diff --check` 확인.

Python 검사는 기존 생성 샘플을 재검사한 것이며, 수정된 현재 코어/Worker의 출력은 이번 Node 자동 검사에서 생성·비교했다. 최대 크기별 세부 설정 범위는 [전용 생성기](DEDICATED_MATERIALS.md)와 [패킹 검사](MATERIAL_PACKING.md)를 따른다. 부하·프레임 응답 시간을 실측한 성능 벤치마크는 아니다.

## 남은 검증

실제 브라우저의 생성 → 3D 표시/드래그 → 파일 저장·선택/복원 → PNG/ZIP 다운로드 전체 흐름은 미검증이다. 좁은 창·포커스/키보드·GPU 셰이더 컴파일/컨텍스트 복구·오프라인 실행·엔진 임포트도 확인되지 않았다. 따라서 현재 결과는 코드 및 자동 검사 기준이며 제품 전체 제작 흐름 완료로 표시하지 않는다.

## 저장 상태·A/B 비교 후속 점검 (2026-10-18)

기준 A 표시 중 출력 패널의 **Packed 2D 확인**이 A의 보관 패킹을 계속 표시하는 문제를 수정했다. 이 버튼은 B의 설정을 검사하므로 현재 B를 선택한 뒤 Packed 2D로 전환한다. A의 보관본은 유지한다. A 표시 중 2D/3D Normal·AO 입력과 저장 상태·출력 영역에도 B가 대상임을 명시했다.

다섯 재질의 성공/실패 저장과 열기·Undo/Redo·읽기 중 편집·연속 열기에서 이전 응답 무시·출력 성공/실패/취소 후 저장 기준을 확인했다. 기존 A/B 맵 복사·Packed/Normal 규약·현재 B JSON/ZIP 출력 검사를 유지하고 실제 패킹 버튼 컴포넌트의 콜백에서 A → B 전환과 B 패킹·A 보존을 확인했다. 파일 포맷·생성기 버전·저장 판정 로직은 바꾸지 않았다.

빌드와 전체 **115개 검사 통과**. [전체 로그](../validation/material-session-audit/unit-tests.tap)와 [점검 기록](../validation/material-session-audit/report.json)을 참조한다. 앞 절의 110개 수치는 최초 점검 당시 기록이다. 실제 브라우저·키보드/터치·GPU·다운로드 검증은 앞선 URL 정책 차단으로 계속 미완료이며 우회하지 않았다. HTML 컨벤션의 접근 실패·임시 참조·UI 적용 범위는 [UI 점검](UI_REVIEW.md)에 기록한다.
