# Material Forge 개발 계획

[제품 범위](PRODUCT_SCOPE.md) · [검증 현황과 절차](VALIDATION.md) · [UI 점검](UI_REVIEW.md) · [이전 계획과 진행 기록](archive/ROADMAP.md)

## v1.0.0과 후속 검증

2026-12-18에 Windows Chrome·Edge에서 오프라인 제작·복원·출력을 검사했다. v1.0.0의 두 HTML은 [브라우저 검증본](../validation/browser-20261218/README.md)과 SHA-256이 일치한다. [변경 이력](../CHANGELOG.md)과 [릴리스 노트](releases/v1.0.0.md)에 기존 파일 이전 방법과 알려진 제한을 정리했다.

배포할 때마다 [게시 전 체크리스트](DEVELOPMENT.md#게시-전-체크리스트)에 따라 릴리스 커밋에서 빌드와 패키징을 재현하고 게시한 파일을 내려받아 실행한다. 지원 범위를 늘릴 때는 실제 터치 기기와 화면 읽기 도구, 다른 GPU·브라우저 엔진, 대상 게임 셰이더와 압축 설정을 각각 확인한다.

## 구현 범위

| 단계 | 구현한 내용 | 확인 자료 |
|---|---|---|
| M0·M1 | 기존 결과 기준 확보, 소스 분리, 의존성과 Worker를 포함하는 단일 HTML 빌드 | [기준 자료](M0_BASELINE.md) · [빌드 정비](M1_FOUNDATION.md) |
| M2·M3 | 프로젝트와 프리셋, 이력, Worker·캐시, PNG·ZIP, 도움말 | [설정 포맷](SETTINGS_FORMAT.md) · [출력 기록](M3_PERFORMANCE_OUTPUT.md) |
| M4 | 벽돌 공통 마스크, 재질 맵 5종, 평면·구, 프로젝트 저장·출력 | [맵](M4_BRICK_MAPS.md) · [3D](M4_3D_PREVIEW.md) · [출력](M4_PROJECT_OUTPUT.md) |
| M5 및 확장 | 돌·콘크리트·타일 전용 규칙, 자유 조합, 재질 패킹, A/B 비교 | [전용 재질](DEDICATED_MATERIALS.md) · [자유 조합](CUSTOM_MATERIAL.md) · [패킹](MATERIAL_PACKING.md) |
| 사용 흐름 정비 | 텍스처 생성기 v5, 재질·텍스처 프리셋, 공통 도구 모음, 이전 파일명 지원, 재현용 예제 | [생성기 호환](TEXTURE_STABILIZATION.md) · [사용 가이드](USER_GUIDE.md) · [Showcase](SHOWCASE.md) |

## 후속 범위

독립 레이어와 마스크, 순서 변경과 레이어별 필터, 추가 3D 형태와 조명 환경, 디졸브·용암·얼음 셰이더 미리보기는 후속 검토 대상이다. 초기 출시의 완료 기준에는 포함하지 않는다.

노드 편집기, GPU 기반 생성, Flipbook·애니메이션, 데스크톱 전용 앱은 보류한다. 적용 범위는 [제품 범위와 제외 항목](PRODUCT_SCOPE.md#초기-범위에서-제외)을 따른다.
