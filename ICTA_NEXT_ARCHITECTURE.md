# ICTA_NEXT_ARCHITECTURE.md

## 1. 아키텍처 개요 및 핵심 설계 원칙

### 1.1 핵심 원칙
1. **시뮬레이션 코어와 UI의 완전 분리 (Decoupled Pure Engine)**  
   모든 세계 상태 계산, 365일 일일 틱, 전염/연쇄 파급, 개입 처리는 DOM·React에 의존하지 않는 순수 TypeScript 모듈(`src/sim/`)로 구현한다. 이를 통해 빠른 단위 테스트(`node:test`), 결정론적 재현(Seeded PRNG), 프레임 드랍 없는 고속 배속(4x)이 가능하다.
2. **단일 진실 원천 (Single Source of Truth)**  
   `CampaignState` 객체 하나가 365일 캠페인의 모든 공식/비공개 상태, 국가 상태, 진행 중인 위기, 뉴스/브리핑 기록을 보유한다.
3. **인과적 연쇄 구조 (Causal Chain over Randomness)**  
   위기나 뉴스는 무작위로 흩뿌리지 않는다. 국가 내부 지표(경제 하락, 불안정 누적)와 인접국 파급, 플레이어의 개입 흔적에서 인과적으로 생성된다.
4. **독립 실행성 (Standalone Execution)**  
   외부 백엔드나 유료 API 없이 브라우저 내에서 즉시 독립 실행되며, 향후 서버 저장이나 AI 브리핑 확장이 필요할 경우 어댑터 인터페이스로만 연결한다.

### 1.2 전체 데이터 흐름
```text
[Player Action (Official / Hidden / Intel / Time Speed)]
                        │
                        ▼
           [Command Dispatcher & Validator]
                        │
                        ▼
        [World Simulation Engine (stepDay)]
          ├─ 1. Official & Hidden Action Resolution
          ├─ 2. Political & Economic Drift
          ├─ 3. Cross-Border Cascade (Neighbors/Blocs)
          ├─ 4. Intelligence & Fog-of-Intel Update
          ├─ 5. Crisis & Event Trigger / Escalation
          ├─ 6. Global Stability & Exposure Calculation
          └─ 7. Briefing & News Delta Generation
                        │
                        ▼
         [Immutable CampaignState Snapshot]
            ├──► [World Map & HUD Renderer]
            ├──► [News / Secret Briefing Feed]
            └──► [Save/Load Serializer (JSON)]
```

---

## 2. 12개 핵심 시스템 상세 설계

### 2.1 World Simulation (세계 시뮬레이션 총괄)
- **책임**: 캠페인 상태 전체를 관리하고, 하루(1 Day) 단위의 결정론적 상태 전이(`stepDay(state, commands)`)를 오케스트레이션한다.
- **주요 데이터**: `day (1..365)`, `seed`, `rngState`, `countries`, `links`, `activeCrises`, `organization`, `feed`, `status ('running' | 'paused' | 'victory' | 'defeat')`.
- **상호작용**: 하위 9개 도메인 모듈을 정해진 순서로 호출하여 하루의 변동분(`DayDelta`)을 산출하고 UI에 전달.

### 2.2 Country Model (국가 모델)
- **책임**: 개별 국가(또는 전략 권역)의 내치·경제·ICTA 침투 상태를 표현하는 최소 단위 모델.
- **핵심 필드**:
  - 식별/지형: `id`, `name`, `region`, `populationWeight` (세계 안정성 가중치), `mapCoords`, `neighborIds`, `tradePartnerIds`
  - 공개 지표 (0~100): `stability`, `economy`, `politicalTrust`, `unrest`
  - ICTA 관계 지표 (0~100):
    - `officialStanding` (공식 협력도/신뢰)
    - `hiddenControl` (비밀 네트워크 장악력)
    - `intelCoverage` (정보 파악률 — 낮으면 실제 `unrest`나 잠재 위기가 안개에 가려짐)
  - 상태 플래그: `regimeType` (`democratic` | `authoritarian` | `fragile`), `activeModifiers[]`
