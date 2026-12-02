# PHASE2_CHANGE_SPECIFICATION.md — Phase 2 변경 명세 및 결정 추적 기록

- **문서 상태**: `SPECIFICATION FOR REVIEW` (구현 승인 전 검토용 명세서 — Phase 1 Baseline 코드 및 기존 기준 문서 일절 무수정)
- **기준 Baseline**: Phase 1 Baseline (`src/sim/`, `src/data/`, `REVIEW_RESOLUTION.md v1.0`)
- **근거 문서**: `BALANCE_AUDIT_PHASE1.md`, `BALANCE_DECISION_EXPERIMENTS.md`
- **작성 목적**:
  1. 사용자 승인 방향(`OP_ELITE_COOPT = 26 BF`, 자연 회복 상한 `75`, 글로벌 이벤트 레이어 도입, `BA-03` 공식 등록)에 따른 **정확한 변경 명세**를 확정한다.
  2. `REQ-01 ~ REQ-06` 및 Phase 1 Baseline 중 **보존 규칙**과 **변경·추가 규칙**을 엄격히 구분한다.
  3. Phase 1 Baseline(`BALANCE_AUDIT_PHASE1.md`) → 민감도 실험(`BALANCE_DECISION_EXPERIMENTS.md`) → Phase 2 신규 기준 간의 **수치 변화와 근거를 결정 기록(Decision Log)으로 추적**한다.

---

## 1. Phase 1 Baseline (`REQ-01 ~ REQ-06`) 보존 vs 변경·추가 구분표

| 영역 / ID | Phase 1 Baseline 현행 규칙 (`APPROVED`) | Phase 2 변경·추가 여부 | Phase 2 명세 상태 |
| --- | --- | --- | --- |
| **`REQ-01` BF-1 수입·페널티 골격** | 초기 `40` (상한 `200`), 주간 `+6`, 거점(`>=50`) `+3/-1 = +2/주` (`Tier 2` `+1.5/-1 = +0.5/주`), `Stage 2+` 비밀 해결 `+10`, 발각 실패 전액 몰수 + `localSuspicion +15` + `Exposure +5`, 예산 전용 `DEPRECATED` | **보존 (무변경)** | **`PRESERVED`** |
| **`REQ-01` 작전 비용 (`COVERT_ACTION_SPECS`)** | `INFILTRATE 15` / `PUBLIC 25` / **`ELITE_COOPT 35`** / `BLACK_SEAL 50` / `COVER_UP 30 (Tier 2+ 45)` | **부분 변경** (`OP_ELITE_COOPT`: **`35 → 26 BF`**) | **`CHANGE-01`** |
| **`REQ-02` `intelCoverage` 3단계 & 은닉** | `0~34 LOW`, `35~69 MEDIUM`, `70~100 HIGH`, `actualValue` DTO 제거, Tier 고정 편향 + 히스테리시스 | **보존** *(글로벌 이벤트 브리핑에도 동일 은닉 원칙 적용)* | **`PRESERVED` + `EVENT` 연동** |
| **`REQ-03` 임계·Blowback·패배** | 최약 지표 `35`(`0.65`), Blowback `35/60/85/100`, 무작전 주간 `-1.2`, `Tier 3` 거점 `-3/주`, 패배 `GS<=15` / `GS<=25(14d)` / `Leg<=0` / `Exp>=100` | **보존 (무변경)** | **`PRESERVED`** |
| **`REQ-04` 월간 감사·스캔들** | 월간 감사 `clamp(round((GS-58)/8), -3, +2)`, 통합 감점 상한 `-3`, `localSuspicion >= 60` (`30` 리셋, `14d` 쿨다운, 반복 `+10/+14/+18`, burst `+5`, 일일 `+30` 캡) | **보존 (무변경)** | **`PRESERVED`** |
| **`REQ-05` 위기 압력 직접 감소** | 공식 개입 완료 시 `crisisPressure -30`, 비밀 개입 직접 감소 `0` | **보존 (무변경)** | **`PRESERVED`** |
| **`REQ-06` 1차 범위 및 Gate/Grade** | 14개국/4기둥/5링크/4위기, `Gate >= 55`, `Grade S (Dom>=60 & Exp<40)`, `A (>=50 & <60)`, `B (>=35)`, `C (<35)` | **범위 확장** (1차 제외 항목 중 **글로벌 이벤트 레이어만 Phase 2 활성화**; `Standing Directives`·서버/멀티는 계속 제외; `Gate/Grade` 임계치 불변) | **`PRESERVED` + `ADD-01`** |
| **`applyInternalDrift` 자연 회복** | 무위기 & `minPillar >= threshold(50/55/60)` 시 최저 기둥 일일 회복(`0.25/0.15/0.08`), 상한 **`100`** (`clamp(0, 100)`) | **변경** (자연 회복 상한 **`75`** 도입) | **`CHANGE-02`** |
| **`stepDay` 파이프라인 & 이벤트** | 9단계 (`Input → Resolve → Weekly → Monthly → Drift → Cascade → Crisis → Metrics → EndCheck`), 글로벌 이벤트 없음 | **추가** (월간 감사 직후, `Drift` 직전에 **`[GlobalEvent]`** 단계 추가; `SAVE_SCHEMA_VERSION` 확장) | **`ADD-01`** |
| **공식 실패 시나리오 검증 (`T-08`)** | `T-08` 내 단일 `Hidden-Only` 서술(`Exposure 85~100` 중심)과 코드상 `Hidden-Only` vs `Covert-Overreach` 분리 상태 혼재 | **공식 등록** (`Hidden-Only` & `Covert-Overreach`를 별개 공식 검증 시나리오로 영구 등록) | **`ADD-02` (`BA-03`)** |

