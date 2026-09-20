# Material Forge 사용 가이드

현재 HTML의 기능을 설명한다. 예제 5개는 앱의 도움말에서 이미지·전체 설정·제작 순서·한계를 함께 제공한다. 완성 재질을 의미하지 않는다.

이전 제품명은 Noise Forge다. 현재 실행 파일은 `noise_forge.html`로 유지한다. 화면 이름 변경은 재질 생성 기능이 구현되었다는 뜻이 아니다.

## 계획된 재질 모드

벽돌·돌·콘크리트를 선택하고 Seed·크기·요철·색상·거칠기 등으로 변형을 만든 뒤 3D로 확인하는 모드를 계획한다. 공통 형태·마스크에서 Base Color·Height·Normal·Roughness·AO를 생성하며 Metallic은 비금속 상수 0이다. 벽돌부터 검증한다. 세부 포함·제외 기준은 [제품 범위](PRODUCT_SCOPE.md)를 참조한다.

현재는 아래의 소스 기반 텍스처 작업을 사용한다. 재질 선택, 전용 Base Color·Roughness 생성 및 3D 미리보기는 아직 없다.

## 기본 흐름

1. Source Type 또는 내장 Preset을 선택한다.
2. Scale·Seed와 세부 설정을 조절한다.
3. Layer Blend, Levels, Filters로 다듬는다.
4. Output Map에서 결과를 확인한다.
5. 반복 텍스처는 Seamless·Tiled Preview로 확인한다.
6. 상단 프로젝트 저장으로 JSON을 백업한다. 미리보기의 현재 맵 PNG 또는 Export에서 PNG를 받는다.

내장 프리셋은 지정한 값만 덮어쓴다. 독립적인 예제는 기존 작업 저장 후 Reset All로 시작한다. 설정 변경은 Undo/Redo로 되돌릴 수 있다. 프리셋 저장·삭제와 다운로드한 파일은 이력 대상이 아니다.

## 프로젝트 파일·이력·숫자 입력

- **열기 (JSON)**: project 파일은 전체 설정을 교체하고 누락한 값은 기본값으로 채운다. preset 파일은 포함한 값만 적용한다. 적용 후 Undo로 이전 설정을 복원할 수 있다.
- **프로젝트 저장**: 생성·출력 설정과 이름·해상도를 저장한다. 패널 접힘·표시 크기·타일 보기와 사용자 프리셋 목록은 제외한다.
- **프리셋 JSON 저장**: 현재 레시피에서 이름·해상도를 제외해 저장한다. Saved 항목 옆 JSON 버튼은 해당 항목의 필드와 생성기 모드를 저장한다. 모드 없는 구형 항목은 호환 v3로 지정한다. 구형 항목에 이름·해상도가 있다면 그대로 포함한다.
- JSON 오류·미지원 버전·1MiB 초과 파일은 적용하지 않는다. 파일을 읽는 동안 설정을 바꾼 경우, 프리셋은 읽기가 끝난 시점의 설정에 적용한다.
- **Undo/Redo**: 최대 100단계. 슬라이더 한 번의 드래그, 방향키를 누르고 있는 구간, 프리셋 적용, 그룹 초기화는 각각 하나의 변경이다. Undo 후 새 변경을 하면 Redo 이력은 사라진다.
- 입력창 밖에서는 Ctrl/Cmd+Z로 Undo, Ctrl/Cmd+Shift+Z 또는 Ctrl/Cmd+Y로 Redo를 실행한다. 입력창 안에서는 기본 텍스트 편집 단축키를 유지하며, 설정 이력은 상단 버튼을 사용한다.
- 숫자 입력은 Enter 또는 포커스를 옮길 때 적용한다. 빈 값·범위 초과·정수 항목의 소수는 오류를 표시하며 기존 설정을 유지한다. Esc는 입력 중인 값을 되돌린다. ↺는 해당 슬라이더의 기본값을 복원한다.
- 고급 설정은 기본적으로 접혀 있다. 레이어 합성·Levels·Filters·패킹 등 필요한 항목을 펼친다. 이는 재질 기본 모드가 아니라 기존 텍스처 UI의 그룹 구분이다.
- 미리보기 근처에서 출력 맵을 선택하면 일반 맵 보기로 전환한다. 현재 맵 PNG는 일반/Packed 대상에 맞게 저장한다. 슬라이더 조작 중에는 96px 초안, 종료 후 256px이며 표시 크기는 생성 해상도를 바꾸지 않는다.

## 역할과 조절값

