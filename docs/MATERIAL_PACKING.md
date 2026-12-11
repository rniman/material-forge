# 재질 채널 패킹 출력

기준: 2026-10-18. 재질 제작의 Brick·Stone·Concrete·Tile·Custom에 **Packed PNG·선택 ZIP·2D 채널 검사·설정 저장/복원**을 연결했다. 기본 맵 5종과 3D 렌더링·생성기 버전/기준 해시는 유지하며 패킹은 생성된 선형 데이터의 바이트를 조합하는 출력 단계다.

## 사용 흐름

1. 재질 제작에서 표면을 만들고 왼쪽 **출력·패킹 → PNG·ZIP 출력**의 **Channel Packing**으로 이동한다.
2. ORM 또는 Unity HDRP Mask Map 프리셋을 선택하거나 R/G/B/A 소스와 반전을 각각 지정한다. 프리셋 전체 적용은 Undo 한 단계이며, 개별 수정·저장·전체 복원도 기존 이력에 포함한다.
3. **Packed 2D 확인**을 누른다. RGB는 A를 무시해 표시하고 R/G/B/A는 각 데이터를 불투명 회색조로 검사한다. 2×2 반복도 지원한다. 작은 결은 96px 초안과 256px·출력 해상도에서 비교한다.
4. **Packed PNG 저장**은 선택한 출력 해상도로 한 장을 계산한다. ZIP에 넣으려면 맵 목록의 Packed를 체크한다. Packed만 선택할 수도 있다. 기본 ZIP 선택은 이전과 같은 맵 5종이며 Packed는 기본 체크하지 않는다.
5. 프로젝트를 저장한다. 유형별 패킹 설정은 전환·Undo/Redo·JSON·ZIP의 project.json에 유지된다. RGB/R/G/B/A 검사 선택·조명·회전은 보기 상태이며 저장하거나 출력에 굽지 않는다.

패킹을 수정해도 기본 맵 재생성을 요청하지 않고 현재 2D 결과에서 다시 조합한다. 3D는 원래 Base Color·Normal·Roughness·AO를 사용한다. 출력은 별도 Worker의 시작 설정 스냅샷을 사용하며 편집 후 이전 출력 재시도는 원래 채널 구성·반전·해상도를 유지한다. 실패·취소·늦은 파일 복원은 기존 세션 정책을 따른다.

## 채널 의미와 프리셋

| 프리셋 | R | G | B | A |
|---|---|---|---|---|
| ORM | AO | Roughness | Metallic 0 | 상수 1 |
| Unity HDRP Mask Map | Metallic 0 | AO | Detail Mask 0 | 1−Roughness (Smoothness) |