---

## 2. 상세 변경 명세 (`CHANGE-01`, `CHANGE-02`)

### 2.1 `[CHANGE-01]` `OP_ELITE_COOPT` 비용 조정 (`35 BF → 26 BF`)

- **변경 대상**:
  - `src/sim/constants.ts`: `COVERT_ACTION_SPECS.OP_ELITE_COOPT.baseCost` (`35` → **`26`**)
  - 기준 문서 정합(승인 후 반영 대상): `REVIEW_RESOLUTION.md` §4.1 #5, `BALANCE_AND_PARAMETER_DESIGN.md`
- **불변 유지 항목**:
  - `OP_ELITE_COOPT`의 기타 모든 속성: `delay = 1`, `baseSuspicion = 20`, `baseExposure = 7`, `baseFailChance = 0.12`, 성공 효과(`hiddenControl +20`, `politicalStability +4`, `crisisPressure` 직접 감소 `0`).
  - `BF-1` 수입/유지/보상 전체(`init 40`, `cap 200`, `+6/주`, 거점 `+3/-1`, Tier 2 `+1.5/-1`, `Stage 2+` 보상 `+10`, 발각 실패 몰수).
  - 타 비밀 작전 비용(`OP_INTEL_INFILTRATE 15`, `OP_COVERT_PUBLIC 25`, `OP_BLACK_SEAL 50`, `OP_COVER_UP 30 / Tier 2+ 45`).
  - `Grade S` 기준(`GlobalDominance >= 60 && GlobalExposure < 40`) 및 `Grade A/B/C` 기준 일체.

- **수치 검증 근거 (`BALANCE_DECISION_EXPERIMENTS.md` §1 실측)**:
  - 현행 `35 BF`에서는 이론상 절대 상한(무실패·무커버업·무첩보)이 `57.88`로 `Grade S (60)` 도달이 수학적으로 불가능했다.
  - `28 BF`는 실제 엔진(11시드)에서 `Grade S 0/11` (`Opt-S max 58.63`, `smartOptS max 59.44 < 60`), `27 BF`는 `Opt-S 1/11 (9.1%)`로 시드 의존도가 과도했다.
  - **`26 BF`**는 다음과 같이 등급 변별력을 정확히 분리한다:
    - `Balanced` (표준 균형 플레이, 11시드): **`Grade S 0/11`**, **`Grade A 11/11`** (`GlobalDominance mean 55.75`, `GlobalExposure mean 43.71`) — 표준 운용의 안정적 성과 목표(`Grade A`) 형성.
    - `Opt-S(sh7)` (최적화 + `Exposure < 40` 정밀 통제, 11시드): **`Grade S 2/11 (18.2%)`**, `Grade A 9/11` (`Dom mean 57.47`, `max 60.38`, `Exp mean 32.07`, `10/11 Exp < 40`).
    - Day 160 강제 스캔들(`NA_CORE localSuspicion 55 + Coopt`) 스트레스 시 `26 BF`도 `Grade S`에서 **`Grade A (Dom 51.38, Exp 36.06)`**로 하락 — 실수·스캔들을 허용하지 않는 최상위 등급 긴장감 유지.