| 기능 | 역할 | 예시 |
|---|---|---|
| Perlin | 부드러운 연속 변화 | 지형, 구름, 요철 |
| Value | 격자 값의 보간 | 마스크, 밀도 변화 |
| Worley | 가까운 셀 지점까지의 거리 | 돌, 셀, 균열 |
| Domain Warp | 샘플링 좌표 왜곡 | 흐름, 용암, 대리석 |
| Patterns | 규칙적 형태 | 벽돌, 직물, 격자 |
| fBm | 여러 주파수 합성 | 큰 형태 위에 세부 추가 |
| Blend | 두 소스 합성 | 형태와 표면 결합 |
| Levels | 값 분포 보정 | 대비와 중간 밝기 |
| Filters | 경계와 단계 조절 | 부드러운 요철, 이진 마스크 |
| Color Ramp | Height를 색으로 변환 | 용암 색상, 지형 시각화 |

- Scale: 일반적으로 높일수록 무늬가 작고 촘촘해진다. 소스별 적용은 다르다.
- Seed: 재현에 사용하는 값. Dice는 임의 Seed를 선택한다.
- Octaves: 합성 단계 수. 세부 변화와 계산량이 증가한다.
- Lacunarity: 옥타브 간 주파수 배율.
- Persistence: 다음 옥타브의 진폭 비율.
- Warp Strength / Iterations: 왜곡 강도와 반복 횟수.
- Contrast / Gamma: 대비와 중간 밝기 분포.
- Threshold: 기준값 이상은 흰색, 나머지는 검정.
- Normal Strength: 표면 방향 변화의 강도.

패턴 소스는 fBm을 사용하지 않는다. 현재 Domain Warp는 Enable fBm 토글과 관계없이 내부에서 Octaves·Lacunarity·Persistence를 사용한다. 두 번째 레이어는 종류·Scale·Seed 외 여러 세부 설정을 첫 레이어와 공유한다.

## 출력 해석

| 출력 | 용도와 한계 |
|---|---|
| Height | 높이·마스크 데이터. 셰이더에 따라 변위·왜곡 등에 활용 |
| Normal | 표면 방향으로 조명 반응 표현. 실제 메시 형상을 직접 변경하지 않음 |
| AO | Height 기반 추정 음영. 장면 전체 차폐 계산은 아님 |
| Curvature | 굴곡 데이터. 마모 마스크 등의 재료 |
| Edge | 높이 변화의 경계. 디졸브 진행도에 따른 경계 띠와는 별개 |
| Color Ramp | 높이를 색으로 변환. 물리 기반 재질을 자동 완성하지 않음 |
| Packed | RGBA에 여러 데이터 저장. 셰이더와 채널 의미를 맞춰야 함 |

현재 Normal의 Invert는 R·G 반전이며 Y 방향만 전환하는 옵션과 다르다.

### 패킹 프리셋의 실제 할당

| 이름 | R | G | B | A |
|---|---|---|---|---|
| UE5 ORM | AO | Height | 0 | 1 |
| Unity Mask | 0 | AO | 0 | 반전 Height |
| HN-AO-CV | Height | AO | Curvature | 1 |
| Normal+H | Normal.X | Normal.Y | Normal.Z | Height |

이는 코드의 실제 구성이다. Height·반전 Height가 Roughness·Smoothness를 자동으로 정확하게 표현하지는 않는다. 이름만으로 엔진·셰이더 호환성을 판단하지 않는다.

## 제작 예제

앱의 예제 5개 · 사용 도움말에서 적용한다. 예제는 전체 설정을 교체하고 Undo로 이전 작업을 복원할 수 있다. Node로 생성·확인한 이미지이며 실제 브라우저·셰이더에서 검증한 완성 재질은 아니다. [예제 이미지](../validation/stability/examples-gallery.png)와 [M3 기록](M3_PERFORMANCE_OUTPUT.md)을 참조한다.

| 예제 | 시작 설정 | 조절·활용 |
|---|---|---|
| 디졸브 | Perlin, Scale 6, Octaves 5, Persistence 0.45 | Contrast로 분포 조절. Height와 셰이더 진행도를 비교. 연속 진행에는 미리 Threshold로 이진화하지 않음 |
| 용암 | Domain Warp, Scale 4, Strength 2, Iterations 2, Octaves 3 | Lava Color Ramp로 색 확인. Height는 왜곡·마스크, Normal은 표면 |
| 얼음 균열 | Worley F2−F1, Scale 10, fBm 꺼짐, Threshold 0.08, Invert | Threshold로 균열 폭 조절. 밝고 어두운 부분 중 균열로 사용할 쪽 결정 |
| 벽돌 | Brick, Scale 6, Mortar 0.06, Perlin Multiply 합성 | Mortar Width·Row Offset·표면 합성 조절. Height·Normal·AO 확인 |
| 돌 표면 | Worley F1 + Perlin 합성 | Scale·Blend Opacity·Contrast 조절. Height·Normal·AO 확인 |

## 저장·출력과 제한

