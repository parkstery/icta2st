# PHASE2_VALIDATION_AND_TEST_PLAN.md — Phase 2 검증 등록 및 테스트 계획서

- **문서 상태**: `SPECIFICATION FOR REVIEW` (구현 승인 전 검토용 검증·테스트 계획서 — 기존 코드 및 `PROTOTYPE_ACCEPTANCE_CRITERIA.md` 무수정)
- **대상 범위**: `CHANGE-01` (`OP_ELITE_COOPT = 26 BF`), `CHANGE-02` (`NATURAL_RECOVERY_PILLAR_CAP = 75`), `ADD-01` (글로벌 이벤트 레이어), `ADD-02` (`BA-03` 실패 시나리오 공식 등록)
- **원칙**:
  1. 승인된 `REQ-01 ~ REQ-06`의 패배 임계치·Blowback·정보은닉·위기압력 규칙은 일절 완화하지 않는다.
  2. 기존 `T-01 ~ T-08` 인수 기준과의 연속성을 명시하고, Phase 2 추가 테스트(`T-09 ~ T-12`)와 11시드 회귀 매트릭스를 정의한다.

---

## 1. BA-03 공식 실패 시나리오 영구 등록 명세 (`ADD-02`)

기존 `PROTOTYPE_ACCEPTANCE_CRITERIA.md`의 `T-08`은 `Hidden-Only`가 `Exposure 85~100`으로 해체되는 단일 실패만 가정했으나, `REQ-05`(비밀 작전 직접 압력 감소 `0`)가 확정됨에 따라 **두 가지 서로 다른 전략 실패 경로를 별개의 공식 검증 시나리오로 영구 등록**한다. 두 시나리오 모두 패배 조건을 절대 완화하지 않는다.

### 1.1 공식 등록 테이블

| 공식 시나리오 ID | 시나리오 명칭 (`policies.ts`) | 검증 목적 및 분류 | 적용 정책 조건 | 필수 통과 판정 (Pass Criteria — 완화 금지) | Phase 1 실측 기준값 (11시드) |
| --- | --- | --- | --- | --- | --- |
| **`VAL-FAIL-01`** (`T-08A`) | **`Hidden-Only`**<br>*(순수 비밀 편중)* | **`REQ-05` 구조 제약 스트레스 시나리오**<br>(공식 위기 대응 없이 비밀 수단 단독으로 세계 안정성 방어 불가 증명) | • 공식 액션 `0회`<br>• 위기 시 `OP_BLACK_SEAL (50 BF)`, 평시 `OP_ELITE_COOPT (26 BF)`/`OP_COVERT_PUBLIC (25 BF)`만 실행<br>• `OP_COVER_UP` 미사용 | 1. `finalState.status === 'defeat'`<br>2. `finalState.defeatReason === 'GLOBAL_COLLAPSE_CHRONIC'`<br>3. `finalState.day <= 120` *(조기 만성 붕괴)*<br>4. 복수 시드(5+)에서 `100%` 재현 | 패배율 **`11/11`**, `GLOBAL_COLLAPSE_CHRONIC`, 종료일 **`98.0` (`std 0.0`)**, `GS 16.42`, `Exp 15.04`, 활성 위기 `9.0` |
| **`VAL-FAIL-02`** (`T-08B`) | **`Covert-Overreach`**<br>*(무은폐 비밀 남용)* | **`Exposure` & `Legitimacy` 통제 실패 시나리오**<br>(공식 최소 방어로 세계 붕괴는 막았으나, 은폐·커버업 없이 민주국 비밀 공작 남용 시 Blowback으로 조직 해체됨을 증명) | • 위기 방어용 최소 공식 개입(`OFF_ECONOMIC_LOAN`/`OFF_PEACEKEEPING`) 허용<br>• `Democratic` 중심 무은폐 `OP_COVERT_PUBLIC (25 BF)` 반복<br>• `OP_COVER_UP` 미사용 | 1. `finalState.status === 'defeat'`<br>2. `defeatReason === 'ICTA_DISSOLVED_LEGITIMACY' \|\| defeatReason === 'ICTA_DISSOLVED_EXPOSURE'`<br>3. `organization.globalExposure >= 85` *(Tier 3 진입)*<br>4. 복수 시드(5+)에서 `100%` 재현 | 패배율 **`11/11`**, `ICTA_DISSOLVED_LEGITIMACY`, 종료일 **`337.9` (`315~350`)**, `Exp 95.15`, `Leg 0.00`, 스캔들 `3.0` |

