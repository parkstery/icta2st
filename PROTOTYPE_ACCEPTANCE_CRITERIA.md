# PROTOTYPE_ACCEPTANCE_CRITERIA.md

> 본 문서는 **ICTA Next 첫 번째 프로토타입**이 완성되었을 때, 시뮬레이션 엔진(`node:test`)과 플레이어 체감 UI 양쪽에서 반드시 통과해야 하는 객관적 인수 기준(Pass/Fail Criteria)을 정의한다.

---

## 1. 시뮬레이션 엔진 자동 검증 기준 (`npx tsx --test`)

아래 `T-01 ~ T-12` (및 `BA-03 T-08A/B`·11시드 통계 회귀)는 DOM/React 없이 순수 시뮬레이션 모듈(`src/sim/`)을 대상으로 실행하며, **전 항목 PASS**여야 시뮬레이션 코어가 승인된다.

### T-01. 동일 시드 결정론 및 순서 독립성 (Determinism)
- **검증 방법**: 동일한 `seed = 20261201`과 동일한 플레이어 명령 시퀀스(예: Day 5, 12, 24, 48 개입)로 두 번의 독립적인 365일 시뮬레이션을 실행한다. 또한 국가 배열 순서(`countries` 순서 셔플)를 바꾼 상태에서 동일 시드로 실행한다.
- **통과 기준 (Pass)**:
  - 두 실행의 Day 365 `GlobalStability`, `Legitimacy`, `GlobalDominance`, `GlobalExposure`, 모든 국가의 `P/E/S/G`, `activeCrises`, **`globalEventSchedule` 및 `globalEventHistory`**가 **소수점 끝자리까지 100% 일치**해야 한다.
  - 국가 배열 순서 변경 시에도 Double-Buffered 연산에 의해 결과가 **완전히 동일**해야 한다.

### T-02. 365일 캠페인 정상 완주 및 수치 건전성 (Stability & Performance)
- **검증 방법**: 임의의 10개 시드에 대해 기본 균형 봇 정책으로 Day 1부터 Day 365까지 연속 실행한다.
- **통과 기준 (Pass)**:
  - 예외 발생 0건, 어떤 국가·전역 지표에서도 `NaN`, `Infinity`, `undefined` 발생 0건.
  - 모든 지표가 정의된 하한/상한(`0~100`, `Budget 0~350`, `Black Funds 0~200`)을 단 1틱도 벗어나지 않는다.
  - 1회 365일 전체 연산 시간 `< 50ms` (4x 배속 UI 프레임 보호).

### T-03. 국가 간 전염 상한 및 2-Hop 감쇠 준수 (Contagion Cap)
- **검증 방법**: 인접·교역 링크 4개가 모두 `Stability = 10` (극단적 붕괴 상태)로 연결된 테스트 국가 V를 구성하고 10일간 `stepDay`를 실행한다.
- **통과 기준 (Pass)**:
  - 국가 V가 외부 전염만으로 잃는 1일 최대 하락량이 `Economic <= 1.5/day`, `Social <= 1.8/day`, `Political <= 1.2/day`, `Geopolitical <= 1.5/day` 상한을 절대 초과하지 않는다.
  - `Stage 0~1` 수준의 비발원 국가에서 출발한 2차 전염은 `0.30x` 이하로 감쇠된다.

### T-04. 공식·비공개 자원 계산 일관성 (Dual-Resource Accounting)
- **검증 방법**: 주간 정산(Day 7, 14), 공식 개입(`Budget 40`), `Model BF-1`(`+6/주`, 거점 `+3/-1`, Tier 2 시 거점 수입 `-50%`), Cover-Up(`30 BF` / Tier 2+ `45 BF`)을 단위 테스트로 검증한다. *(※ `예산 전용`은 `DEPRECATED`, `Standing Directives`는 1차 프로토타입 제외)*
- **통과 기준 (Pass)**:
  - 공식 예산 수입이 `max(25, ...)` 바닥 규칙과 `350` 상한 규칙을 준수하며, `Exposure >= 60` 시 `-30%` 감액이 정확히 적용된다.
  - `Black Funds`가 `BF-1` 규칙(`+6/주`, 거점 순 `+2/주`, Tier 2 시 순 `+0.5/주`, `Stage 2+` 비밀 해결 `+10`, 발각 실패 시 전액 몰수)을 준수하고 공식 예산과 독립 순환한다.
  - `Global Exposure`가 `35 / 60 / 85 / 100` 경계를 넘을 때 각 Blowback Tier 페널티와 `Exposure >= 100` 조직 해체 패배(`GlobalStability`와 독립)가 정확히 트리거된다.

