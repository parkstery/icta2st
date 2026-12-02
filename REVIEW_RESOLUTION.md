# REVIEW_RESOLUTION.md

> **상태 선언**: 본 문서는 **Phase 0.5 — Design Resolution 최종 승인 기록**입니다. 사용자 최종 승인을 획득한 항목(`REQ-01 ~ REQ-06`)을 모두 **`APPROVED`**로 승격했으며, 대안안(`BF-2`)은 `REJECTED`, 폐기된 예산 전용 규칙은 `DEPRECATED`로 관리합니다.  
> **Phase 1 착수 여부**: **`APPROVED (Phase 1 구현 진행)`** — 2026-12-02 사용자 최종 승인 완료.

---

## 1. 문서 목적 및 적용 범위

- **목적**: Phase 0 감사에서 도출된 `BLOCKED` 항목(`Black Funds` 경제 모델, `intelCoverage >= 35` 표시 정밀도)과 문서 간 충돌 5건, 미정의 세부 규칙(`localSuspicion` 발각, 월간 이사회 감사, `Gate/Grade` 임계치)을 해소하고, 통합 밸런스 검증 명세를 수립해 Phase 1 구현 착수 기준을 확립한다.
- **적용 범위**: `ICTA Next` 1차 프로토타입 (`src/sim/`, `src/data/`, `src/state/`, 최소 검증 UI).
- **보존 원칙**: 자원 간 임의 환산 금지(`Official Budget ↔ Black Funds` 금지), 365일 안정성 관리 최우선, `Standing Directives` 및 분기별 대형 글로벌 이벤트 1차 제외 원칙을 그대로 유지한다.

---

## 2. 기존 승인 사항 (`APPROVED` — 재승인 요청 제외)

| # | 승인 항목 | 출처 문서 | 상태 | 비고 |
| --- | --- | --- | --- | --- |
| 1 | 대외적 목표 `Stability` / 실질 권력 `Hidden` / 이중 권력 동시 운용 | `ICTA_GAME_IDENTITY.md` | `APPROVED` | 핵심 정체성 불변 |
| 2 | 우선순위: (1) 365일 안정성 관리 > (2) 위기 대응 > (3) 정보 수집(수단) | `ICTA_GAME_IDENTITY.md`, 지시서 §2.1 | `APPROVED` | 미니게임화 금지 |
| 3 | 공식·비공개 자원 분리 및 **자원 간 임의 환산 금지** | 지시서 §4.4, Addendum §2.2 | `APPROVED` | `Budget→BF` 전용 규칙은 폐기 대상 |
| 4 | `intelCoverage < 35`일 때 실제값 UI 미전달 및 **추정 범위 표시** | 지시서 §4.1, Addendum §2.4 | `APPROVED` | `35+` 정밀도는 §5에서 해소 |
| 5 | 1차 제외: `Standing Directives`, 분기 글로벌 대형 이벤트, 멀티/서버/배포 | 지시서 §3.2, Addendum §2.4 | `APPROVED` | 확장 경계만 유지 |
| 6 | 14개 전략 국가 ID·가중치(`sum=32.0`) 및 33개 희소 관계 네트워크 | `WORLD_COUNTRY_DATA.md`, `COUNTRY_RELATIONSHIP_MATRIX.md` | `APPROVED` | `localSuspicion` 초기값 보완 필요 |
| 7 | 순수 TS 엔진 분리, 시드 기반 PRNG, Double-Buffered 전염, `stepDay` 9단계 | `SIMULATION_REPRODUCIBILITY.md` | `APPROVED` | `Standing Directives` 단계는 1차 No-op |
| 8 | 안정성은 진행 `Gate`, 영향력 우위는 결산 `Grade` 반영 | Addendum §2.4, §6.1 | `APPROVED` | 구체 임계치는 §9·§11 확인 |
| 9 | JSON 세이브/로드 (`schemaVersion` 및 `rngState` 포함, 로컬 저장) | 지시서 §9 | `APPROVED` | 1차 로컬 전용 |

- **외부 식별자 확인 기록**: 지시서 및 Addendum §2.4/§6.2에서 언급된 `U-07~U-11` 및 `O-1(공식 압력 -30 / 비밀 0)` 식별자는 현재 저장소 내 17개 `.md` 파일 검색 결과 **존재하지 않음**을 확인했습니다. 저장소에는 `CRISIS_PARAMETER_SPEC.md` §1.3의 `INTERVENTION_PRESSURE_DROP_OFFICIAL = -28`과 `INTERVENTION_PRESSURE_DROP_COVERT = -35`만 후보(`CANDIDATE`)로 기록되어 있습니다.

---

## 3. 기존 설계 충돌 목록 (`CONFLICT` / `UNDEFINED` / `CANDIDATE`)

