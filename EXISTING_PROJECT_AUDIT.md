# EXISTING_PROJECT_AUDIT.md

## 1. 감사 개요 및 중요 확인 사항

### 1.1 작업 공간 실태 확인 결과
현재 작업 공간(`/app/applet`)의 전체 파일 트리와 실제 소스코드를 전수 조사한 결과, **기존 `SHIFT TRIAL` 프로토타입의 게임 코드 및 데이터 파일은 현재 작업 공간에 포함되어 있지 않습니다.**

현재 작업 공간에는 아래와 같이 초기 Vite + React + TypeScript 스타터 템플릿만 존재하며, Git 저장소 이력이나 `/workspace` 하위 파일도 비어 있는 상태입니다.

#### 실제 확인된 파일 목록 (`/app/applet`)
| 경로 | 실제 상태 및 역할 | 비고 |
| --- | --- | --- |
| `/package.json` | React 19.0.1, Vite 8.3.0, Tailwind CSS 4.3.3, Express 4.21.2, `@google/genai` 2.4.0, `lucide-react` 0.546.0, `motion` 12.23.24, TypeScript 7.0.2 정의 | 초기 템플릿 상태 |
| `/index.html` | 기본 HTML 엔트리 (`<title>My Google AI Studio App</title>`) | 플레이스홀더 |
| `/metadata.json` | `name`, `description` 공백, `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` 포함 | 플레이스홀더 |
| `/src/App.tsx` | `export default function App() { return <div></div>; }` | 빈 컴포넌트 |
| `/src/main.tsx` | `createRoot(...).render(<App />)` | 기본 마운트 |
| `/src/index.css` | `@import "tailwindcss";` | 기본 Tailwind v4 엔트리 |
| `/tsconfig.json` | ES2022, `bundler` moduleResolution, `@/*` path alias 설정 | 표준 설정 |
| `/vite.config.ts` | React, Tailwind CSS 플러그인 및 `src/assets` 복사 훅 설정 (`DISABLE_HMR` 지원) | 표준 설정 |
| `/.env.example` | `GEMINI_API_KEY`, `APP_URL` 예시 변수 정의 | 환경 변수 템플릿 |
| `/workspace/` | 빈 디렉터리 (`Empty directory`) | 파일 없음 |

> **감사 원칙 준수 선언**: 본 문서는 실제 확인된 파일만을 근거로 작성하며, 작업 공간에 존재하지 않는 `SHIFT TRIAL`의 가상 파일명·함수·데이터 구조를 추측하여 기술하지 않습니다. 아래 각 항목에서는 **(A) 현재 작업 공간의 실제 코드 상태**와 **(B) 외부/기존 `SHIFT TRIAL` 프로토타입에 대한 감사 기준 및 판정 프레임워크**를 명확히 구분하여 기록합니다.

---

## 2. 항목별 현황 분석 및 판정 (재사용 / 수정 / 폐기)

### 2.1 현재 프로젝트 아키텍처
- **현재 작업 공간 상태**:
  - Vite 8 기반의 클라이언트 SPA 템플릿 구조(`index.html` → `src/main.tsx` → `src/App.tsx`).
  - 백엔드 실행용 `express`, `tsx`, `dotenv`가 의존성에 설치되어 있으나 `server.ts`나 API 라우트는 존재하지 않음.
  - 게임 로직, 상태 관리, 데이터 계층은 전혀 구현되어 있지 않음.
- **기존 `SHIFT TRIAL` 상태**: `[미확인 — 현재 작업 공간에 레거시 코드 부재]`
- **판정**:
  - **재사용**: Vite + React 19 + TypeScript + Tailwind CSS v4 빌드 파이프라인 및 `tsconfig.json`, `vite.config.ts` 기본 구성.
  - **수정**: `index.html`, `metadata.json`, `package.json`(필요 시 테스트 스크립트 추가 등)의 앱 식별 정보.
  - **폐기(또는 동결 보존)**: 기존 `SHIFT TRIAL`이 단일 파일 결합형 프로토타입 아키텍처(UI와 게임 상태 강결합 구조)를 취하고 있다면 `ICTA Next`에는 이식하지 않고 원본 저장소에만 동결 보존.

