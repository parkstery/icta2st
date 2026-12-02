# SIMULATION_REPRODUCIBILITY.md

> **기준 문서**: `CORE_GAMEPLAY_AND_SIMULATION_SPEC.md`, `SIMULATION_VALIDATION.md`, `BALANCE_AND_PARAMETER_DESIGN.md`, `GAMEPLAY_STRESS_TEST.md`  
> **원칙**: 새로운 게임 시스템을 추가하지 않고 기존 설계를 TypeScript로 이식 가능한 규칙·수식·의사코드로 확정하며, **수리적 규칙 검증**과 **미실행 분석적 추정**을 엄격히 구분한다.

---

## 1. 검증 결과의 신뢰도 및 재현성 분류

Phase 1 및 Phase 2 TypeScript 엔진(`src/sim/`) 구현 및 11시드 자동 회귀 테스트(`src/sim/engine.test.ts`: 16/16 PASS)가 완료되었습니다. 단, 초기 기획 문서(`GAMEPLAY_STRESS_TEST.md`)의 구 추정치와 실측 결과는 아래와 같이 구분합니다.

| 검증 대상 | 현재 상태 분류 | 근거 및 재현을 위한 선결 조건 |
| --- | --- | --- |
| **단일 틱 계산식** (`CountryStability`, `GlobalStability`, `WeakestLinkPenalty`, 전염 Cap, 자원 정산, `cap75`, 이벤트) | **수리/규칙 확정 및 검증 완료** | `src/sim/` 단위·통합 테스트 통과 |
| **구 `GAMEPLAY_STRESS_TEST.md` 추정 일자** (`Day 214 붕괴`, `Day 228 해체`, `48.5 정체`, `78.2 승리`) | **과거 추정치 (실측 대체됨)** | Phase 2 실측(11시드): `Laissez-Faire` D88 붕괴, `Hidden-Only` D89~90 붕괴(`GLOBAL_COLLAPSE_CHRONIC`), `Covert-Overreach` D239~281 해체(`Exposure 100`), `Official-Only` D365 `GS 69.9 / Dom 13.5`, `Balanced` D365 `GS 74.2 / Dom 55.3` |

---

## 2. 365일 5대 시나리오 재현 규격 (실행 가능 조건 정의)

### 2.1 공통 초기 조건 (Seed World Spec)
- **PRNG**: 고정 시드 `seed = 20261201` (`Mulberry32` 32-bit 결정론적 난수).
- **국가 수**: 14개 권역 (`sum(globalWeight) = 32.0`).
- **전역 초기값**: `day = 1`, `globalStability = 64.07` (`WORLD_COUNTRY_DATA.md` 실산출 기준; 구 추정치 `66.5` 대체), `legitimacy = 75`, `officialBudget = 120`, `blackFunds = 40`, `globalExposure = 8`, `diplomaticCapacity = 3`, `covertCells = 2`.
- **초기 취약지(3곳)**: 초기 `economicHealth = 44~48`, `economicStress = 52~58` 설정으로 개입 없이 방치 시 Day 30~60 사이 첫 Stage 1~2 위기 도달 유도.

### 2.2 시나리오별 결정론적 정책 및 인과 검증

#### (A) 시나리오 2: 방치 (Laissez-Faire) — *[분석적 예측: Day 214 전후 Global Collapse]*
- **플레이어 행동 정책**: 전 기간(Day 1~365) `actions = []` (개입 없음).
- **자동 위임 정책**: 모두 `OFF`.
- **자원 수급/소비**: 지출 `0`. 단 `GlobalStability` 하락에 연동해 주간 `Budget` 수입은 `18 + 0.35*GS + 0.25*Legitimacy`로 점진 감소하나 소비가 없어 `Budget`은 상한(`350`)까지 누적됨.
- **일일 계산 흐름**:
  1. 취약 3개국의 `economicHealth < 55`로 `economicStress` 매일 `+0.3 ~ +0.5` 상승.
  2. `economicStress > 50` 도달 후 `socialStability` 매일 하락 → Stage 1 → Stage 2 위기 전이.
  3. 인접/교역 링크를 통해 1차 홉 전염(`-1.5 ~ -1.8/day Cap`) 가동 → 클러스터 위기 형성 → `ClusterPenalty(-4.0 × 클러스터 수)` 및 `CollapsedPenalty(-3.5 × 붕괴국 수)` 누적.
- **재현 판정**: **[재현 미완료 — 분석적 추정]**. `Daily Contagion Cap`이 걸려 있어 하루 하락폭이 제한되므로, 초기 `66.5`에서 `<= 15`에 도달하는 정확한 일수(214일 전후)는 14개국의 초기 `P/E/S/G` 및 링크 그래프를 엔진에서 365틱 돌린 뒤에야 확정 가능.

