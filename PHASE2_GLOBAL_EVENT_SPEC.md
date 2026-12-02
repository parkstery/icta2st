# PHASE2_GLOBAL_EVENT_SPEC.md — Phase 2 글로벌 이벤트 레이어 상세 설계서

- **문서 상태**: `SPECIFICATION FOR REVIEW` (구현 승인 전 검토용 상세 설계서 — 코드 및 기존 기준 문서 무수정)
- **연계 문서**: `PHASE2_CHANGE_SPECIFICATION.md`, `BALANCE_DECISION_EXPERIMENTS.md`, `SIMULATION_REPRODUCIBILITY.md`, `REVIEW_RESOLUTION.md`
- **목적**: Phase 1에서 제외되었던 **글로벌 이벤트 레이어(`Global Event Layer`)**를 결정론적이고 국가 배열 순서에 독립적이며 `REQ-01~06`과 완벽히 양립하는 엔진 모듈(`src/sim/events.ts`)로 설계한다.

---

## 1. 설계 목표 및 불변 제약 조건

1. **전략적 긴장 유지 (`BA-02`)**:
   - `NATURAL_RECOVERY_PILLAR_CAP = 75`와 결합하여 중후반 `Official Budget 350` 장기 포화(`175~260일 → ~20일`)를 해소하고, 후반(`Day 181~365`) 능동 대응 밀도를 확보한다.
   - `Balanced`, `Official-Only` 플레이어가 적절한 대응 시 `Gate(>=55)`를 안정적으로 통과하되, 무대응·과도한 은폐 편중 시 위기 연쇄가 촉발되어야 한다.
2. **완전한 결정론 및 순서 독립성 (`T-01`)**:
   - 동일 `seed`에서는 동일 일자에 동일 이벤트와 동일 국가가 타격되어야 한다.
   - `state.countries` 배열 순서를 섞어도 결과(`country` 정렬 후 타깃 스코어링 및 PRNG 소모)가 **소수점 끝자리까지 100% 동일**해야 한다.
3. **기존 승인 규칙(`REQ-01~06`) 비침해**:
   - 이벤트는 `Black Funds`, `hiddenControl`, `localSuspicion`, `globalExposure`를 직접 증감하지 않는다(`REQ-01`, `REQ-03` 보존).
   - 위기 압력 누적만 가중하며, **공식 개입 `-30` / 비밀 개입 `0` 규칙(`REQ-05`)**과 **`Stage 1` 발발 지연(`4일 연속 >= 100`)**을 우회하지 않는다.
   - 브리핑 및 뷰 DTO에서 `intelCoverage < 70` 국가의 실제 수치(`actualValue`)를 절대 노출하지 않는다(`REQ-02` 보존).
4. **말기 불공정 즉사 방지 (`DEC-03`)**:
   - `BALANCE_DECISION_EXPERIMENTS.md` §4에서 확인된 D300 **6개국 동시 타격**의 말기 `Gate` 탈락(`Opt-S` 2/11 실패)을 방지하기 위해, 회당 타깃 수 상한을 **`4~5개국`**(특히 5번째 말기 이벤트는 **`최대 4개국`**)으로 제한하고 최종 발생 가능일을 **`Day 315` 이하**로 제한해 최소 `50일+`의 대응·복구 시간을 보장한다.

---

## 2. `stepDay` 파이프라인 통합 위치 및 실행 순서

Phase 1의 9단계 파이프라인에서 **`4. [Monthly]` 직후, `preDriftSnapshot` 및 `5. [Drift]` 직전**에 `[GlobalEvent]` 단계를 배치한다.