### 2.2 기존 게임 루프와 시간 시스템
- **현재 작업 공간 상태**: 시간 루프, 틱(Tick) 스케줄러, `requestAnimationFrame` 또는 `setInterval` 기반 진행 로직이 존재하지 않음.
- **기존 `SHIFT TRIAL` 상태**: `[미확인 — 현재 작업 공간에 레거시 코드 부재]`
- **판정**:
  - **신규 구축(폐기 대체)**: `ICTA Next`는 **365일 단위 거시 시뮬레이션**을 실제 플레이 시간(20~35분)에 맞게 압축하고, 일시정지·배속(1x/2x/4x)·위기 시 자동 정지를 지원해야 하므로 기존 프로토타입의 교대 근무/단기 트라이얼형 시간 루프가 있다면 재사용하지 않고 순수 결정론적 일일 틱(`stepDay`) 엔진으로 새로 설계.

### 2.3 국가 및 세계 데이터 구조
- **현재 작업 공간 상태**: 국가, 지역, 세계 지표, 외교/경제 관계망을 정의하는 타입이나 JSON/TS 데이터 파일이 없음.
- **기존 `SHIFT TRIAL` 상태**: `[미확인 — 현재 작업 공간에 레거시 코드 부재]`
- **판정**:
  - **신규 구축**: `Country` 엔티티의 다차원 속성(`stability`, `economy`, `politics`, `unrest`, `officialPresence`, `hiddenNetwork`, `intelVisibility`) 및 국가 간 전염/영향 그래프(`edges`)는 `ICTA Next`의 핵심 정체성에 맞춰 신규 정의.

### 2.4 사건과 경보 시스템
- **현재 작업 공간 상태**: 이벤트 큐, 위기 생성기, 경보 알림, 뉴스 피드 관련 코드 없음.
- **기존 `SHIFT TRIAL` 상태**: `[미확인 — 현재 작업 공간에 레거시 코드 부재]`
- **판정**:
  - **신규 구축**: `ICTA Next`의 사건과 경보는 단순 랜덤 팝업이나 독립 미니게임 트리거가 아니라, 국가 내부 취약성·인접국 파급·플레이어의 비밀 개입 반작용(`Exposure`)에서 인과적으로 발생하고 해소가 지배력 변화로 이어지는 구조로 신규 설계.

### 2.5 자원과 조직 관리 시스템
- **현재 작업 공간 상태**: 자원, 예산, 인력, 권한 계층 관련 코드 없음.
- **기존 `SHIFT TRIAL` 상태**: `[미확인 — 현재 작업 공간에 레거시 코드 부재]`
- **판정**:
  - **신규 구축**: 대외적 목표(`Stability`)를 수행하는 **공식 조직 자원(예산, 외교력, 정당성)**과 실질적 권력(`Hidden`)을 행사하는 **비공개 네트워크 자원(비밀 자금, 공작력, 은밀도/노출 리스크)**의 이중 구조는 신규 정체성의 핵심이므로 전면 신규 설계.

### 2.6 UI 및 지도 구현
- **현재 작업 공간 상태**: `src/App.tsx`가 빈 `<div>` 상태. 단, 아이콘 라이브러리(`lucide-react`), 애니메이션 라이브러리(`motion`), 유틸리티 스타일(`@tailwindcss/vite`)이 설치되어 있음. 지도 SVG, GeoJSON, 캔버스 렌더러는 없음.
- **기존 `SHIFT TRIAL` 상태**: `[미확인 — 현재 작업 공간에 레거시 코드 부재]`
- **판정**:
  - **재사용**: `lucide-react`, `motion`, Tailwind CSS v4 스타일링 환경. (단, 기존 `SHIFT TRIAL`에 범용 SVG 세계 지도 좌표 데이터나 독립적인 지도 투영 유틸리티가 별도 파일로 존재한다면 해당 정적 지오메트리 데이터에 한해 선별 재사용 가능)
  - **신규 구축**: 안정성/영향력/정보 레이어 전환이 가능한 인터랙티브 세계 지도, 국가 인스펙터, 공식/비밀 개입 커맨드 UI, 뉴스·브리핑 타임라인.

### 2.7 데이터 저장 및 불러오기
- **현재 작업 공간 상태**: `localStorage`, IndexedDB, 파일 Export/Import, 백엔드 DB 연동 코드 전혀 없음.
- **기존 `SHIFT TRIAL` 상태**: `[미확인 — 현재 작업 공간에 레거시 코드 부재]`
- **판정**:
  - **신규 구축**: 시뮬레이션 스냅샷 전체(`CampaignState`)를 버전 번호(`schemaVersion`)와 함께 직렬화하는 순수 JSON 기반 세이브/로드 계층 신규 구현 (`localStorage` 기본 지원 + JSON 내보내기/불러오기 확장 용이 구조).