### T-05. 플레이어 개입 수단별 결과 분기 (Meaningful Choice Differentiation)
- **검증 방법**: 동일한 초기 위기 상황(민주주의국 vs 권위주의국)에 대해 ① 공식 차관, ② 비밀 여론 공작, ③ 공식+비밀 결합 개입을 각각 적용하고 30일간 추적한다.
- **통과 기준 (Pass)**:
  - 민주주의국에서 비밀 공작 단독 실행 시 권위주의국 대비 `Global Exposure` 상승량이 `1.45 / 0.80` 비율로 유의미하게 더 커야 한다.
  - 공식 개입으로 `officialStanding >= 65`를 먼저 확보한 뒤 비밀 공작을 결합하면 단독 비밀 공작 대비 노출 증가량이 `-40%` 감쇄되어야 한다.
  - `officialStanding`과 `hiddenControl`의 최종 분포가 개입 수단에 따라 뚜렷이 갈려야 한다.

### T-06. 방치(`Laissez-Faire`)와 적극 개입의 결과 차이 (Anti-Auto-Stabilization)
- **검증 방법**: 5개의 서로 다른 시드에서 ① 무개입(`actions = []`) 365일 실행과 ② 균형 개입 봇 365일 실행을 비교한다.
- **통과 기준 (Pass)**:
  - **무개입(방치) 시**: 세계가 스스로 회복하여 안정화(`GlobalStability >= 60` 유지)되는 경우가 **0건**이어야 하며, 365일 이내에 `Global Collapse` 패배에 도달하거나 최소 3개 이상 권역이 `Stage 2+` 클러스터 붕괴 상태에 빠져 `GlobalStability < 40`으로 추락해야 한다.
  - **균형 개입 시**: 무개입 대비 `GlobalStability`가 최소 `+25` 이상 높고, 365일 생존이 가능해야 한다.

### T-07. 세이브 및 로드 후 시뮬레이션 연속성 (Save/Load Continuity)
- **검증 방법**: 시뮬레이션을 Day 1 → Day 120까지 실행한 뒤 `serialize(state)`로 JSON 문자열 생성 → 새 엔진 인스턴스에서 `deserialize(json)` 복원 → Day 121 → Day 365까지 진행하여 무중단 365일 실행 결과와 비교한다.
- **통과 기준 (Pass)**:
  - `rngState`, 진행 중인 지연 작전(`pendingActions`), 위기 압력(`crisisPressure`), 전염 지연 카운터(`breachDays`), 브리핑 피드, **잔여 글로벌 이벤트 스케줄(`W3~W5`) 및 발생 이력(`globalEventHistory`)**까지 모두 복원되어 Day 365 최종 상태가 **무중단 실행과 100% 일치**해야 한다.
  - 구버전(`schemaVersion === 1`) 세이브는 자동 v1→v2 마이그레이션 어댑터로 안전 복원되며, `schemaVersion > 2` 또는 손상 JSON 입력 시 `SaveFormatError`가 발생해야 한다.

### T-08 & BA-03 (`T-08A / T-08B`). 단일 전략 스팸 방지 및 공식 실패 시나리오 검증
- **검증 방법**: 봇 정책으로 ① `Official-Only`, ② `T-08A Hidden-Only`(공식 0회, 비밀 위주), ③ `T-08B Covert-Overreach`(최소 공식 + 무은폐 민주국 공작 남용), ④ `Balanced`(균형 운용) 4종을 복수 시드(5~11시드)에서 365일 실행해 비교한다.
- **통과 기준 (Pass)**:
  - `Official-Only`는 생존 Gate(`>= 55`)를 통과하더라도 `GlobalDominance < 35`(`Grade C`)에 정체되어야 한다.
  - `T-08A (Hidden-Only)`는 `REQ-05` 제약 하에 공식 위기압력 감소가 없어 Day `<= 120` 이내 `GLOBAL_COLLAPSE_CHRONIC`으로 `100%` 패배해야 한다.
  - `T-08B (Covert-Overreach)`는 `Exposure >= 85` (Tier 3) 진입 후 조직 해체(`ICTA_DISSOLVED_EXPOSURE` 또는 `ICTA_DISSOLVED_LEGITIMACY`)로 `100%` 패배해야 한다.
  - `Balanced`는 생존 Gate(`11/11`) 통과와 동시에 `Grade A` 주력(`Dom 52~57.5`, `Exposure < 50`)을 달성해야 한다.