```text
stepDay(prevState, playerCommands):
  0. [Cooldown]  activeModifiers, crisisCooldownDays, scandalCooldownDays 차감
  1. [Input]     플레이어 명령 원자적 검증·등록
  2. [Resolve]   만료 작전 해결 & localSuspicion / 스캔들 처리
  3. [Weekly]    (day % 7 === 0) Budget / BF-1 / Exposure / Blowback 정산
  4. [Monthly]   (day % 30 === 0) 월간 이사회 감사 (직전 30일 평가)
  4.5[Event]     ★ 신규: 예정된 글로벌 이벤트 트리거 & 타깃 지표/압력 적용 (clamped 0..100)
  --- preDriftSnapshot 생성 (Event 반영 후, Drift/Cascade 순서 독립성 보장) ---
  5. [Drift]     내부 인과 드리프트 & 자연 회복 (Pillar Cap 75 적용)
  6. [Cascade]   Double-Buffered 5종 링크 전염 (Daily Cap 적용)
  7. [Crisis]    crisisPressure 갱신 & Stage 0~3 발발/격상/해결
  8. [Metrics]   GlobalStability & GlobalDominance 재계산
  9. [EndCheck]  패배 조건 & Day 365 Gate/Grade 판정
```

- **배치 근거**:
  1. `4. [Monthly]` 이후 배치: Day 60/120 등 월간 감사일과 이벤트일이 겹치더라도, 감사 직후에 이벤트가 발동하여 **당일 예측 불가능한 이중 감점을 방지**하고 다음 30일 대응 기회를 부여한다.
  2. `preDriftSnapshot` 이전 배치: 이벤트 피해가 반영된 직후 스냅샷을 기준으로 `[Drift]`와 `[Cascade]`가 연산되므로, 당일부터 인과 드리프트(`economicStress` 상승 등)와 전염/위기 압력 계산이 일관성 있게 맞물린다.

---

## 3. 발생 주기 및 결정론적 스케줄링 규격

### 3.1 분기별 5개 윈도우 (캠페인당 총 5회, 최소 간격 `>= 45일`)

| 슬롯 | 허용 윈도우 (`[minDay, maxDay]`) | 직전 슬롯과의 최소 간격 | 최대 타깃 수 | 비고 |
| --- | --- | --- | --- | --- |
| **Window 1 (`W1`)** | `Day 52 ~ 66` | — | `5개국` | 초반 안정화 직후 첫 거시 충격 |
| **Window 2 (`W2`)** | `Day 112 ~ 128` | `46일` (`112 - 66`) | `5개국` | 2분기 중반 확장기 견제 |
| **Window 3 (`W3`)** | `Day 174 ~ 190` | `46일` (`174 - 128`) | `5개국` | 캠페인 반환점 대립 심화 |
| **Window 4 (`W4`)** | `Day 236 ~ 252` | `46일` (`236 - 190`) | `5개국` | 후반부 예산·대응력 시험 |
| **Window 5 (`W5`)** | `Day 296 ~ 312` | `44~46일` *(296→297 보정 시 `>=45일`)* | **`4개국`** | 연말 최종 시험 (`Day 315` 이전 종료 → 최소 `53일` 복구창) |

> **간격 보정 규칙**: `W5` 시작일을 `Day 297 ~ 312`로 설정하면 모든 인접 윈도우 간 최소 거리가 `45일` 이상(`112-66=46`, `174-128=46`, `236-190=46`, `297-252=45`)으로 수학적 보장된다.

### 3.2 시드 기반 스케줄 생성 규칙 (`createInitialState` 시점 1회 생성)
- `createInitialState(seed)` 호출 시 `state.rngState`를 사용해:
  1. **고정 거시 진행 순서 배정**: 5개 윈도우(`W1 → W5`)에 걸쳐 5종 아키타입(`EVT_TRADE_DISRUPTION → EVT_DEBT_ENERGY_SHOCK → EVT_GEOPOLITICAL_FLASHPOINT → EVT_RESOURCE_MIGRATION_CRISIS → EVT_FINANCIAL_CONTAGION`)을 캠페인당 **중복 없이 각 1회씩** 배정한다. (초반 `W1` 취약 상태에서의 부채/이주 쇼크 연쇄 조기 붕괴를 방지하고 분기별 거시 서사를 보존한다.)
  2. **발동 일자 추출**: 각 윈도우 `[minDay, maxDay]`에서 시드 PRNG로 균일 정수 `day = minDay + Math.floor(r * (maxDay - minDay + 1))`를 추출한다.
  3. **상태 저장**: 생성된 `ScheduledGlobalEvent[]`는 `state.globalEventSchedule`에 저장된다. 따라서 세이브/로드(`T-07`, `T-12`) 시 미래 이벤트 일자와 유형이 100% 그대로 보존된다.