| ID | 분류 | 관련 문서 및 절 | 기존 정의 | 문제점 | 최종 확정안 (`APPROVED`) | 승인 상태 |
| --- | --- | --- | --- | --- | --- | --- |
| `C-01` | `CONFLICT` | `BALANCE_AND_PARAMETER_DESIGN` §5.1 vs Addendum §2.2/§3.3 | 예산 전용(`30 Budget → 20 BF`) 존재 vs 자원 환산 금지 | 공식·비밀 자원 분리 원칙과 정면 충돌 | **예산 전용 `DEPRECATED` 처리** 및 순수 `BF` 모델(`BF-1`) 확정 | **`APPROVED`** (`REQ-01`) |
| `C-02` | `CANDIDATE` / `UNDEFINED` | `BALANCE_AND_PARAMETER_DESIGN` §3.1, 지시서 §5 | 초기 `40`만 제안, 주간 `+8`/거점 `+2.4` 미승인, 유지비·실패처리·보상 미정의 | 초기 `40` 소진 후 비공개 권력 영구 정지 위험 | **모델 `BF-1` 확정** (상세 4장 참조) | **`APPROVED`** (`REQ-01`) |
| `C-03` | `UNDEFINED` | `CORE_GAMEPLAY_AND_SIMULATION_SPEC` §6.3, 지시서 §4.1 | `<35`만 추정 범위 확정, `35~69`/`70~100` 정밀도·산식 없음 | `35+` UI 표시 기준 및 역산 방지 규칙 누락 | **3단계 정밀도 공식 & DTO 은닉 확정** (상세 5장 참조) | **`APPROVED`** (`REQ-02`) |
| `C-04` | `CONFLICT` | `CORE_GAMEPLAY` §3.2 (`30`) vs `SIMULATION_VALIDATION` §1.1 (`35`) | 최약 지표 페널티 발동 임계치 `30` vs `35` | `30`은 붕괴(`25`)와 간격이 좁아 조기 경보 약함 | **`35`로 통일 확정** | **`APPROVED`** (`REQ-03`) |
| `C-05` | `CONFLICT` / `CANDIDATE` | `ICTA_NEXT_ARCHITECTURE` (`50/75/90`) vs `CORE_GAMEPLAY` (`35/60/85/100`) | Blowback 경계 불일치 + 주간 `-1.2` 자연 감쇄 미승인 | 초반/후반 노출 리스크 기준 모호 | **`35/60/85/100` + 무작전 주간 `-1.2` 감쇄 확정** (`Tier 3 제외`) | **`APPROVED`** (`REQ-03`) |
| `C-06` | `CONFLICT` | `ICTA_NEXT_ARCHITECTURE` (`20·7d/10`) vs `CORE_GAMEPLAY` (`25·14d/15`) | 세계 안정성 패배 임계치 불일치 | 대응 가능 시간창 및 패배 난이도 차이 | **`<=25 연속 14일` / `<=15 즉시 패배` 확정** | **`APPROVED`** (`REQ-03`) |
| `C-07` | `UNDEFINED` / `CANDIDATE` | `GAMEPLAY_STRESS_TEST` §2, Addendum §5.4 | Day 30..360 감사 수식 및 `localSuspicion` 스캔들 임계치 미정의 | 감사 등급·예산 연동 및 Layer 1 폭로 발동 불가 | **연속 보간 감사식 + `localSuspicion >= 60` 스캔들 확정** (상세 6·8장) | **`APPROVED`** (`REQ-04`) |
| `C-08` | `CONFLICT` | `FIRST_PROTOTYPE_PLAN` §2.1 vs 최신 지시서 §3.1/§6/§7 | 5지표/4액션 vs 4기둥+Stress+Intel+5층링크+4위기 | 1차 구현 범위 혼선 | **최신 지시서 범위 확정** (상세 9장 매핑) | **`APPROVED`** (`REQ-06`) |
| `C-09` | `CONFLICT` | `CRISIS_PARAMETER_SPEC` (`-28 / -35`) vs Addendum §6.2 (`O-1: -30 / 비밀 0`) | 공식 vs 비밀 작전의 `crisisPressure` 직접 감소 규칙 차이 | 비밀 작전이 압력까지 직접 깎으면 공식 위기대응과 역할 중첩 | **공식 `-30` / 비밀 `0` 확정** (직접 감소 차단, 지표 개선을 통한 간접 진정만 허용) | **`APPROVED`** (`REQ-05`) |
| `C-10` | `CONFLICT` | `GAMEPLAY_STRESS_TEST` (`GS 66.5`) vs `WORLD_COUNTRY_DATA` (`GS 64.07`) | 초기 14개국 산술 합산이 `64.07`임 | 문서 간 예시 숫자 불일치 | **`WORLD_COUNTRY_DATA` 실산출 `64.07` 확정** | **`APPROVED`** |

---

## 4. Black Funds 경제 모델 (12개 항목 확정안 및 비교 기록)

### 4.1 12개 필수 항목 정의 (`Model BF-1` — `APPROVED`)
*원칙: `Official Budget`과의 직접 환산은 **`DEPRECATED`**로 완전히 제거합니다.*

