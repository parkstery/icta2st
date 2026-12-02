# WORLD_COUNTRY_DATA.md

> **문서 성격**: `ICTA Next` 첫 번째 프로토타입을 위한 14개 전략 국가/권역의 **Base Case 초기 데이터셋**입니다. 모든 수치는 기존 기준 문서(`0~100` 지표 범위, `globalWeight 1.0~5.0`, `sovereigntySensitivity 0.6~1.5`)를 준수하며, Day 1 합산 수치는 수식으로 검산된 값입니다. *(단, 365일 장기 밸런스는 엔진 구현 후 실측 튜닝 대상입니다.)*

---

## 1. 14개 전략 국가/권역 초기 마스터 데이터

- **공통 표기**:
  - `P`: `politicalStability` (0~100) / `E`: `economicHealth` (0~100) / `S`: `socialStability` (0~100) / `G`: `geopoliticalSecurity` (0~100)
  - `Stress`: `economicStress` (0~100) / `Off`: `officialStanding` (0~100) / `Hid`: `hiddenControl` (0~100) / `Intel`: `intelCoverage` (0~100)
  - `Weight`: `globalWeight` (총합 = **`32.0`**) / `Sov`: `sovereigntySensitivity` (외부 공식 개입 반발 계수)
  - `Stab(D1)`: Day 1 `CountryStability` = $0.28P + 0.28E + 0.26S + 0.18G$ *(Day 1 기준 모든 국가의 최소 기둥 $\ge 40 > 35$이므로 최약 지표 페널티는 `0`)*

| ID | 국가/권역명 | 지역 및 지정학적 위치 | 정치체제 | 경제 구조 (`규모`) | P | E | S | G | Stress | Off | Hid | Intel | Weight | Sov | Stab(D1) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `NA_CORE` | 북미 연방 | 북미·대서양/태평양 핵심축 | `Democratic` | Trade/Finance Hub (`95`) | 78 | 80 | 70 | 82 | 24 | 74 | 12 | 55 | 4.5 | 1.25 | **77.20** |
| `WEU_CORE` | 서유럽 공동체 | 서유럽·대서양 연안 | `Democratic` | Diversified Domestic (`88`) | 76 | 74 | 72 | 78 | 28 | 78 | 14 | 60 | 4.0 | 1.15 | **74.76** |
| `CEU_HUB` | 중부유럽 산업연합 | 중부유럽·동서 공급망 교차 | `Democratic` | Trade/Finance Hub (`76`) | 70 | 60 | 68 | 66 | 40 | 64 | 10 | 48 | 2.5 | 1.10 | **65.96** |
| `EEU_BALKAN` | 발칸-카르파티아 연방 | 동유럽·흑해-발칸 회랑 | `Fragile` | Diversified Domestic (`42`) | 46 | 46 | 48 | 50 | 54 | 48 | 16 | 24 | 1.6 | 0.75 | **47.24** |
| `EURA_NORTH` | 북방 대륙 연합 | 북유라시아·자원/군사 대국 | `Authoritarian` | Resource-Dependent (`74`) | 68 | 58 | 60 | 52 | 42 | 34 | 18 | 32 | 2.8 | 1.45 | **60.24** |
| `MENA_LEVANT` | 동지중해-레반트 권역 | 서남아시아·지중해 동부 | `Authoritarian` | Resource-Dependent (`52`) | 52 | 48 | 46 | 40 | 56 | 38 | 12 | 30 | 1.8 | 1.30 | **47.16** |
| `MENA_GULF` | 걸프 에너지 협의체 | 중동 아라비아반도·호르무즈 | `Authoritarian` | Resource-Dependent (`80`) | 74 | 78 | 70 | 56 | 26 | 52 | 20 | 42 | 2.0 | 1.25 | **70.84** |
| `CAS_STEPPE` | 중앙아시아 자원 회랑 | 중앙아시아·내륙 에너지 통로 | `Authoritarian` | Resource-Dependent (`38`) | 58 | 52 | 56 | 54 | 44 | 42 | 14 | 26 | 1.2 | 1.15 | **55.08** |
| `SAS_UNION` | 남아시아 대륙연합 | 남아시아·인도양 북부 | `Fragile` | Diversified Domestic (`70`) | 52 | 50 | 44 | 50 | 55 | 54 | 10 | 34 | 2.3 | 0.95 | **49.00** |
| `EAS_CORE` | 동아시아 기술-제조축 | 동아시아·서태평양 | `Democratic` | Trade/Finance Hub (`92`) | 74 | 82 | 76 | 62 | 25 | 70 | 14 | 52 | 4.0 | 1.20 | **74.60** |
| `SEA_MARITIME` | 동남아 해협 연맹 | 동남아시아·말라카 해협 | `Fragile` | Trade/Finance Hub (`58`) | 56 | 62 | 58 | 54 | 40 | 58 | 12 | 38 | 1.8 | 0.85 | **57.84** |
| `AFR_NORTH` | 북아프리카 지중해 벨트 | 북아프리카·지중해 남안 | `Fragile` | Resource-Dependent (`36`) | 48 | 48 | 46 | 52 | 50 | 50 | 12 | 28 | 1.0 | 0.80 | **48.20** |
| `AFR_SUB` | 사하라 이남 자원 공동체 | 중남부 아프리카 | `Fragile` | Resource-Dependent (`34`) | 46 | 44 | 48 | 54 | 52 | 60 | 16 | 22 | 1.0 | 0.70 | **47.40** |
| `LATAM_SOUTH` | 남미 대서양-안데스 블록 | 남아메리카 | `Democratic` | Resource-Dependent (`64`) | 60 | 56 | 58 | 74 | 44 | 62 | 12 | 40 | 1.5 | 1.05 | **60.88** |

