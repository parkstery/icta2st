# CRISIS_PARAMETER_SPEC.md

> **파라미터 관리 원칙**: 본 문서의 모든 초기값은 **Base Case (엔진 구현 전 기준안)**이며, 실제 `src/sim/` 구현 후 `node:test` 배치 시뮬레이션을 통해 검증·조정되어야 하는 후보 값입니다. 모든 상수는 ID·범위·단위·적용 위치·타 파라미터 연관성·대안값을 함께 관리합니다.

---

## 1. 위기 압력 및 격상 모델 파라미터 마스터 테이블

### 1.1 압력 누적 및 발발 상수 (`src/sim/crisis.ts`)

| 파라미터 ID | 설명 | Base Case 초기값 | 허용 범위 | 단위 | 적용 위치 | 타 파라미터 관계 | 변경 시 예상 영향 | 대안값 (Alt) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `CRISIS_PRESSURE_INIT_STABLE` | 안정국(`Stress < 50`) 초기 위기 압력 | `0` | `0 ~ 20` | pt | 국가 초기화 | `CRISIS_THRESHOLD_S0` | 높이면 초반 동시 다발 위기 증가 | `5` |
| `CRISIS_PRESSURE_INIT_FRAGILE` | 취약국(`Stress >= 50`) 초기 위기 압력 | `18` | `0 ~ 35` | pt | `EEU_BALKAN`, `MENA_LEVANT`, `SAS_UNION`, `AFR_NORTH`, `AFR_SUB` | `CRISIS_THRESHOLD_S0`, `CRISIS_THRESHOLD_S1` | Day 1부터 너무 높으면 15일 내 조기 폭발 | `12` / `25` |
| `CRISIS_PRESSURE_GAIN_PILLAR` | 최저 기둥 `< 45` 시 일일 압력 증가 계수 | `0.35` | `0.15 ~ 0.60` | pt/일/부족분 | `stepDay` 7단계 | `CRISIS_REGIME_PRESSURE_MULT` | 높이면 취약국 위기 빈도 급증 | `0.28` / `0.42` |
| `CRISIS_PRESSURE_GAIN_STRESS` | `economicStress > 60` 시 일일 추가 압력 계수 | `0.25` | `0.10 ~ 0.50` | pt/일/초과분 | `stepDay` 7단계 | `STRESS_GAIN_RATE` | 경제 침체→위기 전환 속도 결정 | `0.20` / `0.32` |
| `CRISIS_PRESSURE_DECAY_SAFE` | 안정 구간(`minPillar >= 55 && Stress < 45`) 일일 압력 감소 | `-2.5` | `-5.0 ~ -0.5` | pt/일 | `stepDay` 7단계 | `REGIME_RECOVERY_RATE` | 너무 크면 일시적 원조로 압력이 영구 증발 | `-1.8` / `-3.2` |
| `CRISIS_THRESHOLD_S0` | 잠복 징후(`Stage 0`) 진입 압력 임계치 | `40` | `25 ~ 55` | pt | `stepDay` 7단계 | `intelCoverage` 조기 경보 | 낮추면 조기 경보가 잦아져 피로감 상승 | `35` / `45` |
| `CRISIS_THRESHOLD_S1` | 국지 사건(`Stage 1`) 발발 압력 임계치 | `100` | `80 ~ 130` | pt | `stepDay` 7단계 | `CRISIS_S1_HOLD_DAYS` | 높이면 위기 발발까지 시간 여유 증가 | `90` / `115` |
| `CRISIS_S1_HOLD_DAYS` | 압력 `>= 100` 도달 후 실제 Stage 1 발발까지 필요한 **연속 지속 일수** | `4` | `2 ~ 7` | 일 | `crisisTriggerDays` | `CRISIS_THRESHOLD_S1` | 즉시 발발 방지; 플레이어에게 막판 선제 진압 기회 부여 | `3` / `5` |

### 1.2 격상·지속·해소·재발 방지 상수