- **상호작용**: `Political & Economic Simulation`에 의해 매일 변동하며, `Crisis System`의 발생 조건 및 `World Map`의 시각 렌더링 입력이 된다.

### 2.3 Global Stability (세계 안정성 시스템)
- **책임**: 개별 국가의 안정성을 종합해 세계 전체의 질서 지수(`globalStability`, 0~100)와 붕괴 위험도를 산출한다.
- **산출 방식**:
  - 국가별 `stability × populationWeight`의 가중 평균에서, 현재 동시다발적으로 진행 중인 고위험 위기(`activeCrises`)의 **체제 연쇄 페널티(Systemic Contagion Penalty)**를 차감.
- **상호작용**:
  - 임계치(`globalStability <= 25` 상태가 `14일` 연속 지속 또는 즉각 붕괴 임계치 `<= 15`) 도달 시 캠페인 패배 판정. *(REQ-03 확정)*
  - 일정 수준 이상 유지 시 ICTA 공식 이사회 예산 배정량 증가.

### 2.4 Political and Economic Simulation (정치·경제 시뮬레이션)
- **책임**: 국가 내부의 구조적 동학과 국가 간 파급(Cascade)을 계산한다.
- **내부 동학 규칙**:
  - `economy` 하락 → 일정 지연 후 `unrest` 상승 → `politicalTrust` 잠식 → `stability` 감소.
  - `unrest`가 높고 `politicalTrust`가 낮으면 자연 회복력이 정지하고 하락 가속(피드백 루프).
- **국가 간 파급 (Cascade)**:
  - 인접국(`neighborIds`) 중 하나가 불안정(`stability < 35`)하면 국경 난민·안보 불안으로 인접국의 `unrest`가 매일 증가.
  - 핵심 교역국(`tradePartnerIds`)의 `economy` 침체는 교역 의존 국가의 `economy`를 동반 하락시킴.
- **상호작용**: 플레이어의 개입이 단일 국가의 수치만 바꾸고 끝나는 것이 아니라, 인접 권역 전체를 안정시키거나 도미노 붕괴를 막는 체감 효과를 만든다.

### 2.5 Influence System (영향력 및 실질 지배력 시스템)
- **책임**: ICTA의 대외적 협력(`officialStanding`)과 이면의 실질 지배력(`hiddenControl`)을 구분하고, 세계 전체 지배력 지수(`globalDominance`)를 계산한다.
- **설계 핵심**:
  - `officialStanding`은 높은 정당성을 제공하지만 정권 교체나 위기 시 약화될 수 있다.
  - `hiddenControl`은 국가의 핵심 관료·언론·금융·치안망에 박힌 비공식 레버리지로, 일정 수준(예: 60+)에 도달하면 해당 국가가 위기 시에도 ICTA에 유리한 결정을 내리고 비밀 작전 비용을 낮춘다.
  - 단, `hiddenControl` 확대 과정은 항상 `exposure`(노출도) 축적 위험을 동반한다.

### 2.6 Official Organization System (공식 조직 시스템)
- **책임**: 대외적으로 드러난 ICTA 기구의 예산, 외교적 정당성, 공개 승인 절차를 관리한다.
- **핵심 자원**:
  - `officialBudget`: 매주/매월 세계 안정성과 이사회 신뢰(`legitimacy`)에 비례해 지급.
  - `legitimacy` (0~100): 국제 사회의 신뢰. 낮아지면 공식 개입 비용이 상승하고 회원국 지원금이 감소하며, `0`이 되면 ICTA 해체.
  - `diplomaticActionsRemaining`: 동시 진행 가능한 공식 작전 슬롯.