- **`OP_COVERT_PUBLIC (25 BF)`과의 역할·리스크 경계 검증**:
  - `OP_ELITE_COOPT (26 BF)`는 `OP_COVERT_PUBLIC (25 BF)`과 비용 차이는 `1 BF`로 좁혀지나, 다음 구조적 특성으로 역할이 명확히 구분된다:

  | 비교 항목 | `OP_COVERT_PUBLIC` (`25 BF`) | `OP_ELITE_COOPT` (`26 BF`) |
  | --- | --- | --- |
  | 주 목적 | 사회 안정 + 거점 보조 (`social +14`, `hidden +14`) | 집중 거점·권력 장악 (`hidden +20`, `political +4`) |
  | `HC / BF` 효율 | `0.560` (`14 / 25`) *(수정 전 표기 `0.320`은 `8/25` 기준이었으나 실제 코드 `influence.ts:495`는 `+14`)* | **`0.769` (`20 / 26`)** — 거점 구축 효율 압도적 1위 |
  | 지연(`delay`) | **`0일`** (즉시 적용, 단기 사회안정 방어용) | **`1일`** (발각 위험 노출 구간 존재) |
  | 기본 발각·노출 | `fail 8%`, `baseSuspicion +14`, `baseExposure +5` | **`fail 12%`, `baseSuspicion +20`, `baseExposure +7`** |

  - 단, `BALANCE_AUDIT_PHASE1.md`의 `HC/BF` 주석 계산 당시 `OP_COVERT_PUBLIC`의 `hiddenControl` 수치가 코드(`+14`)와 상이하게 인용(`+8`로 추정)된 바 있었으나, 실제 코드(`src/sim/influence.ts:494-495`)상 `+14`에서도 `25 BF` 대비 `26 BF OP_ELITE_COOPT`는 **`+0.769 vs +0.560 HC/BF`**로 거점 확보 전용 수단 지위를 유지하며, 반대로 `delay 1`, `fail 12%`, `Susp +20` 리스크로 `OP_COVERT_PUBLIC`의 저위험·즉시(`delay 0`) 사회안정 가치를 침해하지 않는다.

---

### 2.2 `[CHANGE-02]` 자연 회복 상한 `75` 도입 (`NATURAL_RECOVERY_PILLAR_CAP = 75`)

- **변경 대상**:
  - `src/sim/constants.ts`: 신규 상수 `export const NATURAL_RECOVERY_PILLAR_CAP = 75;` 추가
  - `src/sim/politicsEconomy.ts`: `applyInternalDrift` 3번 블록 (`79~90행`) 수정

- **현행 vs 변경 후 수식 비교**:
  - **현행 (Phase 1 Baseline)**:
    ```ts
    if (!hasActiveCrisis && minPillar >= REGIME_RECOVERY_THRESHOLD[prev.regimeType]) {
      // lowestKey 탐색
      next[lowestKey] = clamp(next[lowestKey] + REGIME_RECOVERY_RATE[prev.regimeType], 0, 100);
    }
    ```
    - 문제: `lowestKey`가 `100`까지 무한 수렴하여 무이벤트 시 `OfficialOnly GS 80.88`, `Balanced GS 85.02`로 인플레이션 발생.
  - **변경 후 (`CHANGE-02`)**:
    ```ts
    if (
      !hasActiveCrisis &&
      minPillar >= REGIME_RECOVERY_THRESHOLD[prev.regimeType] &&
      lowestVal < NATURAL_RECOVERY_PILLAR_CAP
    ) {
      next[lowestKey] = clamp(
        Math.min(NATURAL_RECOVERY_PILLAR_CAP, next[lowestKey] + REGIME_RECOVERY_RATE[prev.regimeType]),
        0,
        100,
      );
    }
    ```

