# FIRST_PROTOTYPE_PLAN.md

> **[정합 주석 — 2026-12-02 `REQ-06` 승인]**: 본 문서 초기안(5지표/4액션/단순화 Fog)은 `REVIEW_RESOLUTION.md` §9의 **최종 승인 범위(14개국, 4대 기둥 + `economicStress`, `intelCoverage` 3단계 DTO 은닉, 5종 관계 엣지, 4대 위기, `Model BF-1`, 생존 `Gate >= 55`, `Standing Directives` 1차 제외)**로 대체·확장되었습니다.

## 1. 첫 번째 프로토타입(Vertical Slice)의 목표

> **"세계 지도에서 국가별 안정성을 확인하고, 특정 국가에 개입하며, 시간의 흐름에 따라 발생하는 연쇄적인 변화를 확인한다."**

첫 번째 프로토타입은 전체 시스템을 한꺼번에 구현하는 것이 아니라, **`ICTA Next`의 핵심 재미(관찰 → 공식/비밀 개입 → 연쇄 파급 체감)가 실제로 작동하고 재미있는지 검증하는 최소 기능 버티컬 슬라이스(Vertical Slice)**다.

---

## 2. 범위 정의 (In-Scope vs Out-of-Scope)

### 2.1 반드시 구현할 범위 (In-Scope)
1. **14개 핵심 전략 국가/권역으로 구성된 인터랙티브 세계 지도 (SVG)**
   - 북미, 남미, 서유럽, 동유럽, 북아프리카, 사하라 이남, 중동, 중앙아시아, 남아시아, 동아시아, 동남아, 오세아니아 등 지정학적 요충지 14개 노드 + 국경/교역 연결선.
   - 2개 핵심 지도 렌즈: `안정성 뷰(Stability)` 및 `영향력/지배력 뷰(ICTA Influence & Hidden Control)`.
2. **365일 시간 진행 및 배속 컨트롤**
   - `Pause / 1x / 2x / 4x` 전환 + 중대 위기 발발 시 자동 일시정지.
   - `Day X / 365` 진행 표시 및 7일 단위 주간 자원 정산.
3. **국가 모델 핵심 지표 (5종)**
   - `stability` (0~100), `economy` (0~100), `unrest` (0~100), `officialStanding` (0~100), `hiddenControl` (0~100).
   - 프로토타입에서는 `intelCoverage`를 단순화하여(기본 가시성 + 1종 정보 스캔 액션) 핵심 지도 조작과 연쇄 변화 확인이 막히지 않도록 설계.
4. **핵심 개입 액션 4종 (공식 2종 + 비밀 2종)**
   - **[공식] 긴급 경제 안정화 차관**: `Budget` 소모 → 대상국 `economy ↑`, `stability ↑`, `officialStanding ↑`, `legitimacy` 소폭 ↑. (적용 지연 3일, 완만하고 지속적인 회복)
   - **[공식] 평화유지 중재단 파견**: `Budget` 소모 → 대상국 `unrest ↓`, 인접국 전염 완화, `legitimacy ↑`.
   - **[비밀] 막후 여론·엘리트 공작**: `Black Funds` 소모 → 즉각 `unrest ↓`, `hiddenControl ↑↑`, 단 `globalExposure ↑`.
   - **[비밀] 은밀한 정권/체제 개입**: `Black Funds` 소모 → 대상국 `stability ↑↑`, `hiddenControl ↑↑↑`, 단 `economy` 소폭 피해 및 `globalExposure ↑↑`.
5. **국가 간 연쇄 파급 (Cascade Engine)**
   - 특정 국가의 `stability < 35` 상태가 지속되면 연결된 인접국/교역국의 `unrest` 상승 및 `economy` 하락이 일일 틱마다 전파됨.
   - 지도 상에서 파급 중인 연결선은 점선/붉은 펄스 애니메이션으로 시각화되어 플레이어가 "어디서 어디로 불이 번지는지" 직관적으로 파악 가능.
6. **위기 이벤트 및 이중 피드 (공개 뉴스 vs 기밀 브리핑)**
   - 불안정 누적 시 국가 위기 발발(지도 경보 펄스 + 자동 일시정지 선택지 또는 직접 개입 유도).
   - 매 개입·위기·전염마다 하단 피드에 **[공개 언론 뉴스]**와 **[ICTA 기밀 브리핑]** 쌍으로 기록 출력.
7. **승패 판정 및 기본 저장**
   - 365일 완주 결산 화면 또는 조기 붕괴 화면 + `localStorage` 자동 저장/불러오기(1슬롯 + 새 게임).

