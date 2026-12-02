# INITIAL_BALANCE_REVIEW.md

> **검증 범위 및 투명성 선언**: 본 문서는 `WORLD_COUNTRY_DATA.md`, `COUNTRY_RELATIONSHIP_MATRIX.md`, `CRISIS_PARAMETER_SPEC.md`의 **Base Case 데이터**를 `SIMULATION_REPRODUCIBILITY.md` 수식에 대입해 검증한 결과입니다. Day 1 지표와 초기 1일 변화율은 **실제 산술 계산값**이며, 60일~365일 장기 전개는 **엔진 미실행 상태의 분석적 예상**임을 명확히 구분합니다.

---

## 1. Day 1 초기 데이터 수리 검산

### 1.1 Day 1 세계 지표 확인 (`산술 검증 완료`)
- **가중치 총합**: `32.00` (`Democratic 16.5`, `Authoritarian 7.8`, `Fragile 7.7`)
- **Day 1 `GlobalStability`**: **`64.07`** (붕괴 국가 `0`, 클러스터 `0`, 최약 지표 페널티 `0`)
- **Day 1 `GlobalDominance`**: **`13.63`** (`hiddenControl` 가중 평균)
- **전역 초기 자원**: `Budget = 120`, `Black Funds = 40`, `Legitimacy = 75`, `Global Exposure = 8`

### 1.2 Day 1 기준 압력 누적 국가 검산 (`산술 검증 완료`)
`CRISIS_PARAMETER_SPEC.md` 및 `BALANCE_AND_PARAMETER_DESIGN.md` 수식에 따라 Day 1부터 매일 압력이 오르는 국가(초기 `Stress >= 50` 또는 `E < 55`)를 점검한다.

| 국가 ID | 초기 E / Stress / minPillar | Day 1 일일 `ΔStress` | Day 1 일일 `ΔcrisisPressure` | 분석 소견 |
| --- | --- | --- | --- | --- |
| `EEU_BALKAN` | `E=46`, `Stress=54`, `min=46` | `+0.045*(55-46) = +0.405` | `Fragile(1.25) × 0 = 0` *(초기 압력 `18` 보유)* | `Stress > 50`으로 `S`가 매일 `-0.16` 하락 → 약 10~15일 후 `minPillar < 45` 진입하며 압력 급가속, **Day 40~55경 첫 위기 발발 예상** |
| `MENA_LEVANT` | `E=48`, `Stress=56`, `min(G)=40` | `+0.045*(55-48) = +0.315` | `Auth(0.75) × (0.35*(45-40)) = +1.31/일` *(초기 `18`)* | Day 1부터 매일 압력 상승(`+1.31/일`) + `S` 하락. **Day 35~50경 첫 지정학/사회 위기 발발 예상** |
| `SAS_UNION` | `E=50`, `Stress=55`, `min(S)=44` | `+0.045*(55-50) = +0.225` | `Fragile(1.25) × (0.35*(45-44)) = +0.44/일` *(초기 `18`)* | `S=44`로 Day 1부터 서서히 악화 → **Day 45~65경 사회 위기 발발 예상** |
| `AFR_NORTH` | `E=48`, `Stress=50`, `min=46` | `+0.315` | 초기 `0` (`18` 보유) | 자체 폭발보다 `MENA_LEVANT` 전염을 받아 **Day 55~75경 2차 전염 위기 예상** |
| `AFR_SUB` | `E=44`, `Stress=52`, `min=44` | `+0.495` | `Fragile(1.25) × (0.35*1) = +0.44/일` (`18` 보유) | 서서히 하락하는 함정 지역(가중치 `1.0`) |

> **검증 결과**: 초기 14개국 데이터는 Day 1에 동시 폭발이 일어나지 않으면서도, 취약 3개 권역(`MENA_LEVANT`, `EEU_BALKAN`, `SAS_UNION`)에서 **Day 35~65 구간에 순차적으로 첫 위기가 점화**되도록 자연스럽게 시차 설계되어 있습니다.