- **설계 명확화 — "자연 회복 상한 GS 75"의 정확한 작동 계층**:
  1. **기둥별 상한(`Pillar Cap = 75`) 채택 이유**:
     - `BALANCE_DECISION_EXPERIMENTS.md`의 `cap75` 실험은 국가의 4대 기둥(`P, E, S, G`)에 대한 **자연 회복 도달 상한을 `75.0`으로 고정**한 모델이다.
     - 초기부터 `75`를 초과하는 기둥(`NA_CORE` 초기 `P=78, E=80, G=82`, `WEU_CORE` 초기 `P=76, G=78`, `EAS_CORE` 초기 `E=82, S=76`)과 플레이어의 **능동 개입(`OFF_ECONOMIC_LOAN`, `OFF_PEACEKEEPING`, `OP_ELITE_COOPT`)으로 `75` 이상 올라간 수치**는 강제로 깎지 않는다. 자연 회복(`applyInternalDrift`)만이 `75` 이상으로 끌어올리지 않는다.
  2. **왜 전역 `prev.globalStability >= 75` 차단이 아니라 국가 기둥 상한 `75`인가**:
     - 만약 `GS >= 75`일 때 전 세계 자연 회복을 일괄 정지하면, 선진국(`NA_CORE`, `WEU_CORE`) 점수 때문에 회복이 필요한 중·취약국(`minPillar 52~65`)의 정상 회복까지 동결되는 부작용이 생긴다.
     - 반면 기둥별 상한 `75`는 개별 국가의 "비개입 자연 평형점"을 `75`로 제한하므로, 글로벌 이벤트와 결합 시 11시드 실측 기준 **`Balanced GS = 73.02 ~ 73.37` (`max 74.20`)**, **`OfficialOnly GS = 72.31`**로 목표 안정 대역(`GS <= 75`)에 정확히 수렴한다.
     - *(참고: 무이벤트 테스트 환경에서만 `Balanced`가 공식 차관·포섭 보너스 누적으로 `GS 75.90`까지 소폭 상회하나, Phase 2는 글로벌 이벤트가 기본 활성 상태이므로 실제 캠페인에서는 `GS 70~74` 대역을 안정적으로 유지한다.)*
  3. **`damp70` / `damp70_85` 대비 우위 근거**:
     - `BALANCE_DECISION_EXPERIMENTS.md` §4 통합 교차 검증에서 `damp70_85`는 `26 BF + Events` 환경에서 `70+` 회복 속도 저하로 인해 `Opt-S`가 D300 충격 이후 **`7/11` 시드 `Gate` 실패**를 유발했다.
     - 반면 **`cap75`**는 `75` 미만 구간에서 `100%` 정상 회복 속도(`Democratic +0.25/일`, `Authoritarian +0.15/일`, `Fragile +0.08/일`)를 보존하여 위기 복구 탄력성을 해치지 않는다.

---

### 2.3 `[ADD-01]` 글로벌 이벤트 레이어 통합 및 Save/Load 호환성 (`schemaVersion`)

- **상세 규칙**: 별도 문서 `PHASE2_GLOBAL_EVENT_SPEC.md`에 전 문항 정의.
- **파이프라인 위치 (`src/sim/engine.ts`)**:
  - 현행 `4. [Monthly]` 완료 직후, `preDriftSnapshot` 생성 직전에 **`4.5 [GlobalEvent]` (또는 Step 5 승격 후 총 10단계)**를 실행한다.
  - **핵심 불변성**: 이벤트로 인한 국가 지표 변경이 `preDriftSnapshot`에 선반영되므로, 후속 `Drift` 및 `Cascade`의 **국가 배열 순서 독립성(`T-01`)**과 **이중 버퍼링**이 100% 유지된다.
  - Day 30/60/... 월간 감사는 이벤트 발생 **직전**에 실행되므로, 감사 당일 돌발 이벤트로 인한 비예측 즉시 감점(불공정 이중 타격)을 방지하고 다음 30일간의 대응 시간을 보장한다.