#### (B) 시나리오 4: 비공개 권력 편중 (`Hidden-Only` & `Covert-Overreach`)
- **플레이어 행동 정책 (`Hidden-Only`)**: 공식 액션(`Official`) 사용 금지. 위기 발생 시 `Covert` 액션(여론 공작 `25 BF`, 강제 봉합 `50 BF`, 엘리트 포섭 `26 BF`)만 우선 실행. *(※ `예산 전용`은 `DEPRECATED`, 커버업 미사용)*
- **결과 원인 (`BA-03` 분리)**: 순수 `Hidden-Only`는 `REQ-05`에 따라 비밀 개입 직접 위기압력 감소가 `0`이므로 Day 89~90에 `GLOBAL_COLLAPSE_CHRONIC`으로 붕괴한다. 반면 최소 공식 위기방어를 병행하되 커버업 없이 민주국에 비밀 공작을 남용하는 `Covert-Overreach`는 `Exposure >= 85` 및 `100` 도달로 `ICTA_DISSOLVED_EXPOSURE` 조직 해체에 도달한다.
- **재현 판정**: **[Phase 2 11시드 검증 완료 (`T-08A / T-08B`)]**.

#### (C) 시나리오 3: 공식 권력 집중 (Official-Only) — *[분석적 예측: 영향력 정체 & 안정성 저하]*
- **플레이어 행동 정책**: `Covert` 및 `Black Funds` 사용 금지. 가용 `Diplomatic Capacity(3~4슬롯)` 내에서 `Budget` 허용 시 안정성이 가장 낮은 국가에 경제 차관(`40`) 또는 평화유지(`30`) 발동.
- **자동 위임 정책**: `Official Directorate` 예방 지원 `OFF` (직접 효율 최대화).
- **결과 원인**: ① `Black Funds`와 `Covert Cells(2슬롯)`가 완전히 미사용되어 `hiddenControl`이 초기값(`~14`)에서 정체(자연 감모 시 더 하락), ② 공식 행동의 `2~3일 지연` + 주간 예산(`~55~65`) 제약으로 동시 위기 4~5개 발생 시 전염 차단 실패, ③ 권위주의국(`1.35x` 반발)에서 공식 중재 효율 저하.
- **재현 판정**: **[수리 구조 확정 / 365일 최종 수치 48.5는 분석적 추정]**. `Covert`를 쓰지 않으면 `hiddenControl` 증가 경로가 0이므로 영향력 정체는 **규칙상 필연(100% 재현 가능)**이며, 최종 안정성 수치(`48.5`)만 엔진 실행으로 확정 필요.

#### (D) 시나리오 1(적극 개입) & 시나리오 5(균형 운용) — *[분석적 예측: 72.0 / 78.2]*
- **차이점**: 시나리오 1은 저가중치 국가나 초기 징후에도 즉각 고비용 개입을 연타해 자원 효율이 떨어지고 `Exposure`가 `50+`까지 오르는 정책이며, 시나리오 5는 `officialStanding >= 65` 확보 후 동일 국가에 비밀 공작(`노출 -40%`)을 결합하고 `Exposure >= 32` 전후에서 커버업을 실행하는 정책.
- **재현 판정**: **[재현 미완료 — 분석적 추정]**. 두 정책을 명확한 우선순위 규칙(타깃 선정 기준: `globalWeight × 위험도`)으로 봇 스크립트화하여 실행 비교 필요.

---

## 3. 시뮬레이션 계산 규칙 및 명시적 의사코드

모든 백분율·지수 변수는 별도 표기가 없는 한 `float` 연산 후 매 틱 종료 시 `[0, 100]`으로 클램핑한다.

### 3.1 국가 4대 안정성 지표 & 내부 압력 (`0 ~ 100`, 일일 틱)
```ts
// 입력: prevCountry (읽기 전용 스냅샷)
// 1. 경제 압력(economicStress: 0~100, 초기 10~65)
if (prev.economicHealth < 55) {
  dStress = +0.045 * (55 - prev.economicHealth);
} else if (prev.economicHealth >= 60) {
  dStress = -0.030 * (prev.economicHealth - 60);
} else {
  dStress = 0; // [55, 60) 중립 구간
}

// 2. 내부 인과 드리프트
dSocial = prev.economicStress > 50 ? -0.040 * (prev.economicStress - 50) : 0;
dPolitical = prev.socialStability < 45 ? -0.035 * (45 - prev.socialStability) : 0;

// 3. 자연 회복 (위기 Stage >= 1 이 없고 모든 기둥 >= regimeThreshold 이며, 최저 기둥 < 75 일 때)
minPillar = Math.min(prev.politicalStability, prev.economicHealth, prev.socialStability, prev.geopoliticalSecurity);
if (activeCrisesInCountry === 0 && minPillar >= REGIME_RECOVERY_THRESHOLD[prev.regimeType]) {
  // Democratic: 50 (+0.25/d), Authoritarian: 55 (+0.15/d), Fragile: 60 (+0.08/d)
  // 가장 낮은 기둥에 자연 회복량 부여 (단, NATURAL_RECOVERY_PILLAR_CAP = 75 상한, 기존 >75 값은 보존)
  applyRecoveryToLowestPillarCappedAt75(next, REGIME_RECOVERY_RATE[prev.regimeType]);
}
```