### 2.8 재사용 가능한 기술과 컴포넌트
현재 작업 공간 기준으로 검증된 재사용 가능 요소는 다음과 같다.
1. **프론트엔드 코어 스택 (재사용)**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4.
2. **UI 보조 패키지 (재사용)**: `lucide-react`(상황실 아이콘/HUD 심볼), `motion`(지도 파급 효과, 패널 전환, 경보 트랜지션).
3. **테스트 실행기 (재사용)**: `tsx`가 devDependencies에 이미 포함되어 있어, `node:test` + `npx tsx --test` 조합으로 시뮬레이션 코어의 고속 단위 테스트 가능.
4. **HMR 비활성 환경 대응 빌드 설정 (재사용)**: `vite.config.ts`의 `copy-unbundled-src-assets` 및 환경 설정.
5. **보류/미사용 패키지**: `@google/genai`, `express`, `dotenv`는 현재 설치되어 있으나, 첫 번째 프로토타입 및 핵심 시뮬레이션 단계에서는 외부 API·서버 의존성 없는 결정론적 클라이언트 엔진이 우선이므로 핵심 루프에서 배제.

### 2.9 신규 설계에 적합하지 않은 기존 구조
1. **현재 템플릿의 플레이스홀더 구성 (수정 대상)**:
   - `index.html`의 기본 타이틀/메타 설명 및 `metadata.json`의 빈 이름/설명은 `ICTA Next` 정체성에 맞게 교체 필요.
   - `metadata.json`의 `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`는 AI 기능 미사용 시 불필요한 권한 선언이므로 향후 정리 검토.
2. **기존 `SHIFT TRIAL` 계열 구조 (기존 저장소 보존 / 신규 설계 폐기 대상)**:
   - 기존 `SHIFT TRIAL`이 내포한 **임무 단위 시험(Trial) / 개별 교대 루프 / 독립 미니게임형 위기 처리 / UI 중심 상태 관리** 구조는 `ICTA Next`의 **365일 거시 세계 안정성 관리 및 은밀한 권력 확대 시뮬레이션**과 근본적으로 충돌한다.
   - 따라서 기존 코드 위에 조건문이나 패치를 덧붙이는 리팩터링은 수행하지 않으며, 기존 프로토타입은 현 상태 그대로 보존하고 `ICTA Next`는 완전히 분리된 신규 아키텍처로 구축한다.

---

## 3. 종합 판정 요약표

| 감사 영역 | 현재 워크스페이스 실체 | 판정 | 후속 행동 |
| --- | --- | --- | --- |
| 런타임/빌드 기반 (`Vite/React/TS/Tailwind`) | 정상 구성됨 | **재사용** | 그대로 유지 |
| UI 패키지 (`lucide-react`, `motion`) | 설치됨 | **재사용** | 지도/HUD 구현에 활용 |
| 테스트 도구 (`tsx`, `node:test`) | `tsx` 설치됨 | **재사용** | 시뮬레이션 코어 검증에 활용 |
| 메타데이터/HTML 엔트리 | 플레이스홀더 | **수정** | 향후 구현 단계에서 `ICTA Next` 정보 반영 |
| 서버/LLM 패키지 (`express`, `@google/genai`) | 설치만 됨(미사용) | **보류** | 프로토타입 핵심 루프에서 제외 |
| 게임 루프/데이터/지도/저장/이벤트 | 미구현 (레거시 코드 부재) | **신규 설계** | `ICTA_NEXT_ARCHITECTURE.md` 기준 신규 개발 |
| 외부 `SHIFT TRIAL` 레거시 코드 | 현재 워크스페이스에 없음 | **보존(비수정)** | 기존 위치에 동결 보존, 필요 시 정적 자산만 선별 이관 |

> **참고**: 만약 별도 로컬 디렉터리나 다른 Git 브랜치에 있는 `SHIFT TRIAL` 코드의 구체적 파일별(`*.ts`, `*.tsx`) 감사 결과가 추가로 필요하다면, 해당 소스 트리를 현재 작업 공간에 읽기 전용 참조로 가져온 뒤 본 문서의 2.1~2.9 항목에 파일 경로별 판정을 보강하면 됩니다.