| # | 항목 | 정의 (`Model BF-1`) | 상태 |
| --- | --- | --- | --- |
| 1 | **초기 Black Funds** | 캠페인 시작(Day 1) 시 **`40`** (`max 200`) | `APPROVED` |
| 2 | **정기 수입** | 매주(`day % 7 === 0`) 기본 비공식 기금 **`+6`** *(기존 후보 `+8` 하향 조정)* | `APPROVED` |
| 3 | **거점 운영 수입** | `hiddenControl >= 50` 국가 1개당 주간 **`+3.0`** *(Tier 2 Exposure `>= 60` 시 `-50%` → `+1.5`)* | `APPROVED` |
| 4 | **거점 유지비** | `hiddenControl >= 50` 국가 1개당 주간 **`-1.0`** *(Tier 2 시에도 유지비는 `-1.0` 고정 → 순수익 `+0.5`로 급감)* | `APPROVED` |
| 5 | **작전별 비용** | ① 정보망 침투 `15` / ② 여론·정보 공작 `25` / ③ 엘리트 포섭 `26` *(Phase 2 `35→26` 확정)* / ④ 강제 봉합 `50` / ⑤ 커버업 `30` *(Tier 2+ 시 커버업 `45`)* | `APPROVED` (Phase 2 갱신) |
| 6 | **작전 실패 시 비용 처리** | **명령 검증 실패**(자금/슬롯 부족): `0` 차감(원자적 거부). **착수 후 현지 발각 실패**: 선차감 비용 **전액 몰수(환불 없음)** + `localSuspicion +15` + `Exposure +5` | `APPROVED` |
| 7 | **성공 작전 자금 회수** | 일반 비밀 작전 성공 시 자금 회수 **없음 (`0`)** *(작전 남용 방지)* | `APPROVED` |
| 8 | **위기 해결 특별 보상** | `Stage 2` 이상 위기를 비밀 작전으로 종결한 경우에만 1회성 비공식 자금 회수 **`+10`** *(단, 투입비 `50` 대비 순지출 `-40` 유지)* | `APPROVED` |
| 9 | **정산 시점** | 매주 **`day % 7 === 0`** (`stepDay` 3단계) 일괄 정산 (수입 합산 후 거점 유지비 차감) | `APPROVED` |
| 10 | **자금 부족 시 작전 제한** | 보유 `Black Funds < 작전 비용`이면 해당 비밀 작전 실행 불가 (`INSUFFICIENT_BLACK_FUNDS` 반환, 부분 실행 불가) | `APPROVED` (원자성) |
| 11 | **자금 회복 경로** | ① 주간 기본 기금(`+6/주`), ② 기존 거점 순수익(`+2/주/거점`), ③ `Stage 2+` 위기 비밀 해결 보상(`+10`) — **예산 전용 없이도 최소 3주 내 재작전 가능** | `APPROVED` |
| 12 | **Global Exposure 연동** | `Global Exposure >= 60` (Tier 2): **거점 수입 `-50%`** 및 **커버업 비용 `1.5x` (`30 → 45`)**. Exposure가 BF를 임의 증감 환산하지 않고 지하 자금망 효율을 저하시킴 | `APPROVED` |

### 4.2 거점 확보 비용 및 상실 조건 (`APPROVED`)
- **거점(`hiddenControl >= 50`) 확보 비용**:
  - `WORLD_COUNTRY_DATA.md` 기준 초기 `hiddenControl`은 국가별로 `10 ~ 20` 분포.
  - `OP_ELITE_COOPT(26 BF, hiddenControl +20)` 및 `OP_COVERT_PUBLIC(25 BF, hiddenControl +14)` 기준, 초기 `16~20` 국가(`MENA_GULF`, `EURA_NORTH`, `EEU_BALKAN`, `AFR_SUB`)는 **2회 작전(`51 ~ 52 BF`)**으로 거점 달성 가능. 초기 `10~14` 국가는 **2~3회 작전(`52 ~ 78 BF`)** 소요.
- **거점 상실 조건**:
  1. **현지 스캔들 발각 (`localSuspicion >= 60`)**: 해당국 `hiddenControl -12` 하락 → `50` 미만 추락 시 거점 지위 즉시 상실.
  2. **전역 `Tier 3` 신뢰 붕괴 (`Global Exposure >= 85`)**: 주간 정산마다 모든 거점 `hiddenControl -3/주` 자연 이탈.
  3. **체제 붕괴 (`Stage 3` 위기 장기화 또는 `CountryStability < 25`)**: 내전/정변 여파로 해당국 `hiddenControl -15` 1회 이탈.

### 4.3 후보 모델 2종 비교 및 실제 잔액 검증 (누적 가용 자금 vs 실제 잔액)

- **비교 대상**:
  - **`Model BF-1` (최종 승인 `APPROVED`)**: 초기 `40`, 주간 기본 `+6`, 거점 수입 `+3.0` / 유지비 `-1.0` (거점당 순수익 `+2.0/주`, 단 Tier 2 시 거점 수입 `-50%` → `+1.5 - 1.0 = +0.5/주`), Stage 2+ 비밀 해결 보상 `+10`, 상한 `200`.
  - **`Model BF-2` (기각 대조군 `REJECTED` — 기존 후보값 기반, 예산전용 제외)**: 초기 `40`, 주간 기본 `+8`, 거점 `+2.4` (유지비 `0`), Tier 2 수입 페널티 없음, 상한 `200`. *(※ 주간 수입 `0` 모델은 Day 1 `40` 소진 후 영구 정지되므로 폐기)*

#### (A) 무지출 기준 누적 가용 자금 & Exposure Tier 2 전후 주간 순수입 검증
| 거점 수 | `BF-1` 평시 주당 순수입 | `BF-1` **Tier 2** 주당 순수입 | Day 1 | Day 30 (4주) | Day 90 (12주) | Day 180 (25주) | Day 365 (52주) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **0개** | **`+6.0 / 주`** | **`+6.0 / 주`** *(기본 +6 유지)* | `40` | `64` (`BF-2: 72`) | `112` (`BF-2: 136`) | `190` (`BF-2: 240`) | `352` (`BF-2: 456`) |
| **1개** | **`+8.0 / 주`** | **`+6.5 / 주`** (`+6 + 0.5`) | `40` | `72` (`BF-2: 81.6`) | `136` (`BF-2: 164.8`) | `240` (`BF-2: 300`) | `456` (`BF-2: 580.8`) |
| **3개** | **`+12.0 / 주`** | **`+7.5 / 주`** (`+6 + 1.5`) | `40` | `88` (`BF-2: 100.8`) | `184` (`BF-2: 222.4`) | `340` (`BF-2: 420`) | `664` (`BF-2: 830.4`) |
| **5개** | **`+16.0 / 주`** | **`+8.5 / 주`** (`+6 + 2.5`) | `40` | `104` (`BF-2: 120`) | `232` (`BF-2: 280`) | `440` (`BF-2: 540`) | `872` (`BF-2: 1080`) |