> **등록 규정**: `26 BF` 적용 후에도 `Hidden-Only`는 공식 위기 압력 감소가 `0`이고 `OP_BLACK_SEAL (50 BF)` 비용이 불변이므로 여전히 Day ~98 전후 `GLOBAL_COLLAPSE_CHRONIC`으로 패배해야 하며, `Covert-Overreach`는 `OP_COVERT_PUBLIC (25 BF)` 중심이므로 동일하게 `Exposure >= 85` 및 `Legitimacy 0` 해체에 도달해야 한다.

---

## 2. Phase 1 기존 테스트(`T-01 ~ T-08`) 영향도 및 갱신 명세

| 테스트 ID | Phase 1 검증 대상 | Phase 2 변경 영향 | Phase 2 테스트 갱신 계획 |
| --- | --- | --- | --- |
| **`T-01`** | 결정론 & 배열 순서 독립성 | `globalEventSchedule` 및 이벤트 타깃 선정 로직 추가 | `countries` 순서 셔플 + 동일 시드에서 **이벤트 발동일, `globalEventHistory`, `P/E/S/G`, `activeCrises` 소수점 끝자리 100% 일치** 검증 추가 |
| **`T-02`** | 10시드 365일 완주, 경계값, `<50ms` | 5회 글로벌 이벤트 추가 연산 | 10~11시드 실행 시간 `< 50ms/run` 유지 및 이벤트 직후 모든 지표 `[0, 100]` 경계 준수 검증 |
| **`T-03`** | 전염 Cap & 2-Hop `0.30x` | **무영향** | Phase 1 단언문 100% 그대로 유지 |
| **`T-04`** | `Budget` & `BF-1` 이중 자원 회계 | `OP_ELITE_COOPT` `35 → 26` | Day 1 `OP_ELITE_COOPT(26)` 실행 시 잔액 **`14 BF`** 검증(기존 `5 BF` 단언 갱신) + 1회차 후 **1주 뒤(`+6 → 20 BF`) `OP_INTEL_INFILTRATE (15)`**, **2주 뒤(`+12 → 26 BF`) 2연속 `OP_ELITE_COOPT` 가능** 검증 추가; `BF-1` 수입(`+6/+2`, Tier 2 `+0.5`) 단언은 불변 |
| **`T-05`** | 선택 분화 & `REQ-05` 압력 감소 | **무영향** | Phase 1 단언문 100% 그대로 유지 |
| **`T-06`** | `Laissez-Faire` 방치 붕괴 | 이벤트 활성 시 더 빠르거나 동일하게 붕괴 | 5시드(`+`11시드) 모두 `status === 'defeat' || GS < 40` (`0%` 생존) 유지 확인 |
| **`T-07`** | Day 120 Save/Load 연속성 | `globalEventSchedule`, `globalEventHistory` 포함 | Day 120(또는 `W2` 직전/직후) 저장·복원 후 **잔여 W3~W5 이벤트 일자·유형·최종 상태 100% 일치** 검증 |
| **`T-08`** | 단일 전략 스팸 방지 (`Balanced` vs 단일) | `26 BF` + `cap75` + `Events` + `BA-03` 분리 | `Official-Only`: `Gate PASS` & `Grade C (Dom < 35)`<br>`T-08A (Hidden-Only)` & `T-08B (Covert-Overreach)`: §1 표 기준<br>`Balanced`: `Gate PASS`, **`Grade A` 달성 (`Dom >= 50`)**, `Budget` 포화 일수 대폭 감소 확인 |
| **`REQ-02~05`** | `intelCoverage`, `localSuspicion`, 감사 | **무영향** (단 `REQ-02` 이벤트 브리핑 은닉 추가) | 기존 단위 테스트 100% 유지 + 이벤트 브리핑 은닉 검증은 `T-10`에 추가 |

---

## 3. Phase 2 신규 단위·통합 테스트 계획 (`T-09 ~ T-12`)

### 3.1 `[T-09]` 자연 회복 상한 (`NATURAL_RECOVERY_PILLAR_CAP = 75`) 단위·장기 검증
1. **단위 테스트 — 상한 `75` 정지 및 `75` 초과 값 보존**:
   - 조건 A: 무위기 `Democratic` 국가의 기둥을 `[74.9, 75, 75, 75]`로 설정 후 10틱 `applyInternalDrift` 실행 → 최저 기둥은 **`75.0`에 정확히 정지**(`75.15`로 초과하지 않음).
   - 조건 B: 초기부터 `[80, 82, 76, 78]`(`> 75`)인 국가는 `applyInternalDrift` 실행 후에도 **`80/82/76/78`에서 깎이지 않고 보존**됨.
   - 조건 C: 무위기 `Democratic` 국가의 기둥이 `[60, 75, 75, 75]`일 때 `75` 미만 구간에서는 **감쇠 없이 정상 속도(`+0.25/일`)**로 회복됨을 확인 (`cap75` vs `damp70` 차이).