- **대표 공식 개입**:
  - 긴급 경제 차관(Economy ↑, Official Standing ↑, 예산 소모 큼)
  - 평화유지 중재 및 치안 지원(Unrest ↓, Stability ↑, Legitimacy 소폭 ↑)
  - 다자간 지역 안정 협정(특정 국가와 인접국 간 파급 차단)

### 2.7 Hidden Power System (비밀 권력 시스템)
- **책임**: 비공개 네트워크, 비밀 예산, 막후 공작 및 그에 따른 노출 리스크(`globalExposure`)를 관리한다.
- **핵심 자원**:
  - `blackFunds`: 공식 회계에 잡히지 않는 비밀 자금 (`Model BF-1`: 초기 `40`, 주간 기본 `+6`, 거점 순수익 `+2/주`(Tier 2 `+0.5/주`), `Stage 2+` 비밀 해결 보상 `+10`. *※ 기존 공식 예산 전용은 `DEPRECATED`*).
  - `covertCapacity`: 가용 비밀 공작 슬롯/작전력.
  - `globalExposure` (0~100): 국제 언론과 각국 정보기관이 ICTA의 이면을 의심하는 정도.
- **대표 비밀 개입**:
  - 비공개 정보·언론 여론 조작(즉각 `socialStability` 억제 + `hiddenControl` ↑, `exposure` ↑)
  - 권력층 매수/엘리트 포섭(`hiddenControl` 대폭 ↑, 향후 해당국 위기 통제력 강화, 실패/과용 시 `exposure` 급증)
  - 표적 무력화/은밀한 강제 봉합(위기 강제 종료, 단 `economicHealth -6` 부작용 및 `exposure` ↑)
- **노출 역풍 (Blowback)**: `globalExposure`가 임계 구간(`35 / 60 / 85 / 100`)을 넘을 때마다 단계별 페널티(비용 인상, 예산/거점수입 삭감, 거점 이탈, `100` 도달 시 조직 해체)가 발동하며, Layer 1(`localSuspicion >= 60`) 스캔들과 연동된다.

### 2.8 Intelligence System (정보 수집 시스템)
- **책임**: 각 국가의 실제 상태와 잠재 위기 징후를 얼마나 정확히 파악하고 있는지(`intelCoverage`)를 제어한다.
- **핵심 원칙**: **미니게임 없음.** 정보 수집은 지도 상에서 정보 자산(감시망/현장 요원/신호 정보)을 특정 권역에 배분·집중하는 전략적 자원 배분으로 동작한다.
- **기능**:
  - `intelCoverage`가 낮은 국가(예: `< 40`)는 실제 `unrest`나 임박한 쿠데타/경제 쇼크가 지도와 인스펙터에 **"추정치 / 불명확(?)"**으로 표시된다.
  - `intelCoverage`가 높으면 위기가 터지기 5~15일 전에 **조기 경보(Early Warning)**가 발생하여, 저렴한 비용으로 사전 개입할 수 있게 된다.
  - 정보망이 촘촘한 국가는 비밀 공작 성공률이 오르고 노출 증가량이 감소한다.

### 2.9 Crisis and Event System (위기 및 사건 시스템)
- **책임**: 세계의 긴장을 만들고 플레이어의 대응을 요구하는 사건 생애주기 관리.
- **위기 생애주기**:
  1. **Latent Risk (잠복 징후)**: 국가 지표(`unrest > 60` 또는 `economy < 35`)에 따라 잠재 확률 누적 (정보망이 높으면 사전 탐지).
  2. **Outbreak (발발)**: 뉴스 속보 및 지도 펄스 경보 발생. 2~3가지 대응 선택지 또는 직접 개입 요구.
  3. **Escalation (확산)**: 방치하거나 대응이 늦으면 Stage 1 → Stage 2 → Stage 3으로 격상되며 인접국으로 파급.
  4. **Resolution (수습 / 악용)**: 공식 수단으로 명분을 쌓거나, 비밀 수단으로 조용히 덮으면서 ICTA 지배력을 심고 종료.