> **Tier 2 검증**: `Global Exposure >= 60` 진입 시 거점 운영 수입(`+3.0`)만 절반(`+1.5`)으로 감소하고, 기본 기금(`+6`)과 거점 유지비(`-1.0`)는 유지되므로 거점당 순수익은 **`+0.5/주`**로 정확히 축소됩니다.

#### (B) 작전 빈도(5 / 10 / 20회)·지출 조합·실패율에 따른 실제 잔액 시뮬레이션 (`BF-1` 산술 검산)
| 운용 패턴 (거점 운영 포함) | 유형별 지출 조합 (실패 0회 기준) | Day 30 실제 잔액 | Day 90 실제 잔액 | Day 180 실제 잔액 | Day 365 실제 잔액 | 실패율(`15%`/`30%`) 반영 및 평가 |
| --- | --- | --- | --- | --- | --- | --- |
| **저강도 5회** *(거점 0개)* | 침투(`15`)×2 + 여론(`25`)×2 + 엘리트(`35`)×1 = **`-115`** *(Day 30:-40, D90:-75, D180:-115, D365:-115)* | **`24`** | **`37`** | **`75`** | **`200`** *(상한 도달)* | 5회만 쓰면 후반 잔액이 상한(`200`)까지 쌓임. 15% 실패(1회 `-25`) 시 D365 `200`. |
| **중강도 10회** *(거점 1개, D35 확보)* | 침투(`15`)×3 + 여론(`25`)×3 + 엘리트(`35`)×3 + 커버업(`30`)×1 = **`-255`** *(D30:-60, D90:-120, D180:-185, D365:-255)* | **`4`** | **`6`** | **`45`** | **`191`** | 초중반(`D30~90`) 잔액이 `4~6`으로 매우 팽팽하며, **실패율 15%(평균 `-35`) 시 중반 작전 1회 지연**, **30%(평균 `-85`) 시 거점 확보 지연으로 D365 잔액 약 `75~95`**로 압박 유지. |
| **고강도 20회** *(거점 3개, D35·D75·D90 확보)* | 침투(`15`)×4 + 여론(`25`)×6 + 엘리트(`35`)×6 + 봉합(`50`)×2 + 커버업(`30`)×2 = **`-580`** *(S2+ 보상 +20 → 순지출 `-560`)* | **`4`** | **`18`** | **`62`** | **`46`** *(평시)*<br>**`적자(-14)`** *(Tier 2 10주)* | Tier 2에 10주간 진입하면 수입이 `45 BF` 줄고 커버업 단가(`+15`)까지 뛰어 **20회를 풀가동하려면 1~2회 작전을 줄이거나 보상 위기를 노려야 함**. 실패율 15% 시 최대 `16~17회`로 자동 제약됨. |

- **작전 소진 및 회복 검증 (10.3 B 연계)**:
  - Day 1에 `OP_ELITE_COOPT(26)`을 실행해 잔액 `14 BF`가 되어도(거점 0개), `BF-1` 주간 기본 `+6/주` 덕분에 Day 7(`20 BF` → 정보 침투 `15`), Day 14(`26 BF` → 엘리트 포섭 `26`) 재개가 가능하며, `EEU_BALKAN`/`MENA_GULF`에서 Day 15~30 내 첫 거점(`>=50`) 달성이 가능합니다.

---

## 5. `intelCoverage` 정밀도 및 데이터 경계 규칙 (`APPROVED`)

### 5.1 3단계 정밀도 및 반폭 공식
| 구간 | 수준 | 반폭 $h$ 공식 (`halfWidth`) | 반폭 범위 | UI 표시 정보 |
| --- | --- | --- | --- | --- |
| **`0 ~ 34`** | 낮음 (`LOW`) | $h = \text{round}\big(18 - \frac{\text{intel}}{34} \times 8\big)$ | `±10 ~ ±18` | 넓은 추정 범위 `[min, max]`, 조기 경보 없음, 위기 원인 미표시 |
| **`35 ~ 69`** | 중간 (`MEDIUM`) | $h = \text{round}\big(8 - \frac{\text{intel} - 35}{34} \times 4\big)$ | `±4 ~ ±8` | 좁은 추정 범위 `[min, max]`, **`Stage 0` 압력 조기 경보 표시** |
| **`70 ~ 100`** | 높음 (`HIGH`) | $h = 0$ | `±0` | **정확한 수치 공개**, **주원인 변수 및 예상 발발/격상 잔여일** 공개 |