### 3.2 최약 지표 페널티 & 국가별 안정성 (`CountryStability: 0 ~ 100`)
```ts
function calcCountryStability(c: Country): number {
  const base =
    0.28 * c.politicalStability +
    0.28 * c.economicHealth +
    0.26 * c.socialStability +
    0.18 * c.geopoliticalSecurity;
  const minPillar = Math.min(
    c.politicalStability,
    c.economicHealth,
    c.socialStability,
    c.geopoliticalSecurity
  );
  // [기준 문서 30 -> 검증 제안 35 반영 시 임계치 35 사용; 현행 기준은 30]
  const WEAKEST_THRESHOLD = 35; // (4장 영향 분석 참조)
  const penalty = Math.max(0, 0.65 * (WEAKEST_THRESHOLD - minPillar));
  return clamp(base - penalty, 0, 100);
}
```

### 3.3 국가별 가중치, 클러스터 연쇄 위험, `Global Stability` (`0 ~ 100`)
- **`globalWeight`**: 국가별 정적/준정적 실수 (`1.0 ~ 5.0`).
- **클러스터 정의**: `CountryStability < 40` 또는 `Stage >= 2` 위기를 보유한 국가들을 "위기 노드(Crisis Node)"로 보고, 그래프 연결선(`Border` 또는 `Trade`)으로 인접한 위기 노드들의 연결 요소(Connected Component) 크기가 `2` 이상일 때 1개의 클러스터로 집계한다(BFS/DFS).

```ts
function calcGlobalStability(countries: Country[], links: Link[]): number {
  let weightedSum = 0;
  let weightTotal = 0;
  let collapsedCount = 0;

  for (const c of countries) {
    const stab = calcCountryStability(c);
    weightedSum += stab * c.globalWeight;
    weightTotal += c.globalWeight;
    if (stab < 25) collapsedCount++;
  }

  const weightedAvg = weightedSum / weightTotal;
  const collapsedPenalty = Math.min(18, 3.5 * collapsedCount);
  const clusterCount = countConnectedCrisisClusters(countries, links); // size >= 2 컴포넌트 수
  const clusterPenalty = Math.min(16, 4.0 * clusterCount);

  return clamp(weightedAvg - collapsedPenalty - clusterPenalty, 0, 100);
}
```

### 3.4 국가 간 전염 & `Daily Contagion Cap` (Double-Buffered)
- **주의**: 반드시 `prevCountries`에서만 송신국 값을 읽고, 수신국 누적 버퍼 `contagionDelta[v]`에 기록한 뒤 일괄 합산한다.
- **지연 버퍼(`Delay`)**: 송신국이 임계치 아래로 떨어진 연속 일수 `breachDays`가 링크 지연(`Trade: 3일`, `Border: 2일`, `Bloc: 4일`) 이상일 때 전염 활성화.