- **`SavePayload.schemaVersion` 호환 명세 (`src/sim/constants.ts`, `src/sim/storage.ts`)**:
  - Phase 1 세이브 데이터(`schemaVersion: 1`)와 구분하기 위해 Phase 2 구현 시 **`SAVE_SCHEMA_VERSION = 2`**로 상향한다.
  - `CampaignState` 추가 필드: `activeGlobalEvents` (지속형/기록용 이벤트 상태, Phase 2 1차는 즉시 충격+브리핑+이력 `globalEventHistory` 중심), `globalEventState` (스케줄/발생 이력/최근 아키타입 추적).
  - **역방향 마이그레이션 정책**: `deserializeState`는 `schemaVersion === 2`를 기본 허용하되, Phase 1 `schemaVersion === 1` JSON 로드 시 크래시 없이 기본 `globalEventState`(경과 일수에 맞춘 미발생 슬롯 초기화)를 보충해 마이그레이션하거나(권장), 명시적 버전 불일치 `SaveFormatError`를 반환하는 정책 중 Phase 2 착수 시 테스트(`T-07`, `T-12`)와 함께 일관 적용한다. *(권장안: `schemaVersion === 1`은 마이그레이션 어댑터로 안전 복원하고, `schemaVersion > 2` 또는 알 수 없는 버전은 `SaveFormatError` 발생)*

---

## 3. 결정 추적 기록 (Decision Record — Phase 1 → 실험 → Phase 2)