### 5.2 실제값 은닉 및 정보 누출 방지 검증 (역산·시간 교차·비대칭 차단)
- **UI DTO 데이터 경계 (`actualValue` 완전 제거)**: `src/sim/`는 내부 `Country`에 정확값을 유지하되, UI Projection 계층(`buildCountryView`)은 `intelCoverage < 70`인 비밀·내부 지표(`P, E, S, G, economicStress, hiddenControl`)에 대해 **실제 수치 필드를 DTO에서 완전히 삭제**하고 `{ kind: 'range', min, max }`만 반환한다. (`officialStanding`은 공개 외교 신뢰도이므로 상시 공개)
- **5대 정보 누출 공격 벡터 방어 검증**:
  1. **중간값 역산 방지**: 결정론적 편향 노이즈 $u \in [-0.55, +0.55]$ (`hash(seed, countryId, metricKey, intelTier)`)를 중심점에 더해 `center = trueVal + u * h`로 편향시키므로 `(min + max) / 2 !== trueVal` 이 되어 중앙값 역산이 불가능하다.
  2. **시간 교차 삼각측량(Temporal Intersection Leak) 차단**: 매주(`epoch`)마다 노이즈 부호를 새로 굴리면 3~4주간 범위의 교집합을 구해 실제값을 역산할 수 있다. 이를 막기 위해 **편향 계수 `u`는 `(seed, countryId, metricKey, intelTier)` 단위로 고정**하고, `trueVal`이 현재 표시 구간의 내부 안전 코어(`[center - 0.5*h, center + 0.5*h]`)를 벗어날 때만(히스테리시스) `center`를 갱신하며 `LOW` 구간에서는 양 끝을 `2` 단위로 양자화한다. 따라서 평시에는 범위가 불필요하게 흔들리지 않아 시간 교차 역산이 차단된다.
  3. **경계 비대칭 누출 차단**: `u * 0.55 * h` 편향으로 `h >= 4` 구간에서 `trueVal`은 항상 구간 끝에서 최소 `0.45 * h`(`>= 1.8`) 안쪽에 위치하므로, `[min, max]`가 `0`이나 `100`에 부딪혀도 실제값이 경계에 닿아 노출되지 않는다. (`min <= trueVal <= max` 포함 조건을 안전하게 만족하되 끝값 누출 없음)
  4. **국가 및 지표 간 정보 독립성**: 해시 키에 `(countryId, metricKey)`를 모두 포함하므로 한 국가의 `P` 편향 방향이 같은 국가의 `E`나 인접 국가의 `P` 추정 오차와 상관관계를 갖지 않는다.
  5. **결정론적 재현성 및 전환 일관성**:
     - `intel=20` (`LOW`, `h=13`): `actualValue === undefined`, 폭 최대 `26`, `min <= trueVal <= max`.
     - `intel=34 → 35`: `h=10 → 8` 축소 및 `Stage 0` 조기 경보 활성화.
     - `intel=69 → 70`: `{ kind: 'range' }` → `{ kind: 'exact', value }` 전환 + 원인/잔여일 공개.
     - `intel=70 → 65` 하락 시: 즉시 `{ kind: 'exact' }` 제거 및 `{ kind: 'range', h=4 }` 복귀.

---

## 6. `Global Exposure` 2계층 구조, `localSuspicion` 상세 및 Blowback (`APPROVED`)

### 6.1 Layer 1 — 국가별 `localSuspicion` (`0~100`, 초기값 `0`) 상세 규칙
1. **작전 유형별 기본 증가량 (`baseSuspicion`)**:
   - `OP_INTEL_INFILTRATE` (`15 BF`): `+6` *(Global Exposure `+2`)*
   - `OP_COVERT_PUBLIC` (`25 BF`): `+14` *(Global Exposure `+5`)*
   - `OP_ELITE_COOPT` (`26 BF`): `+20` *(Global Exposure `+7`)*
   - `OP_BLACK_SEAL` (`50 BF`): `+28` *(Global Exposure `+12`)*
   - `OP_COVER_UP` (`30 BF`, Tier 2+ `45 BF`): 지정 국가 `localSuspicion -22` AND `Global Exposure -10`
   - *적용 보정식*: `ΔlocalSuspicion = base × regimeExposureMult × (officialStanding >= 65 ? 0.60 : 1.0)`
2. **주간 자연 감소량**: 해당 국가에서 직전 7일간 비밀 작전(실행·발각)이 없었으면 주간 **`-2.5`** (`0` 하한).
3. **스캔들 발생 후 초기화**: `localSuspicion >= 60` 도달 시 `[LOCAL_SCANDAL]` 발동:
   - `Global Exposure +10`, 해당국 `officialStanding -15`, `hiddenControl -12`, `politicalStability -6`
   - **초기화 규칙**: `localSuspicion`은 `0`이 아니라 **`30`으로 초기화**하고 `scandalCooldownDays = 14일` 부여(즉시 재발각 루프 방지 및 기존 의심 잔존 반영).
4. **동일 국가 반복 발각 (`scandalCount >= 2`)**:
   - 2회차 발각부터 `Global Exposure` 증가량이 `1회 +10 → 2회 +14 → 3회+ +18`로 가중되며, 해당국 `officialStanding` 추가 `-5`(총 `-20`) 및 `sovereigntySensitivity +0.10` 영구 상승.
5. **다국가 동시 발각 (같은 틱 또는 7일 내 2개국+ 발각)**:
   - 개별 발각 외에 **연쇄 폭로 보너스 `Global Exposure +5`** (1회성) 추가. 단, 단일 틱에서 `localSuspicion` 발각만으로 `Global Exposure`가 한꺼번에 폭주해 즉사하는 것을 막기 위해 **1일 스캔들발 Exposure 상승 상한 `+30/day`** 적용.
6. **월간 감사와의 중복 페널티 방지**:
   - `LOCAL_SCANDAL` 발각 시점에는 전역 `Legitimacy`를 직접 깎지 않는다. `Legitimacy` 감점은 **주간 Blowback Tier 페널티**와 **월간 이사회 감사(직전 30일 스캔들 발생 시 감사 감점 통합 상한 `-3` 캡)**에서만 정산하여 동일 사건에 대한 2중·3중 중복 처벌을 방지한다.