### T-09 ~ T-12. Phase 2 확장 검증 기준 (`cap75`, `Global Event`, `26 BF Grade S`, `v2 Storage`)
- **`T-09` (자연 회복 상한 `75`)**: 무위기 국가의 자연 회복은 기둥 `75.0`에서 정지하며(`> 75` 초기값은 미삭감), `75` 미만에서는 정상 회복 속도를 유지한다.
- **`T-10` (글로벌 이벤트 레이어)**: 11시드 모두 5개 아키타입이 `W1~W5`(`[52..66]`, `[112..128]`, `[174..190]`, `[236..252]`, `[297..312]`, `간격 >= 45일`, `<= D315`, `W5 <= 4국`) 내 1회씩 발동하고, `TRADE_FIREWALL (0.6x)` / `PEACEKEEPING (0.6x)` / `ECONOMIC_LOAN (0.7x)` / 쿨다운(`0.5x`) 완충 및 `REQ-02` 브리핑 은닉, 월간 감사 후 실행 순서를 준수한다.
- **`T-11` (`OP_ELITE_COOPT = 26 BF` & `Grade S` 변별력)**: `OP_ELITE_COOPT` 비용 `26 BF` 하에서 최적화 `Opt-S`는 `>= 2/11` 시드 `Grade S` 달성(`Gate >= 10/11`), `Balanced`는 `S <= 1/11` 유지, 중반 스캔들 발생 시 `Grade S`에서 탈락한다.
- **`T-12` (`SAVE_SCHEMA_VERSION = 2`)**: `v2` 세이브 라운드트립 일치 및 `v1 → v2` 마이그레이션 어댑터 복원 후 정상 진행을 검증한다.

---

## 2. 플레이어 체감 및 UI 인수 조건 (Interactive Verification)

첫 번째 프로토타입이 브라우저에서 동작할 때 다음 사용자 여정이 콘솔 에러 없이 완결되어야 한다.

1. **지도 관측**: 14개 권역이 표시된 세계 지도에서 `안정성 뷰`와 `영향력/지배력 뷰`를 전환하고, 불안정 국가와 전염 중인 연결선을 5초 내에 시각적으로 식별할 수 있다.
2. **개입 및 미리보기**: 국가 선택 시 인스펙터에서 4대 지표와 공식/비밀 개입 버튼, 실행 전 예상 자원 소비 및 노출·안정성 변화 미리보기를 확인할 수 있다.
3. **인과 피드백**: 개입 후 시간을 진행(`1x / 2x / 4x`)하면 지도 색채·수치·공개 뉴스·ICTA 기밀 브리핑이 동시에 갱신되며, 위기 발발 시 자동 일시정지가 정상 작동한다.
4. **지속성**: 브라우저 새로고침 후에도 마지막 자동 저장 시점(`localStorage`)에서 캠페인을 이어서 진행할 수 있으며, 365일 도달 또는 조기 붕괴 시 최종 결산 리포트를 확인할 수 있다.

---

## 3. 변경 이력 (`REVIEW_RESOLUTION.md` 정합)
- **2026-12-02 (`REQ-01`, `REQ-06` 승인 반영)**: `T-04`의 `예산 전용` 항목을 `DEPRECATED`로 제거하고 `Model BF-1` 및 `Standing Directives` 1차 제외를 반영, `T-08`의 생존 `Gate >= 55` 및 성과 `Grade` 기준을 정합화.
- **2026-12-02 (Phase 2 반영)**: `T-08A/B (BA-03)` 분리 등록 및 `T-09 ~ T-12` (`cap75`, 5개 윈도우 글로벌 이벤트, `OP_ELITE_COOPT = 26 BF` Grade S 변별력, `SavePayload v2`·`v1→v2` 마이그레이션) 인수 기준 추가.