---

## 4. 5대 글로벌 이벤트 아키타입 상세 명세

모든 타깃 후보 선정은 **`countries`를 `id` 오름차순으로 정렬한 뒤** 평가하여 배열 순서 독립성을 보장한다.

| 이벤트 ID (`GlobalEventType`) | 명칭 & 서사 테마 | 타깃 선정 규칙 (최대 타깃 수) | 기본 피해량 (`P/E/S/G`) | `stress` / `crisisPressure` |
| --- | --- | --- | --- | --- |
| **`EVT_TRADE_DISRUPTION`** | **글로벌 공급망·교역 경색**<br>해상 운송망 병목 및 관세 분쟁 확산 | `economyProfile === 'Trade/Finance Hub'` 국가 전원(`NA_CORE, CEU_HUB, EAS_CORE, SEA_MARITIME`) + `trade` 링크 수 최상위 `Diversified` 국가(`WEU_CORE` 우선) → **최대 `5개국`** | `E -8`, `P -3`, `S -4`, `G -2` | `economicStress +6`<br>`crisisPressure +18` |
| **`EVT_DEBT_ENERGY_SHOCK`** | **신흥국 부채·에너지 쇼크**<br>차입 금리 급등 및 에너지 수입 비용 폭등 | `economicStress >= 35` 또는 `Fragile` 권역 중 `(economicStress * 1.2 + (100 - economicHealth))` 상위 정렬(`WEU_CORE, EEU_BALKAN, MENA_LEVANT, SAS_UNION, LATAM_SOUTH` 중심) → **최대 `5개국`** | `E -9`, `P -6`, `S -7`, `G -3` | `economicStress +8`<br>`crisisPressure +22` |
| **`EVT_GEOPOLITICAL_FLASHPOINT`** | **강대국 지정학 대립 격화**<br>군사적 긴장 고조 및 전략 회랑 봉쇄 위협 | `Council Pillar` 태그 보유국 + `tension` 링크 가중치 합 상위국(`NA_CORE, EURA_NORTH, MENA_GULF, EAS_CORE, CAS_STEPPE` 중심) → **최대 `5개국`** | `E -6`, `P -7`, `S -4`, `G -10` | `economicStress +5`<br>`crisisPressure +22` |
| **`EVT_RESOURCE_MIGRATION_CRISIS`** | **자원·식량·이주 연쇄 압력**<br>기후·원자재 충격에 따른 국경 이동 급증 | `Fragile` 체제 국가 + `border` 링크로 직접 연결된 고가중치 접경국(`AFR_NORTH, AFR_SUB, MENA_LEVANT, SAS_UNION, WEU_CORE` 중심) → **최대 `5개국`** | `E -7`, `P -6`, `S -9`, `G -5` | `economicStress +7`<br>`crisisPressure +24` |
| **`EVT_FINANCIAL_CONTAGION`** | **글로벌 금융 유동성 경색**<br>단기 유동성 경색 및 핵심 시장 동반 조정 | `(globalWeight * 12 + economicStress * 0.5)` 상위 국가 중 `crisisCooldownDays === 0`인 국가 우선(단, `W5` 배치 여부와 무관하게 **최대 `4개국`**으로 제한해 동시 붕괴 방지) | `E -9`, `P -5`, `S -6`, `G -4` | `economicStress +7`<br>`crisisPressure +20` |

> **비고 (`W5` 안전장치)**: 어떤 아키타입이 5번째 슬롯(`W5`, `Day 297~312`)에 배정되더라도, `W5` 슬롯의 `maxTargets` 상한 `4개국`이 우선 적용되어 연말 `6개국` 동시 붕괴를 구조적으로 차단한다.

---

## 5. 완충·상호작용 규칙 및 경계 조건