2. **장기 통합 검증 (무이벤트 대조)**:
   - 이벤트 비활성 조건에서 `Official-Only` 365일 실행 시 `D365 GS`가 Phase 1(`80.88`)이 아닌 **`69.5 ~ 72.5`** 구간에 수렴하고, 어떤 국가도 자연 회복만으로 `75`를 넘지 않음을 확인.

### 3.2 `[T-10]` 글로벌 이벤트 레이어 검증 (`src/sim/events.ts`)
1. **스케줄 불변식 (11개 시드)**:
   - `createInitialState(seed)` 생성 시 `globalEventSchedule` 길이가 정확히 `5`이며, 5종 아키타입(`EVT_TRADE_DISRUPTION` 등)이 **중복 없이 각 1회** 포함된다.
   - 각 슬롯 `triggerDay`가 정의된 윈도우(`[52..66]`, `[112..128]`, `[174..190]`, `[236..252]`, `[297..312]`) 내에 있고, **인접 이벤트 간격 `>= 45일`**, **최종 이벤트 `triggerDay <= 315`**를 만족한다.
   - `W5` 슬롯의 `maxTargets <= 4`, 나머지 슬롯 `maxTargets <= 5`를 만족한다.
2. **타깃 완충 및 비침해 규칙**:
   - `TRADE_FIREWALL` 활성 국가는 `EVT_TRADE_DISRUPTION` 경제 피해를 **`0.60x`**만 받는다.
   - `PEACEKEEPING` 활성 국가는 `EVT_GEOPOLITICAL_FLASHPOINT` 사회/지정학 피해를 **`0.60x`**만 받는다.
   - `crisisCooldownDays > 0` 국가는 이벤트 `crisisPressure` 증가가 **`0.50x`**로 제한된다.
   - 이벤트 발동 전후 `blackFunds`, `hiddenControl`, `localSuspicion`, `globalExposure`, `officialBudget`, `legitimacy`가 **이벤트 자체에 의해 직접 증감되지 않음 (`Δ = 0`)**을 단언.
3. **`REQ-02` 브리핑 은닉 검증**:
   - 타깃국 중 `intelCoverage < 70`인 국가에 대해 `eventsToday`의 `public` 및 `classified` `BriefingEntry.detail`에 해당 국가의 실제 `P/E/S/G` 또는 `crisisPressure` 수치가 포함되지 않음을 검증.
   - `intelCoverage >= 70` 타깃국만 `classified` 브리핑에 정밀 수치 포함.
4. **감사-이벤트 비간섭 순서 검증**:
   - `triggerDay`를 강제로 `Day 60`으로 맞춘 상태에서 `Day 60` 월간 감사 기록(`monthlyAudits`)이 **이벤트 적용 직전 `GS`**를 기준으로 산정되었음을 검증.

### 3.3 `[T-11]` `OP_ELITE_COOPT = 26 BF` 및 `Grade S` 달성·변별력 검증
1. **비용 & 잔액 검증**:
   - `getCovertActionCost('OP_ELITE_COOPT', exp) === 26` (`Tier 0~3` 동일), `OP_COVERT_PUBLIC === 25`.
   - `26 BF`에서 실패 시 전액(`26 BF`) 몰수 + `localSuspicion +15` + `Exposure +5`.
2. **`Grade S` 도달 가능성 및 실수 변별력 (멀티 시드)**:
   - **표준 `Balanced` (11시드, 이벤트 포함)**: `Gate 11/11` 통과, **`Grade S` 과잉 남발 금지 (`S <= 1/11`)**, `Grade A` 주력(`>= 7/11`), `GlobalDominance` 평균 **`53 ~ 57`**.
   - **최적화 `Opt-S` (11시드, `Exposure < 40` 정밀 통제 + `W5<=4` 이벤트 포함)**: 최소 **2시드 이상 `Grade S (Dom >= 60 && Exp < 40)` 달성**, `Gate >= 10/11` (`W5 4국 상한` 적용 효과 확인).
   - **스캔들 페널티 단언**: `seed=20261201` 또는 `S` 달성 시드에서 Day 160 강제 스캔들(`localSuspicion = 55 + Coopt`) 투입 시 **`Grade S`에서 탈락 (`<= Grade A`)**함을 검증.