### 6.2 Layer 2 — `Global Exposure` (`0~100`, 초기값 `8`) & Blowback Tier (`APPROVED`)
- **자연 감쇄**: 직전 7일간 전 세계 비밀 작전 0건 **AND** `Global Exposure < 85`일 때 주간 **`-1.2`** (`Tier 3`에서는 자연 감쇄 중단).

| 구간 | 등급 | 구체적 발생 효과 | 회복 가능성 |
| --- | --- | --- | --- |
| `0 ~ 34` | **Tier 0 (잠행)** | 페널티 없음 | - |
| `35 ~ 59` | **Tier 1 (의혹 보도)** | 공식 개입 비용 `+20%`, 주간 `Legitimacy -1.5` | 무작전 자연 감쇄(`-1.2/주`) 또는 커버업(`-10`)으로 Tier 0 복귀 가능 |
| `60 ~ 84` | **Tier 2 (외교 스캔들)** | 공식 예산 `-30%`, **거점 Black Funds 수입 `-50%` (`+3.0 → +1.5`, 순수익 `+0.5/주`)**, 커버업 비용 `1.5x`(`45`), 주간 `Legitimacy -4.5` | 커버업(`45 BF`, `-10`) + 공식 안정화로 Tier 1 복귀 가능 |
| `85 ~ 99` | **Tier 3 (신뢰 붕괴)** | 공식 개입 비용 `+50%`, 공식 예산 `-30%`, 거점 수입 `-50%`, **자연 감쇄 중단**, 주간 `Legitimacy -8.0`, 모든 거점 `hiddenControl -3/주` 이탈, 전 세계 위기 압력 `+25%` *(※ 아직 조직 해체 패배는 아니며 세계 안정성도 별도 산정)* | 자연 감쇄 불가; `45 BF` 커버업을 연속 투입해 `85` 아래로 내려야만 회복 가능 |
| `100` | **전면 폭로 (`ICTA_DISSOLVED_EXPOSURE`)** | **ICTA 조직 해체 패배** *(※ 세계 안정성 자체의 붕괴가 아니라 조직 정체성·존립 패배로 분리 처리; `GlobalStability` 값을 강제로 `0`으로 만들지 않음)* | 회복 불가 (캠페인 종료) |

---

## 7. 세계 안정성 패배 조건 및 `Gate` vs `Grade` 검증 (`APPROVED`)

### 7.1 패배 조건 분리 (안정성 패배 vs 조직 해체 패배)
1. **급성 세계 붕괴 (`GlobalStability <= 15`)**: 즉각 패배 (`GLOBAL_COLLAPSE_ACUTE`).
2. **만성 무질서 붕괴 (`GlobalStability <= 25` 연속 `14일`)**: 14일의 대응 유예 후 패배 (`GLOBAL_COLLAPSE_CHRONIC`); `> 25` 회복 시 카운터 `0` 초기화.
3. **조직 해체 패배 (안정성과 독립)**: `Legitimacy <= 0` (`ICTA_DISSOLVED_LEGITIMACY`) 또는 `Global Exposure >= 100` (`ICTA_DISSOLVED_EXPOSURE`).

### 7.2 안정성 `Gate` (`Day 365 >= 55`) 및 전략별 달성 가능성 검증 (`64.07` 출발)
- **`Gate`와 `Grade`의 엄격 분리**:
  - **`Gate` (합격 관문)**: Day 365 생존 **AND** `GlobalStability >= 55.0`. (`Gate` 미통과 시 `GlobalDominance`와 무관하게 실패 처리).
  - **`Grade` (성과 등급 — `Gate` 통과자에만 부여)**: `GlobalDominance` 및 `Global Exposure` 기준 `S / A / B / C` 산정 (`S`: `Dom>=60 & Exp<40`, `A`: `Dom>=50 & Exp<60`, `B`: `Dom>=35`, `C`: `Dom<35`).
- **초기 `64.07` → Day 365 `>= 55` 전략별 비교 (Phase 1 엔진 실행으로 실측 검증)**:
  1. **위기 방치**: 취약 3국(`MENA_LEVANT`, `EEU_BALKAN`, `SAS_UNION`) 연쇄 전염 + `ClusterPenalty`로 지속 하락 → **`Gate` 미달 및 중도 붕괴 예상**.
  2. **공식 대응 중심**: `Democratic` 핵심국(`Weight 16.5`) 방어에 강하나, `MENA_LEVANT(Sov 1.30)`·`EURA_NORTH(Sov 1.45)` 저항 및 `3~4슬롯`/`2~3일 지연` 제약으로 중후반 `GS 48~56` 경계 등락 → **최적화 시 `Gate 55` 턱걸이 가능하나 `Grade C` (`Dominance ~13`) 정체**.
  3. **비밀 작전 중심**: 초반 빠르나 `Democratic(51.6%)` 국가의 `1.45x` 노출 + 공식 은폐막 부재로 `localSuspicion >= 60` 반복 발각 → `Tier 2~3` 수입 반감 및 `Exposure 100` / `Legitimacy 0` 해체 위험 높아 **`Gate` 도달 극히 곤란**.
  4. **균형 운영**: 민주국 핵심 허브는 공식 차관·방화벽(`officialStanding >= 65` 은폐막), 권위·취약 요충지는 비밀 포섭(`0.80x~0.90x`)으로 역할 분담 시 `BF-1` 거점 3개(`+12/주`) 순환이 안착하며 **초기 `64.07` → Day 365 `65~75`로 안정적 `Gate` 통과 및 `Grade A~S` 달성 가능** 예상.