### Day 1 초기 세계 집계 검산
- **가중치 총합 (`sum(Weight)`)**: `32.00`
  - 체제별 비중 분포: `Democratic` `16.5` (51.6%), `Authoritarian` `7.8` (24.4%), `Fragile` `7.7` (24.0%)
- **Day 1 `GlobalStability`**: $\frac{2050.392}{32.0} = \mathbf{64.07}$ *(붕괴국 0, 클러스터 0)*
- **Day 1 `GlobalDominance`**: $\frac{436.0}{32.0} = \mathbf{13.63}$

---

## 2. 국가별 비대칭성 및 전략적 특징 매트릭스

모든 국가는 최소 2~3개의 고유 전략 특징과 특수 태그를 보유하여, 동일한 개입이나 위기가 서로 다른 시뮬레이션 결과를 낳는다.

| 국가 ID | 특수 태그 | 핵심 전략적 특징 (2~3개) | 시뮬레이션 상 구체적 차별화 효과 |
| --- | --- | --- | --- |
| `NA_CORE` | `Council Pillar` | **경제적 영향력**, **외부 개입 저항성**, **사회적 갈등** | 세계 최대 교역 허브로 위기 시 `EAS_CORE`/`WEU_CORE`/`LATAM_SOUTH` 동반 하락. `officalStanding` 하락 시 이사회 예산 직격. 비밀 개입 시 노출 `1.45x` + 높은 `Sov(1.25)`. |
| `WEU_CORE` | `Council Pillar` | **경제적 영향력**, **국제적 의존성**, **외부 개입 저항성** | `CEU_HUB`·`MENA_GULF` 에너지/공급망과 `AFR_NORTH` 난민 압력에 민감. 높은 `Off(78)`로 비밀 작전 은폐막 잠재력이 가장 크지만 실패 시 언론 스캔들 위험 최고. |
| `CEU_HUB` | - | **경제적 영향력**, **주변국에 대한 영향력** | 초기 `E=60`으로 선진국 중 가장 낮아 초반 경제 방화벽 핵심 거점. 흔들릴 경우 `EEU_BALKAN`과 `WEU_CORE` 양쪽으로 위기를 동시 전파. |
| `EEU_BALKAN` | `Contagion Crossroads` | **정치적 취약성**, **사회적 갈등**, **지정학적 중요성** | 초기 `Stress=54`, `Intel=24`로 불완전 정보 속 첫 위기 발발 후보. 무너지면 유럽(`CEU_HUB`)과 중동(`MENA_LEVANT`)을 잇는 전염 다리가 됨. |
| `EURA_NORTH` | `Council Pillar` | **외부 개입 저항성**, **주변국에 대한 영향력** | `Sov=1.45`로 공식 중재/평화유지 거부 확률이 가장 높음. 대신 권위주의 특성(`Exposure 0.80x`) 덕분에 비공개 엘리트 포섭의 가성비가 높으나, 억압 임계(`Stress 75`) 폭발 시 거대 위기 유발. |
| `MENA_LEVANT` | `Contagion Crossroads` | **지정학적 중요성**, **사회적 갈등**, **외부 개입 저항성** | 초기 `G=40`, `Stress=56`으로 가장 빨리 지정학·사회 복합 위기가 터질 위험 지역. `MENA_GULF`, `AFR_NORTH`, `EEU_BALKAN` 3방향 전염 허브. |
| `MENA_GULF` | - | **경제적 영향력**, **국제적 의존성** | 평시는 부유(`E=78`)하고 `Hid=20`으로 높은 비공개 거점이지만, `MENA_LEVANT`와 긴장/국경 위기에 휘말리면 글로벌 에너지·교역 충격이 `WEU_CORE`·`EAS_CORE`·`SAS_UNION`으로 직결됨. |
| `CAS_STEPPE` | - | **국제적 의존성**, **지정학적 중요성** | 자체 무게(`1.2`)는 작지만 `EURA_NORTH`·`EAS_CORE`·`MENA_GULF` 사이의 완충지대. 교역·블록 의존도가 높아 강대국 제재 시 간접 피해를 가장 크게 받음. |
| `SAS_UNION` | `Contagion Crossroads` | **사회적 갈등**, **주변국에 대한 영향력**, **정치적 취약성** | `Weight=2.3`의 대형 취약 권역. 초기 `S=44, Stress=55`로 Day 30~60 내 민생/사회 위기가 발생하기 쉬우며, 붕괴 시 `GlobalStability`에 직접 타격. |
| `EAS_CORE` | `Council Pillar` | **경제적 영향력**, **지정학적 중요성**, **국제적 의존성** | `E=82`의 제조 핵심이나 `G=62`로 지정학 긴장에 노출. `SEA_MARITIME` 해협 위기나 자원 공급 차질 시 `E`가 급락해 전 세계 공급망을 흔듦. |
| `SEA_MARITIME` | `Contagion Crossroads` | **지정학적 중요성**, **국제적 의존성** | 평시 양호(`57.84`)하나 `EAS_CORE`, `SAS_UNION`, `NA_CORE` 3각 교역로에 위치해 자체 위기보다 외부 전염으로 무너지기 쉬운 전략 해협. |
| `AFR_NORTH` | - | **정치적 취약성**, **국제적 의존성** | `E=48, S=46`으로 취약하며 `MENA_LEVANT`와 `WEU_CORE` 사이에서 난민·에너지 충격을 증폭시키는 전이 벨트. 공식 원조 비용 효율이 높은 편(`Sov=0.80`). |
| `AFR_SUB` | - | **정치적 취약성**, **국제적 의존성**, **사회적 갈등** | 초기 `Intel=22`로 가장 어두우며 자원 가격과 원조에 의존. 자동 위임(Standing Directives)이 활성화되어 있을 때 가장 먼저 예산을 빨아들이기 쉬운 함정 지역. |
| `LATAM_SOUTH` | - | **사회적 갈등**, **국제적 의존성** | `G=74`로 안보 분쟁은 적으나 `E=56, Stress=44`로 원자재 수요(`NA_CORE`, `EAS_CORE`) 하락 시 즉각 사회 시위로 번지는 민주주의 권역. |

