# Material Forge 사용 가이드

현재 HTML의 기능을 설명한다. 아래 예제는 시작점이며 완성 텍스처·JSON 파일을 함께 제공하는 것은 아니다.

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
6. Presets에 이름을 입력하고 Save한 뒤 Export에서 PNG를 받는다.

내장 프리셋은 지정한 값만 덮어쓴다. 독립적인 예제는 기존 작업 저장 후 Reset All로 시작한다. 현재 Undo는 없다.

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

Reset All 이후 시작한다. 수치는 제안값이며 실제 렌더링으로 검증한 완성 레시피가 아니다.

| 예제 | 시작 설정 | 조절·활용 |
|---|---|---|
| 디졸브 | Perlin, Scale 6, Octaves 5, Persistence 0.45 | Contrast로 분포 조절. Height와 셰이더 진행도를 비교. 연속 진행에는 미리 Threshold로 이진화하지 않음 |
| 용암 | Domain Warp, Scale 5, Strength 4, Iterations 3, Octaves 5 | Lava Color Ramp로 색 확인. Height는 왜곡·마스크, Normal은 표면 |
| 얼음 균열 | Worley F2−F1, Scale 10, Octaves 3 | Perlin Multiply 합성, 반전·대비 조절. 밝고 어두운 부분 중 균열로 사용할 쪽 결정 |
| 벽돌 | 내장 Brick Wall | Mortar Width·Row Offset·표면 합성 조절. Height·Normal·AO 확인 |
| 돌 표면 | Worley F1 + Perlin 합성 | Scale·Blend Opacity·Contrast 조절. Height·Normal·AO 확인 |

## 저장·출력과 제한

- Save는 브라우저 localStorage의 `nf_presets`에 저장한다. 파일 백업이 아니다. JSON 입출력 UI는 아직 없다.
- Export PNG는 일반 출력, Export All Maps는 5개 맵의 개별 다운로드다.
- Packed는 Export Packed를 사용한다. 반전은 채널별 설정에서 지정한다.
- Height RGBA는 원래 Seed와 +1000/+2000/+3000 결과를 RGBA에 넣는다. Alpha도 데이터여서 일반 뷰어에서는 투명하게 보일 수 있다.
- PNG는 현재 8비트 채널이다. 고정밀 Height 파일 형식은 없다.
- 미리보기는 256px, 출력은 선택 해상도로 다시 계산한다. 픽셀 단위 Blur·AO와 Normal 표현이 달라질 수 있다.
- Seamless와 회전·스케일 조합은 실제 타일 결과로 확인한다.

오프라인 배포, Undo/Redo, ZIP, 3D, 독립 다중 레이어·마스크는 [개발 계획](ROADMAP.md)의 미구현 항목이다.