---

## 2. 4가지 운영 전략 비교 (초기 데이터 기반 분석적 예상)

*(※ 아래 장기 전개는 아직 TypeScript 엔진을 실행하지 않은 상태의 **분석적 예상**입니다.)*

| 운영 전략 | 초기 데이터와의 상호작용 (분석적 예상) | 강점 / 승리 가능성 | 구조적 한계 / 실패 지점 |
| --- | --- | --- | --- |
| **1. 개입 없음** *(Laissez-Faire)* | `MENA_LEVANT`·`EEU_BALKAN`·`SAS_UNION`이 Day 35~65 사이 Stage 1→2로 순차 진입. 이후 `33개 엣지`를 타고 `AFR_NORTH`, `CEU_HUB`, `MENA_GULF`로 `trade`/`border` 전염 확산. | 없음 (`NA_CORE`, `WEU_CORE`, `EAS_CORE`는 초반 자율 회복하나 `MENA_GULF` 에너지 의존 링크(`0.80`)가 흔들리면 후반 동반 추락). | **자동 안정화 불가능**. 2개 이상의 클러스터(`유럽-중동`, `인도양-동남아`) 형성 시 `ClusterPenalty` 누적으로 붕괴 예상. |
| **2. 공식 권력 중심** *(Official-Only)* | `WEU_CORE(Off 78)`, `NA_CORE(Off 74)` 기반 예산 유입(`~59/주`)으로 초반 `EEU_BALKAN`, `SAS_UNION` 진압 가능. | 정당성(`Legitimacy 80+`) 유지 및 노출 `0`으로 안정적 중재 가능. | `MENA_LEVANT`(`Sov 1.30`) 및 `EURA_NORTH`(`Sov 1.45`)에서 공식 개입 저항·비용 증가에 막히고, `3슬롯` 한계로 동시다발 위기 시 전염 지연. **지배력(`GlobalDominance`) `13.6` 정체**. |
| **3. 비공개 권력 중심** *(Hidden-Only)* | `MENA_GULF(Hid 20)`, `EURA_NORTH(Sov 1.45, Auth 0.80x)` 같은 권위주의권에서 초반 빠른 장악 가능. | 지연 0~1일의 즉각적 위기 진압 및 빠른 `Hidden Dominance` 상승. | 체제 가중치상 **`Democratic` 비중이 51.6%(16.5/32.0)**에 달함. 핵심 선진국(`NA_CORE`, `WEU_CORE`, `EAS_CORE`, `CEU_HUB`)에 공식 은폐막 없이 비밀 공작 시 `1.45x` 노출 폭탄으로 중반 Tier 2~3 폭로 위험 급증. |
| **4. 공식·비공개 균형** *(Balanced)* | `NA_CORE`·`WEU_CORE`·`CEU_HUB`는 공식 지원(`Budget`)으로 안정화 및 은폐막 확보, `MENA_LEVANT`·`EURA_NORTH`는 비밀 포섭(`0.80x` 노출) 우선 투입. | 체제별 상성(`Democratic→공식 우위`, `Authoritarian→비밀 우위`, `Fragile→상황별 조합`)을 정확히 공략해 안정성·지배력 동시 상승. | 초반 `Black Funds(40)`가 넉넉하지 않아 무분별한 공작 불가. 반드시 `MENA_GULF`/`EURA_NORTH` 등에서 `hiddenControl >= 50` 거점을 확보해야 후반 재원 순환 가능. |

---

## 3. 초기 데이터의 전략적 편향성 검토

1. **체제 비중 균형 (`Democratic 51.6%` vs `Authoritarian 24.4%` vs `Fragile 24.0%`)**:
   - 민주주의 권역 비중이 절반을 넘어, 비밀 권력만 남용하는 전략이 `1.45x` 노출 배율에 막혀 자연스럽게 억제됩니다.
   - 동시에 `MENA_LEVANT`·`EURA_NORTH` 등 권위주의/취약 요충지가 전염의 핵심 길목(`Contagion Crossroads`)에 배치되어, 공식만 고집하면 높은 주권 반발(`Sov 1.30~1.45`)과 지연 시간 때문에 전염을 놓치게 됩니다. **어느 한쪽 전략도 무조건 유리하지 않은 구조입니다.**