### 2.10 Time and Campaign System (시간 및 365일 캠페인 시스템)
- **책임**: 365일의 시간 흐름을 제어하고 플레이 시간 압축 리듬을 관리한다.
- **구조**:
  - `day: 1..365`
  - 배속 모드: `PAUSE (0x)`, `NORMAL (1x, 1일 ≈ 1.5s)`, `FAST (2x, 1일 ≈ 0.75s)`, `TURBO (4x, 1일 ≈ 0.35s)`
  - 주기적 이벤트:
    - **매일(1d)**: 상태 드리프트, 연쇄 전염, 진행 중 작전/위기 타이머 갱신
    - **매주(7d)**: 주간 자원 정산(공식/비밀 자원 유입), 정보망 보고서 갱신
    - **매월(30d)**: 이사회 정례 감사(정당성과 세계 안정성 기반 평가 및 예산 재책정)
  - **자동 일시정지 규칙**: 중대 위기(Stage 2+ 또는 최초 발발), 이사회 감사, 임계 경고 시 플레이어가 설정한 옵션에 따라 자동 `PAUSE`하여 배속 중 놓침 방지.

### 2.11 Save and Load (저장 및 불러오기)
- **책임**: 언제든 캠페인을 중단하고 정확히 동일한 상태에서 재개할 수 있는 영속성 계층.
- **구조**:
  - `SavePayload = { schemaVersion: number, savedAt: string, meta: { day, globalStability, globalDominance }, state: CampaignState }`
  - 기본 저장소: 브라우저 `localStorage` (자동 저장 슬롯 + 수동 슬롯 3개).
  - 보조 기능: JSON 문자열 내보내기/불러오기(테스트 및 디버깅 시 특정 날짜 상태 공유 가능).

### 2.12 World Map and Command Interface (세계 지도 및 지휘 인터페이스)
- **책임**: 숫자가 아닌 시각적·서사적 감각으로 세계의 상태와 플레이어 개입의 파급을 전달하는 프레젠테이션 계층.
- **핵심 구성**:
  1. **상단 전략 HUD**: 현재 일차(`Day X / 365`), 시간 배속 컨트롤, 4대 핵심 게이지(`Global Stability`, `ICTA Legitimacy`, `Hidden Dominance`, `Exposure`), 보유 자원(`Budget`, `Black Funds`).
  2. **중앙 인터랙티브 세계 지도 (메인 캔버스)**:
     - 3가지 렌즈(Layer) 전환: **안정성 뷰(Stability)** / **영향력 뷰(Official vs Hidden)** / **정보망 뷰(Intel & Threats)**.
     - 국가 간 파급 연결선(국경/교역 라인) 및 위기 확산 애니메이션.
  3. **우측 국가 인스펙터 & 개입 커맨드 패널**:
     - 선택 국가의 공개 지표 + (정보 수준에 따른) 비공개/추정 지표.
     - **공식 개입 탭** vs **비밀 개입 탭** vs **정보 자산 배치**의 명확한 대비.
     - 예상 비용, 예상 안정성 효과, 예상 지배력·노출도 변화를 실행 전 미리보기(Preview)로 표시.
  4. **하단 뉴스 티커 & 기밀 브리핑 로그**:
     - 좌측(대외 언론 뉴스) / 우측(ICTA 내부 기밀 보고)으로 이중 세계관의 대비를 실시간 시각화.

---

## 3. 시스템 상호작용 매트릭스