### 3.4 `[T-12]` Save/Load `SAVE_SCHEMA_VERSION = 2` 및 마이그레이션 검증
1. **`v2` 라운드트립**: `globalEventSchedule`, `globalEventHistory`, `nextEntitySeq`가 `serializeState → deserializeState` 후 무중단 실행과 100% 일치.
2. **`v1` 구버전 세이브 처리 (정책 확정 후 적용)**:
   - *(마이그레이션 어댑터 채택 시)* `schemaVersion: 1` JSON 로드 시 `day` 이후 윈도우에 해당하는 `globalEventSchedule`을 결정론적으로 생성해 크래시 없이 복원됨을 검증.
   - `schemaVersion: 999` 또는 손상 JSON 입력 시 `SaveFormatError` 발생 유지.

---

## 4. 11시드 다중 시드 통계 회귀 가드레일 (Phase 2 승인 게이트)

Phase 2 코드 구현 직후 고정 11시드(`[20261201, 101, 202, 303, 404, 505, 606, 707, 808, 909, 1010]`)에서 아래 **집계 가드레일**을 모두 충족해야 Phase 2 엔진을 통과 판정한다.

| 검증 시나리오 | `Gate` 통과율 | `Grade` 분포 기대 범위 | `GS` 평균 기대 대역 | `Dominance` 평균 기대 대역 | `Budget 350` 포화 일수 기대 |
| --- | --- | --- | --- | --- | --- |
| **`Balanced`** (`26 BF + cap75 + Events`) | **`11 / 11` (100%)** | `A` 주력 (`>= 8/11`), `S` 억제 (`0~1/11`) | **`70.0 ~ 75.5`** | **`52.0 ~ 57.5`** | **`<= 35일`** *(Phase 1 `175일` 대비 80%+ 감소)* |
| **`Opt-S`** (`26 BF + cap75 + Events`, `Exp<40`) | **`>= 10 / 11`** *(W5 4국 상한 검증)* | **`S >= 2 / 11`** (`>= 18%`), 나머지 `A` | **`>= 63.0`** | **`56.0 ~ 61.0`** | **`<= 40일`** |
| **`Official-Only`** (`cap75 + Events`) | **`11 / 11` (100%)** | **`C 11 / 11`** (`Dom < 35`) | **`69.0 ~ 74.5`** | **`13.0 ~ 15.0`** | **`<= 80일`** *(Phase 1 `260일` 대비 70%+ 감소)* |
| **`Laissez-Faire`** (`T-06`) | **`0 / 11`** (전원 패배) | `FAIL` (`D85 ~ D110`) | **`< 25.0`** | `< 15.0` | — |
| **`Hidden-Only`** (`T-08A`, `BA-03`) | **`0 / 11`** (전원 패배) | `GLOBAL_COLLAPSE_CHRONIC` (`<= D120`) | **`< 25.0`** | `< 25.0` | — |
| **`Covert-Overreach`** (`T-08B`, `BA-03`) | **`0 / 11`** (전원 패배) | `ICTA_DISSOLVED_*` (`Exp >= 85`) | `>= 65.0` | `< 35.0` | — |

---

## 5. 구현 승인 후 실행 순서 (로드맵)

사용자 검토 및 구현 승인 후 아래 순서대로 진행한다 (현 시점에서는 **모두 미실행**):
1. `src/sim/constants.ts`, `src/sim/types.ts` 업데이트 (`26 BF`, `NATURAL_RECOVERY_PILLAR_CAP = 75`, `GlobalEvent` 타입, `SAVE_SCHEMA_VERSION = 2`).
2. `src/sim/politicsEconomy.ts`에 `cap75` 적용 및 신규 `src/sim/events.ts` 모듈 구현.
3. `src/sim/engine.ts`, `src/sim/storage.ts`, `src/sim/intelligence.ts`(뷰 DTO/브리핑) 통합.
4. `src/sim/engine.test.ts`에 `T-01~T-08` 갱신, `T-08A`/`T-08B`(`BA-03`) 공식 등록, `T-09~T-12` 및 11시드 회귀 검증 추가 후 전수 실행.
5. `REVIEW_RESOLUTION.md` 및 `PROTOTYPE_ACCEPTANCE_CRITERIA.md` 정합 업데이트.