---

## 3. 국가 간 차이가 시뮬레이션 결과에 미치는 구체적 영향

1. **초반 개입 대상의 자연 분리**: `EEU_BALKAN`, `MENA_LEVANT`, `SAS_UNION`은 초기 `Stress >= 54`와 `E <= 50` 조건 때문에 개입 없이는 필연적으로 Day 25~60 사이 위기 압력이 차오른다. 반면 `NA_CORE`, `WEU_CORE`, `EAS_CORE`는 자율 회복 구간에 있어 초반에는 방화벽·은폐막 역할을 수행한다.
2. **동일 개입에 대한 비용-위험 비대칭**: `EURA_NORTH`와 `MENA_LEVANT`에 공식 중재를 넣으면 높은 `Sov(1.30~1.45)`로 인해 정당성 마찰과 비용 증가를 겪지만, 비밀 공작은 권위주의 배율(`0.80x`) 덕분에 상대적으로 조용히 먹힌다. 반대로 `NA_CORE`·`WEU_CORE`·`EAS_CORE`는 공식 신뢰(`70~78`)가 높아 공식 원조로 거점을 다진 뒤 비밀 작전을 얹는 편이 훨씬 안전하다.
3. **함정 지역과 핵심 허브의 전략적 구분**: `AFR_SUB`와 `AFR_NORTH`는 `Weight=1.0`으로 작고 `Sov`도 낮아 고치기 쉬워 보이지만, `CEU_HUB(2.5)`나 `SEA_MARITIME(1.8)`의 교역 전염을 놓치면 `GlobalStability`가 크게 깎인다. 이로써 플레이어에게 우선순위 판단을 강제한다.