---

## 8. 월간 이사회 감사 (`Day 30, 60, ..., 360` — `APPROVED`)

- 별도 글로벌 대형 이벤트 없이 지난 30일의 세계 안정성과 노출 상태를 요약 평가한다(지시서 §4.2 준수).
- **기본 평가 산식**: `baseDelta = clamp(Math.round((GlobalStability - 58) / 8), -3, +2)`
  - `GS >= 70` → `+2` / `62~69` → `+1` / `54~61` → `0` / `46~53` → `-1` / `38~45` → `-2` / `< 38` → `-3`
- **스캔들·노출 통합 감점 (중복 방지 상한 적용)**:
  - 감사 당일 `Global Exposure >= 60`이거나 직전 30일 내 `LOCAL_SCANDAL`이 `1건 이상` 발생했으면 긍정 보상(`+`)을 차단하고, 스캔들·노출 통합 페널티 `-min(3, 1 + recentScandalCount + (GE >= 60 ? 1 : 0))`만 1회 적용한다(`auditDelta = clamp(Math.min(0, baseDelta) - penalty, -5, 0)`).
- **공식 예산 연동**: `Legitimacy` 변화가 다음 주간 예산(`18 + 0.35*GS + 0.25*Legitimacy`)에 자동 반영되며, 월간 감사에서 별도의 이중 예산 삭감은 부과하지 않는다.

---

## 9. 프로토타입 범위 및 기존 문서 매핑 (`APPROVED`)

최신 지시서(§3.1) 기준으로 1차 범위를 통합하며, `FIRST_PROTOTYPE_PLAN.md`의 구버전 5지표/4액션은 아래와 같이 흡수·대체합니다.

| `FIRST_PROTOTYPE_PLAN.md` 항목 | 최신 통합 범위에서의 매핑 상태 | 비고 |
| --- | --- | --- |
| `stability` | `CountryStability` (4대 기둥 산출값)으로 **대체** | `0.28P+0.28E+0.26S+0.18G - WeakestPenalty` |
| `economy` | `economicHealth` + `economicStress`로 **확장** | 실업·물가 압력 구분 |
| `unrest` | `socialStability` (`100 - unrest` 관점)로 **대체** | 4대 기둥 통합 |
| `officialStanding`, `hiddenControl` | 동일 명칭으로 **유지** | `intelCoverage`, `localSuspicion` 추가 |
| 개입 4종(공식2+비밀2) | 공식(경제차관, 평화유지/방화벽/제재) + 비밀(정보침투, 여론공작, 엘리트포섭, 강제봉합, 커버업)으로 **확정** | `REQ-05`: 공식 `crisisPressure -30` / 비밀 `0` |
| `Standing Directives` / 분기 이벤트 | `Standing Directives`: **제외 유지** / 분기 이벤트: **Phase 2 5개 윈도우 글로벌 이벤트 활성화** | `PHASE2_GLOBAL_EVENT_SPEC.md` 참조 (`<= Day 315`, `W5 <= 4국`) |
| 승패 `Gate & Grade` | **생존 Gate**: `365일 도달` & `GlobalStability >= 55` (패배 조건 미발동)<br>**성과 Grade**: `GlobalDominance` + `Exposure` 기반 등급(`S/A/B/C`) | `REQ-06` 확정 (`PROTOTYPE_ACCEPTANCE_CRITERIA` T-08 정합 반영 완료) |

---

## 10. 통합 밸런스 검증 계획 (10대 시나리오 & 관찰 매트릭스)

Phase 1 엔진 구현 직후 아래 **10개 통합 시나리오**를 고정 시드(`seed = 20261201` 외 2개 복수 시드)로 실행하고, **`Day 1 / 30 / 35 / 60 / 65 / 90 / 180 / 270 / 360 / 365`** 시점에서 전 지표를 기록·검증합니다.

| # | 검증 시나리오 명칭 | 핵심 검증 목적 (§7.3 Failure Mode 점검) |
| --- | --- | --- |
| 1 | **균형 잡힌 세계 운영** | 공식+비밀 결합 시나리오의 Gate 통과 및 Grade, 자원 순환 확인 |
| 2 | **공식 위기 대응 중심 운영** | 공식만으로 모든 위기 해결 가능 여부(지연/슬롯 한계, `Dominance` 정체) 확인 |
| 3 | **비밀 작전 중심 운영** | 비밀 반복이 최적 전략이 되지 않고 `Exposure` 폭로/수입 삭감으로 제어되는지 확인 |
| 4 | **위기 대응 방치** | 무개입 시 자동 안정화 없이 `MENA_LEVANT`/`EEU_BALKAN`/`SAS_UNION` 붕괴 여부 확인 |
| 5 | **Black Funds 고갈** | Day 1~15 내 `Black Funds` `0~5` 소진 후 기본 수입(`+6/주`)으로 회복 가능한지 확인 |
| 6 | **거점 확장 중심 운영** | `hiddenControl >= 50` 다수 확보 시 자금 무한 폭주 vs 거점 유지비·노출 견제 확인 |
| 7 | **Global Exposure 급증** | Tier 2(`60+`)/Tier 3(`85+`) 도달 후 회복 가능 여부(영구 불능 여부) 확인 |
| 8 | **정보 부족 상태 위기 대응** | `intel < 35` 상태에서 오판 위험과 정보망 투자(`15 BF`)의 실질 가치 검증 |
| 9 | **특정 지역 연쇄 위기** | `MENA_LEVANT → MENA_GULF (0.75/0.80) → EAS_CORE/WEU_CORE/SAS_UNION` 도미노 강도 및 `Daily Contagion Cap` 검증 |
| 10 | **세계 안정성 임계치 도달** | `GS <= 25` 14일 카운터 작동 및 `GS > 25` 회복 시 리셋·생존 가능성 검증 |