- Presets의 Save는 기존 형식으로 `nf_presets`에 현재 설정을 저장한다. 파일 백업은 프로젝트 저장을 이용한다. 읽기·쓰기 실패는 메시지로 표시한다. 잘못된 저장소 전체를 읽지 못하면 덮어쓰지 않는다. 잘못된 개별 항목은 적용을 거부하고 원본을 유지한다.
- Export PNG는 일반 출력이다. 기존 Export All Maps 대신 맵을 선택해 ZIP으로 저장한다. Height·Normal·AO·Curvature·Edge·Color Ramp·Packed 중 선택하며 전체 설정 project.json과 출력 설명 manifest.json을 포함한다.
- Packed는 Export Packed를 사용한다. 반전은 채널별 설정에서 지정한다.
- 안정화 v4는 RGBA 상수 0·1과 반전, 강도 0, 단일 Normal과 동일한 성분 패킹을 지원한다. 호환 v3는 기존 A=const0 → 255 및 const0 반전 무시 결함을 재현한다. Parameters에서 생성기를 바꿀 수 있고 Undo로 되돌릴 수 있다.
- Height RGBA는 원래 Seed와 +1000/+2000/+3000 결과를 RGBA에 넣는다. Alpha도 데이터여서 일반 뷰어에서는 투명하게 보일 수 있다.
- PNG는 현재 8비트 채널이다. 고정밀 Height 파일 형식은 없다.
- 미리보기는 조작 중 96px·종료 후 256px, 출력은 선택 해상도로 다시 계산한다. 안정화 v4는 Normal·AO·Curvature·Edge·Blur·Sharpen을 256px 기준 UV 범위로 계산한다. 96px 초안·작은 결·비반복 가장자리에는 차이가 남을 수 있다. 호환 v3는 기존 출력 픽셀 기준이다.
- 안정화 v4의 Seamless Worley는 옥타브별 셀 수를 올림해 반복한다. 패턴·그라디언트는 이동한 복사본을 경계 혼합하므로 무늬가 겹치거나 중간 회색이 생길 수 있다. 회전·스케일 조합의 실용성은 실제 타일 결과로 확인한다.
- 새 작업과 예제는 안정화 v4다. 구형 JSON·모드 없는 Saved 프리셋은 호환 v3로 복원한다. 내장 부분 프리셋은 현재 모드를 유지한다. 상세 정책·검사·실사용 절차는 [텍스처 안정화](TEXTURE_STABILIZATION.md)에 있다.

M1 배포 HTML은 외부 CDN 없이 의존성을 포함한다. 실제 브라우저의 오프라인 실행은 검증 대기다. 3D, 독립 다중 레이어·마스크는 [개발 계획](ROADMAP.md)의 미구현 항목이다. 설정 JSON의 내부 계약은 [설정 포맷 v1](SETTINGS_FORMAT.md)을 참조한다.

M2의 파일·이력·입력은 구현 및 Node 검사 완료 상태다. 실제 브라우저 파일 선택·다운로드·저장소·키보드·좁은 화면은 미검증이며 [실사용 검사 절차](TEXTURE_STABILIZATION.md#다음-단계-실제-사용-검사)에 후속 절차를 둔다. 다운로드 안내는 요청 성공을 뜻하며 디스크 저장 완료를 보장하지 않는다.

## Worker 작업·취소·채널 검사

- 새 설정은 진행 중인 이전 미리보기 계산을 취소한다. 결과가 준비될 때까지 이전 이미지를 표시하며 상태 문구로 구분한다.
- 미리보기 취소·재시도와 출력 취소를 별도로 제공한다. Worker 시작 실패 시 자동 동기 계산은 하지 않으며 지원 브라우저에서 HTML을 다시 열거나 재시도한다.
- 출력은 시작 시점의 설정을 사용한다. 그동안 설정을 바꿀 수 있고 변경은 다음 출력에 반영된다. ZIP 완성 전에 취소하면 다운로드를 요청하지 않는다.
- 진행 표시는 완료된 계산·인코딩·묶기 단계 수다. 각 맵 내부의 시간 백분율이나 남은 시간이 아니다. 한 요청은 최대 5분이며 실패 시 해상도·AO 반경·Octaves를 낮춰 재시도한다.
- 미리보기의 RGBA/R/G/B/A 선택은 검사 전용이다. A도 불투명 회색조로 볼 수 있다. PNG·ZIP에는 원본 RGBA를 저장한다.
- PNG 이름은 공통 형식으로 바뀌었다. 이름이 없으면 material-forge 접두사를 사용하고 금지 문자는 정리한다. project.json의 원래 이름은 보존한다.
- Worker당 최대 64MiB의 Height·파생 맵·픽셀 캐시를 사용한다. 취소 시 해당 캐시는 폐기된다. 고해상도 ZIP은 별도 작업 메모리를 사용한다.
- 실제 브라우저 Worker·오프라인·취소·다운로드는 검증 대기다. [M3 검증 범위](M3_PERFORMANCE_OUTPUT.md)를 확인한다.