```ts
// 1단계: 송신국 u -> 수신국 v 전파량 누적 (전부 prevCountries 기준)
for (const link of links) {
  const u = prevMap[link.from];
  const v = prevMap[link.to];
  const firewallMult = hasActiveFirewall(v, link.type) ? 0.30 : hasPeacekeeping(v) ? 0.50 : 1.0;
  const hopMult = u.activeStage >= 2 || isPrimarySource(u) ? 1.0 : 0.30; // 2차 홉 감쇠

  if (link.type === 'trade' && u.economicHealth < 45 && u.tradeBreachDays >= 3) {
    contagionDelta[v.id].economic += -0.035 * (45 - u.economicHealth) * link.weight * firewallMult * hopMult;
  }
  if (link.type === 'border' && (u.socialStability < 40 || u.politicalStability < 35) && u.borderBreachDays >= 2) {
    const severity = Math.max(40 - u.socialStability, 35 - u.politicalStability, 0);
    contagionDelta[v.id].social += -0.030 * severity * firewallMult * hopMult;
    contagionDelta[v.id].geopolitical += -0.025 * severity * firewallMult * hopMult;
  }
  if (link.type === 'bloc' && (u.politicalStability < 30 || u.activeStage >= 2) && u.blocBreachDays >= 4) {
    contagionDelta[v.id].political += -0.020 * Math.max(35 - u.politicalStability, 10) * firewallMult * hopMult;
  }
}

// 2단계: Daily Contagion Cap 적용 후 nextCountries에 반영
for (const v of nextCountries) {
  const d = contagionDelta[v.id];
  v.economicHealth     = clamp(v.economicHealth     + Math.max(-1.5, d.economic), 0, 100);
  v.socialStability    = clamp(v.socialStability    + Math.max(-1.8, d.social), 0, 100);
  v.politicalStability = clamp(v.politicalStability + Math.max(-1.2, d.political), 0, 100);
  v.geopoliticalSecurity = clamp(v.geopoliticalSecurity + Math.max(-1.5, d.geopolitical), 0, 100);
}
```

### 3.5 `Official Budget`, `Legitimacy`, `Black Funds`, `Global Exposure`
- **단위 및 범위**: `Budget [0..350]`, `Legitimacy [0..100]`, `Black Funds [0..200]`, `Global Exposure [0..100]`.
- **주간 정산 (`day % 7 === 0`)**:
```ts
// Official Budget
const tierPenaltyMult = state.globalExposure >= 60 ? 0.70 : 1.0;
const rawWeeklyBudget = (18 + 0.35 * state.globalStability + 0.25 * state.legitimacy) * tierPenaltyMult;
const weeklyBudget = Math.max(state.legitimacy > 0 ? 25 : 0, rawWeeklyBudget); // 최소 유지비 바닥 25
state.officialBudget = clamp(state.officialBudget + weeklyBudget, 0, 350);

// Black Funds (Model BF-1 — APPROVED)
const strongholds = countries.filter(c => c.hiddenControl >= 50).length;
const strongholdGross = strongholds * (state.globalExposure >= 60 ? 1.5 : 3.0);
const strongholdUpkeep = strongholds * 1.0;
const weeklyBlack = 6 + strongholdGross - strongholdUpkeep; // 평시 6 + 2N, Tier 2+ 시 6 + 0.5N
state.blackFunds = clamp(state.blackFunds + weeklyBlack, 0, 200);

// Global Exposure 자연 감쇄 및 Tier 역풍
if (!state.usedCovertActionInLast7Days && state.globalExposure < 85) {
  state.globalExposure = clamp(state.globalExposure - 1.2, 0, 100);
}
if (state.globalExposure >= 35 && state.globalExposure < 60) state.legitimacy -= 1.5;
else if (state.globalExposure >= 60 && state.globalExposure < 85) state.legitimacy -= 4.5;
else if (state.globalExposure >= 85) {
  state.legitimacy -= 8.0;
  // Tier 3 거점 이탈: 모든 거점 hiddenControl -3/주
}
state.legitimacy = clamp(state.legitimacy, 0, 100);
```