---

## 11. 사용자 승인 기록 (`REQ-01 ~ REQ-06` — `APPROVED`)

2026-12-02 사용자 최종 승인으로 아래 **6개 항목이 모두 `APPROVED`로 확정**되었습니다.

| 승인 ID | 항목 | 최종 확정 규칙 (`APPROVED`) | 기각/폐기된 대안 | 비고 |
| --- | --- | --- | --- | --- |
| **`REQ-01`** | **Black Funds 경제 모델** | `Model BF-1`: 초기 `40`, 주간 `+6`, 거점 수입 `+3`/유지비 `-1`(순 `+2`, Tier 2 시 순 `+0.5`), `Stage 2+` 비밀해결 `+10`, 발각실패 몰수, **예산 전용 `DEPRECATED`** | `BF-2` (`REJECTED`), 예산 전용(`DEPRECATED`) | 순수 `BF` 순환 확정 |
| **`REQ-02`** | **`intelCoverage >= 35` 표시 정밀도** | 3단계(`0~34`: `±10~18`, `35~69`: `±4~8`+경보, `70+`: `±0`+원인/예상일), UI DTO에서 `actualValue` 완전 제거 + Tier 고정 편향/히스테리시스(시간 교차 역산 방지) | 2단계 단순 모델 (`REJECTED`) | DTO 경계 강제 |
| **`REQ-03`** | **문서 충돌 일괄 정합** (`C-04, C-05, C-06`) | ① 최약 지표 임계치 `35`<br>② Blowback `35/60/85/100` (`Tier 3` vs `100` 조직 해체 분리) + 무작전 주간 `-1.2` 감쇄<br>③ 패배 `GS<=25(14d) / <=15` | 구버전(`30`, `50/75/90`, `20·7d/10`) (`DEPRECATED`) | 기준 문서 정합 완료 |
| **`REQ-04`** | **월간 감사 & `localSuspicion` 발각 수치** | 월간 감사 `round((GS-58)/8)` (스캔들·노출 통합 상한 `-3` 캡), `localSuspicion >= 60` 시 스캔들(`GE +10`, `Off -15`, `Hid -12`, `30` 리셋, 반복 발각 가중, 동시 발각 보너스 `+5`, 일일 `+30` 상한) | 고정표/임계 `75` (`REJECTED`) | 중복 페널티 차단 |
| **`REQ-05`** | **공식 vs 비밀 위기압력 감소 구분** | 공식 개입 완료 시 `crisisPressure -30`, 비밀 개입은 `crisisPressure` 직접 감소 `0` (지표 개선을 통한 간접 진정만 허용) | `-28 / -35` 후보 (`DEPRECATED`) | 역할 분화 확정 |
| **`REQ-06`** | **1차 범위 & 생존 Gate 임계치** | 최신 14개국/4기둥/5층링크/4위기 범위 확정, **생존 Gate `GlobalStability >= 55`** (`Grade`는 통과자 대상 `Dominance`+`Exposure` 평가) | 구 5지표/4액션 및 Gate `>= 65` (`DEPRECATED`) | 1차 프로토타입 범위 확정 |

---

## 12. 최종 구현 착수 판정

- **판정**: **`APPROVED — Phase 1 구현 착수 (2026-12-02)`**
- **근거**: `REQ-01 ~ REQ-06` 전 항목이 사용자 최종 승인을 획득하여 `APPROVED`로 승격되었고, 충돌 문서 정합성 반영과 함께 `src/sim/` 순수 TypeScript 엔진 및 자동 검증 테스트 구현에 착수합니다.

---

## 13. 변경 이력

| 버전 | 일자 | 작성 단계 | 주요 내용 |
| --- | --- | --- | --- |
| `v0.1` | 2026-12-01 | Phase 0.5 (Addendum 01) | Phase 0 감사 후속 설계 해소안 초안 작성 (`REQ-01~06` 승인 대기) |
| `v0.2` | 2026-12-01 | Phase 0.5 (Addendum 02) | `BF-1` 실제 잔액(5/10/20회·실패율·Tier 2 `순수익 +0.5/주`·거점 상실) 검증, `intelCoverage` 시간 교차 역산 방지 히스테리시스 추가, `Tier 3` vs `100` 조직 해체 분리, `localSuspicion` 6대 규칙 및 중복 페널티 차단, `64.07 → >=55` Gate vs Grade 검증 추가 (`PROPOSED` 유지) |
| `v1.0` | 2026-12-02 | Phase 1 착수 (최종 승인) | 사용자 최종 승인(`REQ-01~06`) 반영: 전 항목 `APPROVED` 승격, `BF-2` `REJECTED`, 예산 전용 및 구버전 충돌 규칙 `DEPRECATED` 확정, Phase 1 착수 판정 전환 |
| `v2.0` | 2026-12-02 | Phase 2 정합 반영 | `OP_ELITE_COOPT 35→26 BF`, `NATURAL_RECOVERY_PILLAR_CAP = 75` (`cap75`), 5개 윈도우 글로벌 이벤트 레이어(`Step 4.5`), `BA-03` 2종 실패 시나리오(`T-08A`/`T-08B`) 공식 등록 및 `SavePayload v2` 반영 (`PHASE2_CHANGE_SPECIFICATION.md` 연계) |