| 파라미터 ID | 설명 | Base Case 초기값 | 허용 범위 | 단위 | 적용 위치 | 타 파라미터 관계 | 변경 시 예상 영향 | 대안값 (Alt) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `CRISIS_ESCALATE_S1_TO_S2_DAYS` | Stage 1 미해결 시 Stage 2 격상 필요 일수 | `12` | `7 ~ 20` | 일 | `activeCrises` 타이머 | `CountryStability < 45` 조건 | 짧으면 2x/4x 배속 중 대응 전 격상됨 | `10` / `15` |
| `CRISIS_ESCALATE_S2_TO_S3_DAYS` | Stage 2 미해결 + 인접 위기 연동 시 Stage 3 격상 일수 | `15` | `10 ~ 25` | 일 | `activeCrises` 타이머 | `ClusterPenalty` | 낮추면 지역 연쇄 재앙 빈도 증가 | `12` / `18` |
| `CRISIS_DAILY_DAMAGE_S1` | Stage 1 위기 진행 중 대상 기둥 일일 피해 | `-0.40` | `-0.8 ~ -0.2` | pt/일 | `stepDay` 7단계 | `CountryStability` | 강할수록 소규모 사건 방치 리스크 상승 | `-0.30` / `-0.55` |
| `CRISIS_DAILY_DAMAGE_S2` | Stage 2 위기 진행 중 주요 2개 기둥 일일 피해 | `-0.70` | `-1.2 ~ -0.4` | pt/일 | `stepDay` 7단계 | `Contagion` 활성화 | Stage 2에서 전염과 함께 국가 급락 속도 결정 | `-0.55` / `-0.90` |
| `CRISIS_DAILY_DAMAGE_S3` | Stage 3 위기 진행 중 전 기둥 일일 피해 | `-1.10` | `-1.8 ~ -0.7` | pt/일 | `stepDay` 7단계 | `CollapsedPenalty` | `GlobalStability` 붕괴 속도 직결 | `-0.90` / `-1.35` |
| `CRISIS_RESOLVE_MIN_PILLAR` | 위기 자연 진정 판정에 필요한 원인 기둥 최저값 | `52` | `45 ~ 60` | pt | `resolveDays` 체크 | `CRISIS_RESOLVE_HOLD_DAYS` | 너무 높으면 한번 터진 위기가 안 끝남 | `48` / `55` |
| `CRISIS_RESOLVE_HOLD_DAYS` | 해소 조건 연속 유지 필요 일수 | `5` | `3 ~ 7` | 일 | `activeCrises` 해소 | `CRISIS_COOLDOWN_DAYS` | 일시적 수치 반등으로 위기가 조기 종료되는 것 방지 | `3` / `6` |
| `CRISIS_COOLDOWN_DAYS` | 위기 해소 후 동일 국가 동일 유형 위기 **재발 방지 유예 기간** | `21` | `14 ~ 35` | 일 | `country.cooldown` | `CRISIS_PRESSURE_DECAY_SAFE` | 짧으면 막 끝난 나라에서 바로 다음 날 재발해 불합리함 | `14` / `28` |

### 1.3 체제별 압력 보정값 & 개입 압력 감소량

| 파라미터 ID | 설명 | Base Case 초기값 | 허용 범위 | 단위 | 적용 위치 | 관계 및 영향 | 대안값 (Alt) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `REGIME_PRESSURE_MULT_DEM` | 민주주의국 압력 누적 배율 | `0.85` | `0.7 ~ 1.0` | 배율 | 압력 증가분 곱 | 제도 완충력으로 발발 지연 | `0.80` / `0.95` |
| `REGIME_PRESSURE_MULT_AUTH` | 권위주의국 압력 누적 배율 *(단, 폭발 임계 시 S2 직행 확률/강도 높음)* | `0.75` (억압) / 폭발 시 `S2` 직행 위험 | `0.6 ~ 1.0` | 배율 | 압력 증가분 곱 | 겉보기 평온 착시 후 급폭발 구현 | `0.70` / `0.85` |
| `REGIME_PRESSURE_MULT_FRAG` | 취약국 압력 누적 배율 | `1.25` | `1.0 ~ 1.5` | 배율 | 압력 증가분 곱 | 취약국에서 위기가 더 자주 발생 | `1.15` / `1.35` |
| `INTERVENTION_PRESSURE_DROP_OFFICIAL` | 공식 차관/중재/방화벽/제재 집행 시 `crisisPressure` 즉시 감소 | **`-30`** (`APPROVED`) | `-45 ~ -15` | pt | 공식 작전 완료 | Stage 0 선제 진압 핵심 수단 *(구 후보 `-28` 대체)* | `-28` *(DEPRECATED)* |
| `INTERVENTION_PRESSURE_DROP_COVERT` | 비밀 공작(`여론·포섭·정보`) 집행 시 `crisisPressure` 직접 감소 | **`0`** (`APPROVED`) | `0` 고정 | pt | 비밀 공작 완료 | 직접 감소 차단; 지표 안정화를 통한 간접 진정만 허용 *(구 후보 `-35` 폐기)* | `-35` *(DEPRECATED)* |
| `CRISIS_TIER3_PRESSURE_MULT` | `Global Exposure >= 85` (Tier 3) 시 전 세계 위기 압력 증가 배율 | **`1.25`** (`APPROVED`) | `1.0 ~ 1.5` | 배율 | 압력 증가분 곱 | Tier 3 신뢰 붕괴 시 위기 확산 가속 | `1.15` / `1.35` |

---

## 2. 위기 발생·격상·해소 복합 조건 (단순 임계 트리거 방지)