| 결정 ID | 대상 | Phase 1 Baseline (`BALANCE_AUDIT_PHASE1`) | 민감도 실험 (`BALANCE_DECISION_EXPERIMENTS`, 11시드) | Phase 2 확정 후보 (`APPROVED` 방향 기준) | 핵심 변화 요약 및 근거 |
| --- | --- | --- | --- | --- | --- |
| **`DEC-01`** | `OP_ELITE_COOPT` 비용 & `Grade S` 경로 | `35 BF`<br>• 이론 상한 `57.88` (불가)<br>• `Balanced`: `Dom 47.39`, `S 0/11`, `A 2/11`, `B 9/11`<br>• `Opt-S`: `Dom 46.25`, `S 0/11` | `28 BF`: `Opt-S` `S 0/11` (`max 59.44`)<br>`27 BF`: `Opt-S` `S 1/11 (9.1%)`<br>**`26 BF`**: `Balanced` **`S 0/11, A 11/11 (Dom 55.75)`**, `Opt-S` **`S 2/11 (18.2%), A 9/11 (Dom 57.47, max 60.38)`**, 스캔들 시 `A(51.38)` 추락 | **`OP_ELITE_COOPT = 26 BF`**<br>(`BF-1` 수입 +6/+2 유지, `Grade S >= 60 & Exp < 40` 유지) | `BF-1` 수입 규칙과 `Grade S >= 60` 컷오프를 건드리지 않으면서, 일반 플레이(`Grade A`)와 정밀 최적화+은폐(`Grade S`)를 유일하게 정상 분리. |
| **`DEC-02`** | 자연 회복 상한 (`applyInternalDrift`) | 상한 `100` (무제한)<br>• 무이벤트 `OfficialOnly GS 80.88`, `Balanced GS 85.02`<br>• `Budget 350` 포화 `174.8~260일` | `cap75` (무이벤트): `Off 70.76`, `Bal 75.90`<br>`cap75 + Events`: **`Bal GS 73.02`**, **`Off GS 72.31`**<br>`damp70_85 + 26BF + Events`: `Opt-S Gate` **`4/11`** (7시드 탈락!)<br>`cap75 + 26BF + Events`: `Bal` **`11/11` (`GS 73.37`)**, `Off` **`11/11` (`GS 72.31`)** | **`NATURAL_RECOVERY_PILLAR_CAP = 75`** (`cap75`) | `damp70/85`의 위기 복구 지연 부작용(`Opt-S` 7/11 패배)을 피하고, `75` 미만 회복 탄력성 `100%`를 보존한 채 후반 인플레이션만 차단. |
| **`DEC-03`** | 글로벌 이벤트 레이어 도입 & D300 충격 보정 | 1차 제외(`0회`)<br>• `Balanced` 위기 `0건`, 후반(`D181+`) 액션 `22.6회` | 5회 고정 충격(`D60/120/180/240/300`) 적용 시:<br>• `Budget 350` 포화 `174.8일 → 20.0일`<br>• 후반 액션 `22.6회 → 65.7회` (약 `2.9배`)<br>• 단 `D300` **6개국 동시 충격**에서 `Opt-S`가 `2/11` 시드 `Gate` 미달(`59.04` 평균 vs `55` 경계) | **글로벌 이벤트 5회/365일 (`PHASE2_GLOBAL_EVENT_SPEC.md`)**<br>• 회당 타깃 **`3~5개국` 상한** (D300 6개국→**4개국** 축소)<br>• 마지막 발생 상한 **`Day 315`** | 후반 예산 포화 해소 및 능동 대응 루프를 유지하되, 연말 과다 동시 타격(`6국`)으로 인한 비정상 말기 `Gate` 탈락 방지. |
| **`DEC-04`** | `BA-03` 실패 시나리오 공식 등록 | `engine.test.ts` 내 존재하나 `T-08` 문서는 `Hidden-Only`를 `Exposure 85~100`으로만 서술 | 11시드 무수정 검증:<br>• **`Hidden-Only`**: `11/11` `GLOBAL_COLLAPSE_CHRONIC`, 종료 `D98.0 (std 0.0)`, `GS 16.42`, `Exp 15.04`<br>• **`Covert-Overreach`**: `11/11` `ICTA_DISSOLVED_LEGITIMACY`, 종료 `D337.9`, `Exp 95.15`, `Leg 0.00` | **두 시나리오를 `T-08A`/`T-08B` 공식 검증 목록으로 영구 분리 등록** (실패 조건 무완화) | `REQ-05` 구조 제약(비밀 단독 위기 대응 불가)과 Blowback 통제 실패(노출·정당성 해체)를 각각 독립 회귀 검증. |
| **`DEC-05`** | Phase 2 변경의 기존 지표 영향 범위 | `Day 1` `GS = 64.07`, `Dom = 13.63`, `BF = 40` | `Day 1` 초기값은 `26 BF`·`cap75`·이벤트 도입 후에도 **완전 불변 (`64.07 / 13.63 / 40`)** | `INITIAL_COUNTRY_DEFS`, `INITIAL_LINKS` 무변경 유지 | 초기 세계 데이터 및 관계 행렬의 무결성 100% 보존. |

---

## 4. 미해결/구현 시 확인 체크리스트 (구현 승인 전 검토 사항)

1. **`OP_ELITE_COOPT = 26 BF` vs `OP_COVERT_PUBLIC = 25 BF`**: `1 BF` 차이에서 `OP_ELITE_COOPT`의 `delay=1`, `fail=12%`, `Susp+20` 페널티와 `OP_COVERT_PUBLIC`의 `delay=0`, `fail=8%`, `Susp+14` 즉시 사회안정 기능 구분을 그대로 유지할지 최종 확인.
2. **글로벌 이벤트 결정론 모드**: 매 시드마다 동일 날짜·동일 국가를 타격하는 **고정 시나리오형** 대신, `PHASE2_GLOBAL_EVENT_SPEC.md`가 정의하는 **분기 윈도우 내 시드 PRNG 기반 가변 일자 + 유형별 규칙 기반 타깃 선정(최대 4~5개국)**을 채택할지 확정 필요.
3. **`schemaVersion` 1 → 2 처리**: 구 세이브(`v1`)에 대해 명시적 에러(`SaveFormatError`) 처리할지, 자동 마이그레이션 어댑터를 둘지 확정 필요.