| 시스템 | 주요 입력 참조 | 주요 출력 영향 |
| --- | --- | --- |
| **Political & Economic** | `Country`, `Links`, `Official/Hidden Modifiers` | `Country` 일일 변동, 인접국 전염 |
| **Intelligence** | `Organization.intelAllocations`, `Country.hiddenControl` | `Country.intelCoverage`, 위기 조기 경보 |
| **Crisis & Event** | `Country` 취약도, `globalExposure`, 난수 시드 | `ActiveCrisis[]`, 뉴스/브리핑 생성 |
| **Official Organization** | `globalStability`, `legitimacy` | 공식 예산/행동, 정당성 변동 |
| **Hidden Power** | `blackFunds`, `covertCapacity` | `hiddenControl` 상승, `globalExposure` 축적 |
| **Global Stability & Influence** | 모든 `Country` + `ActiveCrisis` | 승패 판정, 엔딩 축 계산 |

---

## 4. 권장 프로젝트 디렉터리 구조

```text
/
├── index.html
├── metadata.json
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── main.tsx
    ├── index.css                     # 상황실 다크 톤 디자인 토큰 & Tailwind v4
    ├── App.tsx                       # 최상위 레이아웃 & 캠페인 수명주기 연결
    ├── sim/                          # [순수 TS 시뮬레이션 엔진 - DOM/React 무의존]
    │   ├── types.ts                  # CampaignState, Country, Crisis, Command 타입
    │   ├── rng.ts                    # 결정론적 PRNG (Mulberry32 등)
    │   ├── engine.ts                 # stepDay(), applyCommand(), 주간/월간 정산
    │   ├── politicsEconomy.ts        # 내치 동학 및 인접/교역국 연쇄 파급(Cascade)
    │   ├── influence.ts              # Official Standing / Hidden Control / Exposure 계산
    │   ├── intelligence.ts           # Fog of Intel & 조기 경보 산출
    │   ├── crisis.ts                 # 위기 발발, 단계 확산, 해결/폭로 이벤트
    │   ├── victory.ts                # 승패 조건 및 365일 결산 평가
    │   └── engine.test.ts            # node:test 기반 결정론/밸런스 단위 테스트
    ├── data/                         # 정적 월드 데이터 (초기 국가, 연결 그래프, 개입 정의, 뉴스 템플릿)
    │   ├── worldMapGeo.ts            # 프로토타입용 권역/국가 SVG 경로 및 좌표
    │   ├── countries.ts              # 초기 국가 파라미터 및 인접/교역 관계
    │   ├── actions.ts                # 공식/비밀/정보 개입 카탈로그
    │   └── briefings.ts              # 사건/개입별 공개 뉴스 & 기밀 브리핑 템플릿
    ├── state/                        # React 연동 스토어 및 저장/불러오기 어댑터
    │   ├── useCampaignStore.ts       # 게임 루프 타이머(1x/2x/4x), 커맨드 디스패치
    │   └── storage.ts                # LocalStorage 슬롯 저장/불러오기 및 JSON 직렬화
    └── components/                   # 프레젠테이션 UI
        ├── TopHud.tsx                # Day/365, 시간 배속, 4대 지표, 자원 바
        ├── WorldMap.tsx              # 인터랙티브 SVG 세계 지도 + 레이어 전환 + 파동 효과
        ├── CountryInspector.tsx      # 선택 국가 상세 지표 & 공식/비밀/정보 개입 패널
        ├── BriefingFeed.tsx          # 공개 뉴스 vs 기밀 브리핑 이중 피드
        ├── CrisisModal.tsx           # 중대 위기/이사회 감사/폭로 이벤트 결정 UI
        ├── EndCampaignScreen.tsx     # 365일 결산 / 세계 붕괴 리포트
```

---

## 5. 변경 이력 (`REVIEW_RESOLUTION.md` 정합)
- **2026-12-02 (`REQ-01 ~ REQ-06` 승인 반영)**: `globalStability` 패배 임계치를 `<=25 (14일) / <=15`로 정합, `Blowback` 경계를 `35/60/85/100`으로 통일, `Official Budget → Black Funds` 전용을 `DEPRECATED`로 명시. *(2.2절 구 4지표 표기는 `WORLD_COUNTRY_DATA.md` 4기둥+`economicStress`+`localSuspicion` 모델로 구체화됨)*