ORM은 도구가 제공하는 명시적인 배치이며 엔진의 고정 규약으로 간주하지 않는다. 채널별로 셰이더의 AO·Roughness·Metallic 입력에 연결한다. [Epic의 Texture Masks 안내](https://dev.epicgames.com/documentation/unreal-engine/using-texture-masks-in-unreal-engine)는 여러 데이터 맵을 채널로 분리해 사용하는 방식을 설명한다.

HDRP 프리셋은 [Unity HDRP 17 Mask Map 문서](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/Mask-Map-and-Detail-Map.html)의 R=Metallic/G=AO/B=Detail Mask/A=Smoothness 배치를 따른다. 이 도구는 비금속 R=0, 디테일 비활성 B=0을 사용한다. Unity에서는 Texture Type Default·sRGB 꺼짐을 기준으로 가져오고 셰이더의 범위/곱셈 값도 맞춰야 한다. URP에 같은 배치를 자동 적용하지 않는다. 엔진 임포트·압축·셰이더 실행 검증을 수행한 것은 아니다.

사용자 지정 소스는 AO·Roughness·Height·Metallic(0)·Normal.X/Y/Z·상수 0/1이다. 선형 스칼라 데이터만 지원하므로 Base Color·Color Ramp는 선택하지 않는다. 반전은 모든 채널/상수에 `255−값`으로 적용한다. 반전 Roughness가 Smoothness이고 Height는 높이 데이터다. Metallic 소스는 0이며 사용자가 이를 반전하면 해당 출력 채널은 1이 된다. Normal 성분은 이미 인코딩된 바이트이며 벡터 재구성/정규화는 하지 않는다.

모든 Packed PNG는 8비트 RGBA·선형 데이터다. **알파는 불투명도 대신 임의 데이터**이므로 화면 RGB 합성에 사용하지 않는다. 미리보기만 A=255로 검사하며 실제 PNG·ZIP 바이트는 원본 A를 유지한다. 외부 이미지 뷰어가 알파를 투명도로 해석하면 다르게 보일 수 있다.

## 저장 형식 v2와 호환

재질 프로젝트의 `format`은 `material-forge-material`, 새 `formatVersion`은 **2**다. material·geometryVersion·generatorVersion과 형상/맵 값의 계약은 유지한다. 출력에 다음 값을 저장한다.

```json
{
  "output": {
    "name": "surface",
    "resolution": 1024,
    "maps": ["baseColor", "normal", "packed"],
    "packing": {
      "version": 1,
      "channels": {
        "r": { "source": "ao", "invert": false },
        "g": { "source": "roughness", "invert": false },
        "b": { "source": "metallic", "invert": false },
        "a": { "source": "const1", "invert": false }
      }
    }
  }
}
```

기존 재질 **v1을 읽으면 기본 ORM 패킹을 추가한 v2로 메모리에서 정규화**한다. 기존 맵 선택과 생성 결과는 유지한다. 사용자가 저장한 파일을 자동 덮어쓰거나 브라우저 저장소를 마이그레이션하지 않는다. v1 문서에 packing 또는 packed 출력을 몰래 넣은 경우, 미래 문서/패킹 버전, 누락한 채널·알 수 없는 소스/필드·잘못된 반전 타입·null/명시적 undefined를 거부한다. v2에서 packing 그룹을 생략하면 기본 ORM을 채운다. 그룹이 있으면 version 1과 완전한 R/G/B/A를 요구한다. 빈 ZIP 맵 선택은 계속 저장·단일 PNG에서 허용하며 ZIP만 거부한다.

이전 HTML은 재질 v2를 읽을 수 없으며 최신 배포 HTML에서 열어야 한다. 텍스처·마스크 도구의 `material-forge` v1과 `nf_presets`·legacy 생성기/패킹 동작은 변경하지 않는다.

ZIP의 `manifest.json`도 formatVersion 2다. 각 맵의 색 공간과 RGBA8을 설명하며 Packed는 `alpha: data`, packingVersion·channelLayout의 소스/반전·반전 후 상수 값·참조 Normal 축을 포함한다. Normal 성분의 `sourceNormalAxes`는 **원본 Normal의 규약**이고 해당 채널의 invert 연산을 별도로 적용한다. 프리셋 ID를 저장하지 않아 채널을 수정해도 이름과 실제 구성이 엇갈리지 않는다.

## 구현·검증 범위

- `src/settings/material-packing.js`: 소스/프리셋·패킹 버전·엄격한 검증. 각 재질의 output에서 공통 사용한다.
- `src/core/materials/packing.js`: 입력을 변경하지 않는 조합·검사 보기·manifest 설명. 기본 맵 생성 알고리즘과 분리한다.
- `material-packing-controls.jsx`와 공통 workspace: 채널 입력·Preset·Packed 보기/검사·단일 PNG·ZIP 선택. 출력 전용 변경은 생성 Worker 설정에서 제외한다.
- 기존 출력 runner는 패킹에 필요한 소스가 삭제되기 전에 Packed를 만든 뒤 선택한 맵만 인코딩한다. Packed-only·5맵+Packed·단일 PNG가 같은 경로를 사용한다.

추가 검사 9개는 설정 오류·모든 소스/상수/채널 반전·A 데이터/검사 차이·다섯 유형의 v2 복원·실제 v1 파일과 생성 결과 유지·Undo/Redo·출력 스냅샷 재시도·PNG/ZIP/manifest·전체 6맵/패킹 단독·256~2048px·실제 Node Worker 전송/취소/복구·고유 ID/레이블/2D·3D UI를 다룬다. 최대 해상도 검사는 Tile의 Normal/AO 강도를 0으로 두며, 기본 맵/패킹은 모든 유형에서 256px로 검사한다.

`npm run build` 성공, `npm test` **110개 통과**. [전체 로그](../validation/material-packing/unit-tests.tap)와 [현재 빌드 기록](../validation/material-packing/build.json)을 참조한다. 기존 5맵 코어의 기준 해시도 통과했다.

`npm run verify:packing`은 다섯 유형의 ORM·HDRP·사용자 지정 PNG 15개, 맵 6종 ZIP·프로젝트·manifest·검사 이미지를 `validation/material-packing/`에 만든다. `python tools/material-packing-verify.py`는 Python 표준 라이브러리로 ZIP/PNG CRC와 RGBA, 각 채널의 원본 맵/성분·상수·반전·A 값을 독립 대조한다. [보고서](../validation/material-packing/report.json)·[Python 결과](../validation/material-packing/python-report.json)·[검사 이미지 예시](../validation/material-packing/brick/inspection.png)를 보존한다. 검사 이미지는 위부터 ORM/HDRP/사용자 지정, 왼쪽부터 RGB/R/G/A이고 마지막 행은 비어 있다.

실제 브라우저/GPU·좁은 창·키보드·파일 다운로드·오프라인·엔진 임포트는 기존 로컬 file URL 접근 차단으로 미검증이다. 보안 차단을 우회하지 않았으며 정적 React 렌더·Node Worker·PNG 검사를 실제 브라우저 조작 검증과 구분한다.