### 3.6 `Standing Directives` (권한 위임 규칙 — 1차 프로토타입 제외)
- 1차 프로토타입 범위(`REQ-06` / `REVIEW_RESOLUTION.md` §2 #5)에서는 비활성(No-op)으로 유지하며, 확장 인터페이스 경계만 보존한다.

### 3.7 위기 발생 조건 및 진행 단계 (Stage 0 ~ Stage 3)
*(※ 아래 수치 상수는 `CRISIS_PARAMETER_SPEC.md` 및 `REQ-03 / REQ-05` 승인 모델 기준임)*
- **압력 누적 (`crisisPressure: 0 ~ 100`, 국가별 내부 카운터)**:
  - `minPillar < 45` 또는 `economicStress > 60`일 때 매일 `pressure += 0.35 * max(0, 45 - minPillar) + 0.25 * max(0, economicStress - 60)`에 체제 배율(`Dem 0.85 / Auth 0.75 / Frag 1.25`), Tier 3 배율(`GE >= 85 ? 1.25 : 1.0`), 긴장 배율(`tension ? 1.35 : 1.0`) 적용.
  - 양호 상태(`minPillar >= 55 && economicStress < 45`)면 매일 `pressure -= 2.5`.
  - **개입 직접 감소 (`REQ-05` 확정)**: 공식 개입 완료 시 `crisisPressure -30`, 비밀 개입은 직접 감소 `0` (지표 안정화를 통한 간접 진정만 허용).
- **단계 전이**:
  - `Stage 0 (Latent)`: `pressure >= 40` 도달 시 잠복 징후 생성 (`intelCoverage >= 35`면 권역 경보, `>= 70`이면 원인·예상일 공개).
  - `Stage 1 (Localized)`: `pressure >= 100`이 `4일` 연속 유지(AND 쿨다운 `0`) 시 발발 (`pressure = 0` 리셋, 위기 객체 생성; 단 `Authoritarian` + `Stress >= 75`는 `Stage 2` 직행 가능). 매일 대상 기둥 `-0.4/day`.
  - `Stage 2 (National)`: Stage 1이 `12일`간 미해결 AND (`CountryStability < 45` OR 인접 위기) 시 격상. 매일 2개 기둥 `-0.7/day` + 인접국 전염 즉시 활성화.
  - `Stage 3 (Regional Cascade)`: Stage 2가 `15일`간 미해결 AND 인접국 중 1곳 이상이 동시에 `Stage >= 2`에 진입 시 격상. 매일 전 기둥 `-1.1/day`.
- **해결 조건**: 대상 원인 지표가 `>= 52`로 5일 연속 유지되거나, `OP_BLACK_SEAL`(비밀 강제 봉합)로 종결되면 위기 종료(`21일` 쿨다운; `Stage 2+` 비밀 해결 시 `+10 BF`).

---

## 4. 계산 순서 의존성 및 표준 `stepDay` 파이프라인

계산 순서가 뒤바뀌면 결정론과 전략적 인과가 훼손된다. 예컨대 `Contagion`을 배열 순서대로 즉시 반영하면 인덱스 앞쪽 국가의 변화가 같은 날 뒤쪽 국가에 2중 적용되며, `GlobalStability`를 드리프트 이전에 계산하면 하루 지연된 숫자가 표시된다.

따라서 엔진은 매일 아래 **고정 파이프라인 (`Step 4.5 GlobalEvent` 포함)**을 엄격히 따른다.

```text
stepDay(prevState, playerCommands):
  0. [Cooldown]    activeModifiers.remainingDays, crisisCooldownDays, scandalCooldownDays 차감
  1. [Input]       플레이어 직접 명령 검증 및 대기 큐 등록 (공식 delay=2~3, 비밀 delay=0~1)
  2. [Resolve]     만료(delay === 0)된 진행 중 작전(공식/비밀) 효과 적용 + localSuspicion/스캔들 + usedCovertFlag 기록
  3. [Weekly]      (day % 7 === 0) Budget & BF-1 주간 정산 → localSuspicion/Exposure 감쇄 & Tier 역풍 → (위임 훅 No-op)
  4. [Monthly]     (day % 30 === 0) 이사회 정례 감사(round((GS-58)/8), 스캔들·노출 통합 -3 캡)
  4.5[GlobalEvent] 예정된 5개 윈도우 글로벌 이벤트 발동(해당 일자일 때), 공식 방어막(0.6x/0.7x) 및 쿨다운(0.5x) 적용
  5. [Drift]       preDriftSnapshot 기준 각 국가 내부 인과 드리프트 및 자연 회복(상한 75) 계산
  6. [Cascade]     preDriftSnapshot 기준 5종 링크 전염량 계산 → Daily Cap 적용 후 합산
  7. [Crisis]      crisisPressure 갱신 → Stage 0~3 발발/격상/해결 처리 → 뉴스·브리핑 델타 생성
  8. [Metrics]     최신 countries 기준 CountryStability(임계 35), GlobalStability, GlobalDominance 재계산
  9. [EndCheck]    패배 조건(GS<=15, GS<=25*14d, Legitimacy<=0, Exposure>=100) 및 day===365 Gate(>=55)/Grade 판정
```

---

## 5. 변경 이력 (`REVIEW_RESOLUTION.md` 정합)
- **2026-12-02 (`REQ-01 ~ REQ-06` 승인 반영)**: 초기 `GlobalStability`를 `64.07`로 정합, `예산 전용`을 `DEPRECATED`로 폐기, 주간 정산을 `Model BF-1`(`6 + 3N - 1N`, Tier 2 시 `6 + 0.5N`)로 교체, `Standing Directives` 1차 제외(No-op) 반영, 공식 `-30` / 비밀 `0` 위기압력 규칙 및 `Gate >= 55` 반영.
- **2026-12-02 (Phase 2 정합 반영)**: `OP_ELITE_COOPT = 26 BF`, `NATURAL_RECOVERY_PILLAR_CAP = 75`, `Step 4.5 GlobalEvent` 파이프라인 및 `BA-03`(`Hidden-Only` vs `Covert-Overreach`) 실측 검증 반영.