2. **잠재적 주의 지점 (엔진 구현 후 첫 튜닝 포인트)**:
   - 초기 `hiddenControl >= 50` 국가가 Day 1에는 `0개`이므로, 플레이어가 초반 `Black Funds 40`을 전부 정보망(`15`)과 여론(`25`)에만 쓰고 거점(`hiddenControl 50+`)을 못 만들 경우 주간 `Black Funds` 유입이 `+8/주`에 묶여 중반 비밀 작전이 답답해질 수 있습니다. → 엔진 실측 시 주간 기본 유입(`8`) 또는 포섭 1회 상승량(`+18~+22`)이 적절한지 최우선 확인이 필요합니다.
   - `MENA_GULF → EAS_CORE / WEU_CORE / SAS_UNION`의 `economic_dep` 3중 링크는 게임 중반 대위기 연출에 훌륭하지만, `MENA_LEVANT → MENA_GULF` 전염 속도가 너무 빠르면 Day 90 이전에 세계 경제가 조기 동반 침체할 위험이 있으므로 링크 가중치(`0.75 / 0.80`) 실측 검증이 필요합니다.

---

## 4. 남아 있는 설계 결정 사항 vs 구현 후 실측 검증 항목

### A. 구현 착수 전/직전에 확정해야 할 남은 설계 결정 사항
1. **초기 정보망 가시성 정책 (1차 프로토타입 UI 기준)**: `WORLD_COUNTRY_DATA.md`에 `intelCoverage(22~60)` 값을 확정했으나, 첫 프로토타입 UI에서 `intelCoverage < 35` 국가(`EEU_BALKAN`, `MENA_LEVANT`, `CAS_STEPPE`, `AFR_NORTH`, `AFR_SUB`, `EURA_NORTH`)의 수치를 실제 `?`로 가릴지, 아니면 반투명 추정 범위로만 표시할지 UI 표현 수준 최종 결정.
2. **분기별 이벤트(Day 90 / 180 / 270)의 1차 프로토타입 포함 범위**: 월간 이사회 감사(`Day 30, 60...`)만 넣고 분기별 대규모 글로벌 쇼크는 2차 마일스톤으로 미룰지 여부.
3. **`Standing Directives` 1차 포함 범위**: 1차 프로토타입에서는 수동 개입 재미 검증에 집중하기 위해 위임 기능을 제외할지, 최소 1개 토글(예방 지원)만 포함할지 결정.

### B. 실제 TypeScript 엔진 구현 후 반드시 실측 검증해야 하는 항목
1. **위기 발발 타이밍 실측**: 무개입 시 첫 3개 위기(`MENA_LEVANT`, `EEU_BALKAN`, `SAS_UNION`)가 실제로 목표 구간(Day 35~65)에 순차 발발하고, 최종 붕괴가 너무 빠르지도(Day < 120) 너무 느리지도(Day > 365 생존) 않은지 실측.
2. **예산·비밀자금 수급 곡선 실측**: 4x 균형 봇 실행 시 `Budget`과 `Black Funds`가 과잉 축적(상한 고착)되거나 초반 60일 내 파산하지 않는지 10개 시드 배치 테스트로 확인.
3. **`Daily Contagion Cap` 및 `MENA_GULF` 연쇄 파급 강도 검증**: 레반트→걸프→동아시아/서유럽 에너지 도미노가 과도한 연쇄 멸망을 부르지 않는지 계수 튜닝.
4. **`T-01 ~ T-08` 인수 테스트 전부 통과 확인** (`PROTOTYPE_ACCEPTANCE_CRITERIA.md`).