1. **사전 공식 방어막 감쇄 (`ActiveModifier` 시너지)**:
   - 타깃 국가에 **`TRADE_FIREWALL`**이 활성 상태(`remainingDays > 0`)이면, `EVT_TRADE_DISRUPTION` 및 `EVT_FINANCIAL_CONTAGION`의 `economicHealth` 하락과 `economicStress` 상승량에 **`0.60x` (`-40%` 방어)** 적용.
   - 타깃 국가에 **`PEACEKEEPING`**이 활성 상태이면, `EVT_GEOPOLITICAL_FLASHPOINT` 및 `EVT_RESOURCE_MIGRATION_CRISIS`의 `socialStability`·`geopoliticalSecurity` 하락량에 **`0.60x` (`-40%` 방어)** 적용.
   - 타깃 국가에 **`ECONOMIC_LOAN`**이 활성 상태이면, `EVT_DEBT_ENERGY_SHOCK`의 `economicHealth`·`economicStress`·`crisisPressure` 영향에 **`0.70x` (`-30%` 완충)** 적용.
2. **위기 쿨다운 존중 (`crisisCooldownDays > 0`)**:
   - 최근 위기를 종결하고 쿨다운 중인 국가는 충격 시 `crisisPressure` 증가량을 **`0.50x`**로 적용하고, `triggerBreachDays`를 강제 증가시키지 않는다.
3. **범위 클램핑**:
   - 모든 지표(`P, E, S, G, economicStress, crisisPressure`)는 적용 즉시 `clamp(val, 0, 100)` 처리한다.
4. **비침해 원칙**:
   - 글로벌 이벤트는 `hiddenControl`, `localSuspicion`, `globalExposure`, `officialBudget`, `blackFunds`, `legitimacy`를 **직접 가감하지 않는다**.

---

## 6. `REQ-02` 정보 은닉 준수 브리핑 및 TypeScript 스키마 명세

### 6.1 브리핑 생성 규칙 (`BriefingEntry`)
- **`public` 채널 (`category: 'crisis'` 또는 `'event'`)**:
  - 이벤트 제목, 세계 거시 원인 요약, **영향권 국가명 목록**만 공개한다.
  - 국가별 실제 지표(`P/E/S/G`, `economicStress`, `crisisPressure`)나 정확한 수치 변동폭은 **절대 포함하지 않는다** (`REQ-02` 위반 방지).
- **`classified` 채널**:
  - `intelCoverage >= 70`(`HIGH`)인 타깃국에 한해서만 `"NA_CORE: E-8.0, 압력+18.0"` 등 정밀 피해 내역을 기록한다.
  - `intelCoverage < 70`(`LOW` / `MEDIUM`)인 타깃국은 `"EEU_BALKAN: 충격 관측 (정보 부족 — 정밀 수치 미확인)"`으로 마스킹한다.

### 6.2 TypeScript 타입 정의 (구현 기준안)

```ts
export type GlobalEventType =
  | 'EVT_TRADE_DISRUPTION'
  | 'EVT_DEBT_ENERGY_SHOCK'
  | 'EVT_GEOPOLITICAL_FLASHPOINT'
  | 'EVT_RESOURCE_MIGRATION_CRISIS'
  | 'EVT_FINANCIAL_CONTAGION';

export interface ScheduledGlobalEvent {
  id: string;
  slotIndex: 1 | 2 | 3 | 4 | 5;
  triggerDay: number;
  type: GlobalEventType;
  maxTargets: number;
  executed: boolean;
}

export interface GlobalEventRecord {
  id: string;
  day: number;
  type: GlobalEventType;
  title: string;
  affectedCountryIds: CountryId[];
}
```

- `CampaignState` 확장 필드:
  - `globalEventSchedule: ScheduledGlobalEvent[]`
  - `globalEventHistory: GlobalEventRecord[]`
- `CampaignView` (UI Projection DTO) 확장 필드:
  - `recentGlobalEvents: GlobalEventRecord[]` (최근 발생 이벤트의 공개 이력 — `affectedCountryIds`만 포함, 실제 국가 수치 미포함)