### 2.2 첫 번째 프로토타입에서 의도적으로 제외 (Out-of-Scope)
- 복잡한 다국어/AI 생성 텍스트(결정론적 고품질 템플릿 조합으로 대체하여 속도·일관성 확보).
- 요원 개별 육성, 기술/정책 연구 트리, 다중 파벌 세부 의회 투표, 사운드 이펙트.
- 백엔드 서버/데이터베이스 연동 및 멀티플레이어.
- 복잡한 다단계 Fog-of-War(1차 프로토타입에서는 지도에서 국가별 안정성과 변화를 명확히 읽고 개입의 인과를 체감하는 것이 최우선; 정교한 Fog-of-Intel은 2차 마일스톤에서 확장).

---

## 3. 구체적인 단계별 개발 순서

### Step 1. 시뮬레이션 데이터 모델 및 순수 엔진 기반 구축
- `src/sim/types.ts`: `CampaignState`, `Country`, `Link`, `ActiveCrisis`, `Command`, `BriefingEntry` 정의.
- `src/data/countries.ts`: 14개 국가의 초기 파라미터, 세계 안정성 가중치, 인접/교역 연결 그래프 정의.
- `src/sim/rng.ts`, `src/sim/engine.ts`: 결정론적 PRNG와 1일 틱(`stepDay`) 골격 작성.

### Step 2. 내치 동학, 연쇄 파급(Cascade), 개입 및 위기 로직 구현 + 단위 테스트
- `src/sim/politicsEconomy.ts`: 내치 피드백 루프와 인접국 전염 수식 구현.
- `src/sim/crisis.ts`, `src/sim/influence.ts`: 4종 개입 액션 효과, 위기 발발/해결, `Exposure` 역풍 로직 구현.
- `src/sim/engine.test.ts`: `node:test` + `npx tsx --test`로 다음 검증:
  - 방치 시 취약 권역에서 연쇄 붕괴가 실제로 발생하는지
  - 공식 개입 vs 비밀 개입이 각각 정당성/지배력/노출도에 기대대로 반영되는지
  - 365일 시뮬레이션이 NaN/범위 이탈(0~100 클램핑) 없이 완주되는지

### Step 3. 시간 압축 루프 및 저장/불러오기 스토어 구축
- `src/state/useCampaignStore.ts`: `0x / 1x / 2x / 4x` 타이머 루프, 위기 시 자동 일시정지, 커맨드 실행.
- `src/state/storage.ts`: `localStorage` 직렬화/역직렬화 및 스키마 버전 검증.

### Step 4. 상황실 UI 및 인터랙티브 세계 지도 구현
- `src/data/worldMapGeo.ts`: 14개 전략 권역/국가의 깔끔한 지정학 스타일 SVG 벡터 레이아웃 및 연결선 좌표.
- `src/components/TopHud.tsx`: `Day X / 365`, 배속 버튼, `Global Stability`, `Legitimacy`, `Hidden Dominance`, `Exposure`, 자원 표시.
- `src/components/WorldMap.tsx`: 안정성/영향력 레이어 전환, 국가 클릭 선택, 위기 펄스 및 전염 연결선 시각화.
- `src/components/CountryInspector.tsx`: 선택 국가 상태 바, 최근 변화 원인(Delta breakdown), 공식/비밀 4종 개입 버튼(예상 효과 미리보기 포함).
- `src/components/BriefingFeed.tsx`: 공개 뉴스 / 기밀 브리핑 이중 타임라인.
- `src/components/EndCampaignScreen.tsx`: 365일 결산 및 재시작 화면.

### Step 5. 플레이테스트 밸런싱 및 브라우저 검증
- 1x~4x 속도로 실제 365일 플레이스루 2~3회 수행하며 자원 수급·전염 속도·노출 페널티 밸런스 튜닝.
- 브라우저 렌더링, 콘솔 에러 0건, 레이아웃 정합성 최종 검증.

---

## 4. 프로토타입 성공 판단 기준 (Acceptance Criteria)

1. 플레이어가 별도 튜토리얼 없이도 30초 내에 **불안정 국가를 지도에서 식별하고 클릭해 개입**할 수 있는가?
2. 개입 직후 지도 색상, 국가 수치, 공개 뉴스, 기밀 브리핑이 **동시에 인과적으로 반응**하는가?
3. 불안정한 국가를 방치했을 때 **인접국으로 위기가 번지는 연쇄 효과**가 지도 연결선과 수치로 명확히 체감되는가?
4. 공식 개입만 고집하면 자원이 부족하고, 비밀 개입만 남용하면 노출 리스크가 폭발하는 **이중 권력의 긴장감**이 365일 내에 자연스럽게 형성되는가?

---

## 5. 변경 이력 (`REVIEW_RESOLUTION.md` 정합)
- **2026-12-02 (`REQ-06` 승인 반영)**: 초기 5지표/4액션/단순 Fog 초안을 `REVIEW_RESOLUTION.md` §9의 4대 기둥+`economicStress`+3단계 `intelCoverage` DTO+`BF-1`+생존 `Gate >= 55` 범위로 정합화(`Standing Directives`는 1차 제외 유지).
