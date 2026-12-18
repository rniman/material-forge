# Material Forge Showcase

[빠른 시작](../README.md#빠른-시작) · [재질 프로젝트](#재질-프로젝트-5종) · [맵 5종](#벽돌-한-장에서-나온-맵-5종) · [A/B 비교](#두-벽돌-비교하기) · [텍스처와 마스크](#텍스처와-마스크)

## 재질 프로젝트 5종

아래에서 JSON을 내려받고 [Material Forge](../material_forge.html)의 **재질 제작**에서 해당 카드를 먼저 선택하세요. 상단 **열기**로 JSON을 불러오면 형태·색상·거칠기와 출력 설정이 복원됩니다. 작업 중인 설정은 먼저 **저장**해 두세요.

| 미리보기 | 재질 카드와 예제 | 직접 바꿔 보기 |
|:---:|---|---|
| ![넓은 줄눈과 닳은 모서리가 있는 적벽돌 구](images/showcase/brick.png) | **벽돌** · [낡은 적벽돌 JSON](examples/brick.json) | **손상**을 0.75에서 0.1로 낮춰 보세요. 벽돌 가장자리의 벗겨진 부분이 줄어듭니다. |
| ![따뜻한 베이지색 판석으로 덮인 구](images/showcase/stone.png) | **돌** · [밝은 석회암 판석 JSON](examples/stone.json) | **돌 수**를 4에서 8로 올려 보세요. 같은 면적에 더 작은 조각이 들어갑니다. |
| ![회색 바탕에 굵은 골재가 드러난 콘크리트 구](images/showcase/concrete.png) | **콘크리트** · [노출 골재 JSON](examples/concrete.json) | **골재 비율**을 낮추고 Base Color와 Height를 번갈아 보세요. 어두운 골재가 차지하는 면적과 요철을 함께 확인할 수 있습니다. |
| ![한쪽에 흰 반사광이 맺힌 청록색 타일 구](images/showcase/tile.png) | **타일** · [청록 유광 모자이크 JSON](examples/tile.json) | **거칠기**를 0.12에서 0.7로 높여 보세요. 같은 조명에서 반사광이 넓게 퍼집니다. |
| ![보라색 표면을 따라 얕은 주름이 흐르는 구](images/showcase/custom.png) | **자유 조합** · [보랏빛 Domain Warp JSON](examples/custom.json) | **Scale**을 3에서 6으로 올려 보세요. 흐르는 무늬가 더 촘촘해집니다. **낮은 영역 색상**을 바꾸면 골 부분의 색도 달라집니다. |

전용 재질 4종은 [내장 프리셋](USER_GUIDE.md#전용-재질-프리셋)을 사용했습니다. 자유 조합 예제는 v5의 Domain Warping에 `#17143d`와 `#ec99ee`를 지정하고 기본 거칠기를 0.22로 맞췄습니다.

### 같은 구도로 보기

모든 예제는 Seed 42입니다. **3D 재질 → 3D 형태·조명·반복**에서 **3D 보기 초기화**를 누르세요. 형태는 **Sphere (구)**, 반복 횟수는 **2**로 설정합니다. 조명은 좌우 −35°, 높이 40°, 밝기 2.5입니다. 이 보기 설정은 JSON에 들어가지 않습니다.

## 벽돌 한 장에서 나온 맵 5종

[낡은 적벽돌](examples/brick.json)의 왼쪽 위 벽돌을 따라가 보세요. 모서리가 닳은 자리가 표면 색상, 높이, 방향, 거칠기, 차폐 맵에 같은 위치로 나타납니다.

| Base Color | Height | Normal | Roughness | AO |
|:---:|:---:|:---:|:---:|:---:|
| ![적색 벽돌과 베이지색 줄눈](images/showcase/brick-baseColor.png) | ![벽돌은 밝고 낮은 줄눈은 어두운 높이 맵](images/showcase/brick-height.png) | ![벽돌 모서리의 표면 방향](images/showcase/brick-normal.png) | ![벽돌과 줄눈의 반사 거칠기](images/showcase/brick-roughness.png) | ![줄눈 주변의 차폐 추정치](images/showcase/brick-ao.png) |
| 표면 색상 | 상대 높이 | 표면 방향 | 반사 거칠기 | 차폐 추정치 |

위 PNG는 예제의 **내보내기**에서 해상도를 1024px에서 **256px**로 바꾸고 **선택 맵 ZIP 저장**으로 받은 파일입니다. 3D 구의 조명과 반복은 출력에 포함되지 않습니다.

셰이더에서 [ORM 패킹](MATERIAL_PACKING.md)을 쓰려면 **출력·패킹 → 채널 패킹 설정**에서 ORM을 선택합니다. R은 AO, G는 Roughness, B는 Metallic 0, A는 1입니다. **Packed 2D 확인**에서 R과 G를 위의 AO·Roughness와 대조해 보세요.

## 두 벽돌 비교하기

![같은 Seed로 만든 낡은 적벽돌과 긴 회색 벽돌을 중앙 분할선으로 비교하는 화면](images/showcase/compare.png)

1. **벽돌 → 낡은 적벽돌**을 선택하고 256px 계산이 끝나면 **A/B 비교**로 기준 A를 보관합니다.
2. **긴 회색 벽돌**을 선택하고 **2D 맵 → 분할 보기**를 누릅니다. 양쪽의 Seed는 42로 같습니다.
3. 분할선을 끌거나 포커스를 두고 방향키로 옮겨 보세요. 왼쪽 A는 4열·10행, 오른쪽 B는 3열·14행입니다.

기준 A를 보는 동안에도 저장과 출력에는 **현재 B**를 사용합니다. [비교와 저장의 차이](USER_GUIDE.md#저장-후-변경-상태와-재질-비교)

## 텍스처와 마스크

**텍스처·마스크 도구 → 프리셋**에서 아래 이름을 선택합니다. 이 예제는 새 작업의 생성기 v5와 Seed 42를 사용했습니다. 내장 프리셋을 적용해도 현재 Seed와 생성기 버전은 유지됩니다.

| 구름 농도 | 가는 균열 | 직물 짜임 | 물결 Normal |
|:---:|:---:|:---:|:---:|
| ![구름의 농도 차이](images/showcase/cloud.png) | ![셀 사이의 밝은 틈](images/showcase/cracks.png) | ![가로와 세로 실의 교차](images/showcase/weave.png) | ![물 표면의 노멀 맵](images/showcase/ripple.png) |
| 안개 농도 | 균열 마스크 | 직물 높이 | 수면의 빛 반사 |

![왼쪽의 내장 프리셋과 오른쪽의 물결 Normal 미리보기](images/showcase/texture-workspace.png)

**물결 Normal**을 선택한 뒤 Normal 강도를 조절하고 **현재 맵 PNG**로 저장하세요. [나머지 프리셋과 조절 방법](USER_GUIDE.md#텍스처마스크-내장-프리셋)도 확인할 수 있습니다.

## 제작과 확인 범위

네트워크를 차단한 헤드리스 Chrome에서 배포 HTML을 직접 열었습니다. 구 이미지는 256px 재질 맵을 사용한 400px WebGL 미리보기이며, 마스크와 물결 이미지는 계산을 마친 256px 캔버스입니다. 예제 JSON 5개를 다시 열어 저장한 설정과 구 이미지가 일치하는지 확인했습니다.

3D 촬영에는 소프트웨어 렌더러인 SwiftShader를 사용했습니다. 촬영 이후 [RTX 3060 Ti에서 Chrome·Edge와 Unity를 검증한 결과](VALIDATION.md)를 따로 기록했습니다.