위기는 단순히 `pressure >= 100`이 된 그 순간 1프레임 만에 터지지 않는다. 아래 3중 조건을 결합한다.
1. **발발 조건 (`Stage 1` 진입)**: `crisisPressure >= 100` AND `triggerBreachDays >= 4일` AND `crisisCooldownDays === 0`.  
   *(단, `intelCoverage >= 70`인 국가는 4일의 유예 기간 동안 "D-3 임박" 정밀 경보를 받아 선제 봉합 가능)*
2. **체제별 비대칭 발발**: `Authoritarian` 국가는 평소 압력이 천천히 쌓이지만(`0.75x`), `economicStress >= 75` 상태에서 발발할 경우 Stage 1을 건너뛰고 **즉시 `Stage 2` 체제 폭발**로 시작할 수 있다.
3. **격상 조건 (`Stage 1 → 2`)**: `activeDays >= 12` **AND** (`CountryStability < 45` **OR** 인접국 1곳 이상 동시 위기). 즉, 플레이어가 이미 개입해 `CountryStability`를 `45` 위로 끌어올리고 있다면 `12일`이 지나도 강제 격상되지 않고 진정 국면으로 넘어간다.

---

## 3. 4대 위기 유형별 차별화 명세

모든 위기는 발발 시점의 **가장 취약한 기둥**에 따라 4가지 유형 중 하나로 결정되며, 체제와 경제 구조에 따라 파급 양상과 해법이 갈린다.

| 위기 유형 | 발발 주원인 | Stage 1 → 2 → 3 진행 양상 | 주변국 파급 경로 | 유효 플레이어 개입 (공식 vs 비밀) | 국가 체제/경제별 결과 분기 |
| --- | --- | --- | --- | --- | --- |
| **1. 경제 위기 (`ECONOMIC`)** | `E < 42` 또는 `Stress > 65` | S1: 유동성 경색/물가 급등<br>S2: 은행·산업 연쇄 도산<br>S3: 공급망 마비 & `Stress` 폭발 | `trade` 및 `economic_dep` 링크를 통해 교역국 `E`를 직접 끌어내림 | **공식**: 긴급 경제 차관, 교역 방화벽<br>**비밀**: *(직접 해결 약함 — 단기 자금 수혈은 가능하나 `E` 근본 회복엔 한계)* | **Trade Hub**는 전 세계 동반 침체 유발 / **Resource**국은 가격 충격 후 반등 가능 / **강제 봉합** 남용 시 `E -6` 역효과 |
| **2. 정치적 위기 (`POLITICAL`)** | `P < 38` 또는 스캔들/불신 | S1: 의회 교착·각료 사퇴<br>S2: 정권 불신임·군부 동요<br>S3: 체제 전복·권력 공백 | `bloc` 링크로 동맹국 `P` 하락, `border`로 난민/치안 불안 | **공식**: 외교 중재, 거버넌스 지원<br>**비밀**: **엘리트 비공개 포섭** (최고 효율), 정적 제거 | **Democratic**: 조기 선거·정권 교체로 기존 공식 협정 백지화 위험 / **Authoritarian**: 쿠데타·내전으로 급변 |
| **3. 사회적 위기 (`SOCIAL`)** | `S < 40` 또는 `Stress > 60` 누적 | S1: 부분 파업·국지 시위<br>S2: 전국 총파업·폭동<br>S3: 치안 붕괴·내전 직전 | `border` 링크를 통해 인접국 `S`와 `G`로 직접 월경 전염 | **공식**: 평화유지/치안 중재 (지연 2일)<br>**비밀**: **여론·정보 흐름 공작** (즉시 진정) | **Democratic**: 비밀 여론 조작 시 `Exposure 1.45x` 폭로 위험 / **Fragile**: 치안 마비로 곧바로 `POLITICAL` 위기 합병 |
| **4. 지정학적 위기 (`GEOPOLITICAL`)** | `G < 38` 또는 `tension` 상대국 Stage 2+ | S1: 국경 무력시위·영공 침범<br>S2: 국지 교전·해협/국경 봉쇄<br>S3: 역내 대리전·교역로 차단 | `tension` + `border` + `economic_dep` 동시 타격(해협/수송로 마비) | **공식**: 다자간 평화유지·조건부 제재<br>**비밀**: 배후 무기/자금 차단·강제 봉합 | **Contagion Crossroads** 태그 국가는 주변 3~4개국 `G`와 `E` 동시 타격 / **Council Pillar** 개입 시 글로벌 긴장 고조 |

---

## 4. 변경 이력 (`REVIEW_RESOLUTION.md` 정합)
- **2026-12-02 (`REQ-03`, `REQ-05` 승인 반영)**: `INTERVENTION_PRESSURE_DROP_OFFICIAL`을 `-30`으로 확정, `INTERVENTION_PRESSURE_DROP_COVERT`를 `0`(비밀 개입 직접 압력 감소 금지)으로 확정(기존 `-28 / -35` 후보 폐기), Tier 3(`Exposure >= 85`) 전 세계 위기 압력 `+25%`(`1.25x`) 상수 추가.
