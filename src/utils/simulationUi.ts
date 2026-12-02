import {
  COVERT_ACTION_SPECS,
  DEFAULT_SEED,
  OFFICIAL_ACTION_SPECS,
  OFFICIAL_CONCEALMENT_STANDING_THRESHOLD,
  buildCampaignView,
  calcCovertMultipliers,
  createInitialState,
  deserializeState,
  getActionCost,
  isCovertAction,
  registerPlayerCommands,
  serializeState,
  stepDay,
} from '../sim';
import type {
  ActionType,
  ActiveModifier,
  CampaignState,
  CampaignView,
  CommandRejection,
  Country,
  CountryId,
  CountryMetricView,
  CountryView,
  CrisisType,
  DefeatReason,
  ExposureTier,
  GlobalEventType,
  IntelTier,
  LinkType,
  PlayerCommand,
  RegimeType,
} from '../sim';

export const AUTOSAVE_STORAGE_KEY = 'icta_next_autosave_v2';

export type MapViewMode = 'stability' | 'influence';

export interface GeoCoord {
  x: number;
  y: number;
  shortLabel: string;
  labelDx?: number;
  labelDy?: number;
}

/**
 * 14 geopolitical region positions across a 1000x500 abstract world projection.
 * Spaced intentionally to prevent label or badge collisions on desktop & mobile.
 */
export const COUNTRY_COORDS: Record<CountryId, GeoCoord> = {
  NA_CORE: { x: 185, y: 165, shortLabel: '북미 연방', labelDy: -25 },
  LATAM_SOUTH: { x: 268, y: 348, shortLabel: '남미 블록', labelDy: 29 },
  WEU_CORE: { x: 432, y: 150, shortLabel: '서유럽', labelDx: -42, labelDy: -14 },
  CEU_HUB: { x: 515, y: 122, shortLabel: '중부유럽', labelDy: -24 },
  EEU_BALKAN: { x: 556, y: 182, shortLabel: '발칸·동유럽', labelDx: -50, labelDy: 14 },
  EURA_NORTH: { x: 668, y: 88, shortLabel: '북방 대륙', labelDy: -22 },
  AFR_NORTH: { x: 462, y: 256, shortLabel: '북아프리카', labelDx: -48, labelDy: 10 },
  AFR_SUB: { x: 520, y: 362, shortLabel: '사하라 이남', labelDy: 29 },
  MENA_LEVANT: { x: 584, y: 244, shortLabel: '레반트', labelDx: -32, labelDy: 22 },
  MENA_GULF: { x: 660, y: 280, shortLabel: '걸프 협의체', labelDy: 30 },
  CAS_STEPPE: { x: 704, y: 168, shortLabel: '중앙아시아', labelDx: 46, labelDy: -10 },
  SAS_UNION: { x: 768, y: 252, shortLabel: '남아시아', labelDy: 30 },
  EAS_CORE: { x: 866, y: 166, shortLabel: '동아시아', labelDy: -25 },
  SEA_MARITIME: { x: 852, y: 312, shortLabel: '동남아 해협', labelDy: 29 },
};

export interface ActionUiSpec {
  type: ActionType;
  label: string;
  shortLabel: string;
  isCovert: boolean;
  summary: string;
  effectDetails: string;
  pressureRule: string;
}

export const ACTION_UI_SPECS: Record<ActionType, ActionUiSpec> = {
  OFF_ECONOMIC_LOAN: {
    type: 'OFF_ECONOMIC_LOAN',
    label: '긴급 경제 차관',
    shortLabel: '경제 차관',
    isCovert: false,
    summary: '재정 유동성을 공급해 경제 건전성을 회복하고 부채 쇼크를 완충합니다.',
    effectDetails: '경제 건전 +14, 스트레스 -16, 공식 관계 +8, 정당성 +2 (지속 18일)',
    pressureRule: '공식 위기압력 -30 (은밀 지배 ≥ 50 시 효과 1.35배)',
  },
  OFF_PEACEKEEPING: {
    type: 'OFF_PEACEKEEPING',
    label: '다자 평화유지 파견',
    shortLabel: '평화유지',
    isCovert: false,
    summary: '국경·내정 불안 완충 병력을 배치해 사회·안보 안정을 복원합니다.',
    effectDetails: '사회 안정 +10, 지정학 안보 +12, 공식 관계 +5, 정당성 +1.5 (지속 14일)',
    pressureRule: '공식 위기압력 -30 (고주권 권위정은 관계/지배 부족 시 거부 가능)',
  },
  OFF_TRADE_FIREWALL: {
    type: 'OFF_TRADE_FIREWALL',
    label: '교역 방화벽 구축',
    shortLabel: '교역 방화벽',
    isCovert: false,
    summary: '교역·금융 연쇄 전염을 차단하고 공급망 충격을 경감합니다.',
    effectDetails: '경제 건전 +4, 공식 관계 +4, 교역 전염 차단 및 글로벌 쇼크 40% 감쇄 (21일)',
    pressureRule: '공식 위기압력 -30',
  },
  OFF_SANCTIONS: {
    type: 'OFF_SANCTIONS',
    label: '표적 외교 제재',
    shortLabel: '표적 제재',
    isCovert: false,
    summary: '대외 팽창과 국경·블록 전염을 봉쇄하지만 현지 경제와 관계는 악화됩니다.',
    effectDetails: '국경·블록 전염 차단, 정당성 +1 / 경제 -18, 안보 -6, 공식 관계 -12 (14일)',
    pressureRule: '공식 위기압력 -30',
  },
  OP_INTEL_INFILTRATE: {
    type: 'OP_INTEL_INFILTRATE',
    label: '정보망 침투',
    shortLabel: '정보 침투',
    isCovert: true,
    summary: '현지 정보 커버리지를 끌어올려 지표 추정 오차를 줄이고 조기 경보를 확보합니다.',
    effectDetails: '정보 커버리지 +35 (≥35 Stage 0 경보, ≥70 정밀 관측 및 원인/잔여일 확인)',
    pressureRule: '위기압력 직접 감소 0 (REQ-05)',
  },
  OP_COVERT_PUBLIC: {
    type: 'OP_COVERT_PUBLIC',
    label: '비선 여론·민생 조율',
    shortLabel: '비선 민생',
    isCovert: true,
    summary: '당일 즉시 사회 불안을 진정시키며 비공개 영향력을 확장합니다.',
    effectDetails: '사회 안정 +14, 은밀 지배 +14 (당일 틱 처리)',
    pressureRule: '위기압력 직접 감소 0 (REQ-05)',
  },
  OP_ELITE_COOPT: {
    type: 'OP_ELITE_COOPT',
    label: '핵심 엘리트 포섭',
    shortLabel: '엘리트 포섭',
    isCovert: true,
    summary: '권력 핵심부를 포섭해 거점 기준(은밀 지배 ≥ 50)을 조기에 확보합니다.',
    effectDetails: '은밀 지배 +20, 정치 안정 +4 (지연 1일)',
    pressureRule: '위기압력 직접 감소 0 (REQ-05)',
  },
  OP_BLACK_SEAL: {
    type: 'OP_BLACK_SEAL',
    label: '블랙 실 (강제 봉합)',
    shortLabel: '블랙 실',
    isCovert: true,
    summary: '발발한 위기를 비공개 강제 종결합니다. Stage 2 이상 봉합 시 10 BF를 회수합니다.',
    effectDetails: '활성 위기 즉시 종결(쿨다운 21일), 사회 +8 / 정치 +6 / 경제 -6 (당일)',
    pressureRule: '위기압력 초기화 (활성 위기 국가에만 집행 가능)',
  },
  OP_COVER_UP: {
    type: 'OP_COVER_UP',
    label: '역정보·흔적 소거',
    shortLabel: '커버업',
    isCovert: true,
    summary: '현지 의심도와 글로벌 노출을 동시에 낮춰 스캔들과 블로우백을 억제합니다.',
    effectDetails: '현지 의심도 -22, 글로벌 노출 -10 (Tier 2+ 시 45 BF)',
    pressureRule: '위기압력 직접 감소 0',
  },
};

export const OFFICIAL_ACTIONS: readonly ActionUiSpec[] = [
  ACTION_UI_SPECS.OFF_ECONOMIC_LOAN,
  ACTION_UI_SPECS.OFF_PEACEKEEPING,
  ACTION_UI_SPECS.OFF_TRADE_FIREWALL,
  ACTION_UI_SPECS.OFF_SANCTIONS,
];

export const COVERT_ACTIONS: readonly ActionUiSpec[] = [
  ACTION_UI_SPECS.OP_INTEL_INFILTRATE,
  ACTION_UI_SPECS.OP_COVERT_PUBLIC,
  ACTION_UI_SPECS.OP_ELITE_COOPT,
  ACTION_UI_SPECS.OP_BLACK_SEAL,
  ACTION_UI_SPECS.OP_COVER_UP,
];

export const REGIME_LABELS: Record<RegimeType, string> = {
  Democratic: '민주정',
  Authoritarian: '권위정',
  Fragile: '취약정',
};

export const CRISIS_TYPE_LABELS: Record<CrisisType, string> = {
  ECONOMIC: '경제 위기',
  POLITICAL: '정치 위기',
  SOCIAL: '사회 위기',
  GEOPOLITICAL: '안보 위기',
};

export const MODIFIER_LABELS: Record<ActiveModifier['kind'], string> = {
  ECONOMIC_LOAN: '경제 차관',
  PEACEKEEPING: '평화유지군',
  TRADE_FIREWALL: '교역 방화벽',
  SANCTIONS: '표적 제재',
};

export const LINK_TYPE_LABELS: Record<LinkType, string> = {
  trade: '교역',
  border: '국경',
  bloc: '블록',
  economic_dep: '경제의존',
  tension: '긴장',
};

export const DEFEAT_REASON_LABELS: Record<DefeatReason, { title: string; summary: string }> = {
  GLOBAL_COLLAPSE_ACUTE: {
    title: '급성 세계 질서 붕괴',
    summary: 'Global Stability가 즉시 패배 임계치(15) 미만으로 추락했습니다.',
  },
  GLOBAL_COLLAPSE_CHRONIC: {
    title: '만성 세계 체제 붕괴',
    summary: 'Global Stability가 25 미만인 상태가 연속 14일간 지속되었습니다.',
  },
  ICTA_DISSOLVED_LEGITIMACY: {
    title: 'ICTA 해체 — 정당성 상실',
    summary: '공식 정당성(Legitimacy)이 0에 도달해 이사회가 기구를 해산했습니다.',
  },
  ICTA_DISSOLVED_EXPOSURE: {
    title: 'ICTA 해체 — 기밀 전면 폭로',
    summary: 'Global Exposure가 100에 도달하며 모든 비밀 공작이 국제 사회에 폭로되었습니다.',
  },
  GATE_FAILED_STABILITY: {
    title: 'Day 365 생존 게이트 미달',
    summary: '365일 시점에서 Global Stability가 필수 게이트 기준(55)에 도달하지 못했습니다.',
  },
};

export const GLOBAL_EVENT_LABELS: Record<GlobalEventType, string> = {
  EVT_TRADE_DISRUPTION: 'W1 · 공급망·교역 경색',
  EVT_DEBT_ENERGY_SHOCK: 'W2 · 부채·에너지 쇼크',
  EVT_GEOPOLITICAL_FLASHPOINT: 'W3 · 강대국 지정학 격화',
  EVT_RESOURCE_MIGRATION_CRISIS: 'W4 · 자원·이주 연쇄 압력',
  EVT_FINANCIAL_CONTAGION: 'W5 · 금융 유동성 경색',
};

export const EXPOSURE_TIER_LABELS: Record<ExposureTier, { label: string; effect: string }> = {
  0: { label: 'Tier 0 · 은닉', effect: '정상 활동 (노출 페널티 없음)' },
  1: { label: 'Tier 1 · 의혹 제기', effect: '주간 정당성 -1.5, 공식 비용 +20%' },
  2: { label: 'Tier 2 · 외교 마찰', effect: '주간 정당성 -4.5, 예산 0.7x, 거점 수익 절반, 실패율 1.5x' },
  3: { label: 'Tier 3 · 전면 스캔들', effect: '주간 정당성 -8.0, 거점 붕괴 -3/주, 공식 비용 +50%' },
  4: { label: 'Tier 4 · 기구 해체', effect: 'Exposure 100 도달 — 즉시 패배' },
};

export const INTEL_TIER_DESC: Record<IntelTier, string> = {
  LOW: 'LOW (<35%) · 광역 추정치 (±10~18) · 조기경보 미지원',
  MEDIUM: 'MEDIUM (35~69%) · 중정밀 추정 (±4~8) · Stage 0 조기경보 활성',
  HIGH: 'HIGH (≥70%) · 정밀 관측 (±0) · 위기 원인 및 예상 발발일 식별',
};

export function metricCenter(metric: CountryMetricView): number {
  return metric.kind === 'exact' ? metric.value : (metric.min + metric.max) / 2;
}

export function formatMetricText(metric: CountryMetricView): string {
  if (metric.kind === 'exact') {
    return metric.value.toFixed(1);
  }
  return `${metric.min}–${metric.max}`;
}

export function getEstimatedDominanceGrade(dominance: number, globalStability: number): string {
  if (globalStability < 55) return 'Gate 미달';
  if (dominance >= 60) return 'S';
  if (dominance >= 45) return 'A';
  if (dominance >= 30) return 'B';
  return 'C';
}

export interface ActionPreviewInfo {
  cost: number;
  costUnit: '예산' | 'BF';
  delayDays: number;
  disabledReason: string | null;
  exposureMultText: string;
  projectedSuspicionDelta: string | null;
  projectedExposureDelta: string | null;
  spec: ActionUiSpec;
}

export function computeActionPreview(
  state: CampaignState,
  countryView: CountryView,
  actionType: ActionType,
): ActionPreviewInfo {
  const rawCountry = state.countries.find((c) => c.id === countryView.id);
  const spec = ACTION_UI_SPECS[actionType];
  const covert = isCovertAction(actionType);

  if (!rawCountry) {
    return {
      cost: 0,
      costUnit: covert ? 'BF' : '예산',
      delayDays: 0,
      disabledReason: '대상 국가를 찾을 수 없습니다.',
      exposureMultText: '-',
      projectedSuspicionDelta: null,
      projectedExposureDelta: null,
      spec,
    };
  }

  const cost = getActionCost(actionType, rawCountry, state.organization.globalExposure);
  const delayDays = covert
    ? COVERT_ACTION_SPECS[actionType].delay
    : OFFICIAL_ACTION_SPECS[actionType].delay;

  let disabledReason: string | null = null;
  if (state.status !== 'running') {
    disabledReason = '캠페인이 종료되었습니다.';
  } else if (covert) {
    const usedCovert = state.pendingActions.filter((a) => a.isCovert).length;
    if (usedCovert >= state.organization.covertCells) {
      disabledReason = `비밀 세포 부족 (${usedCovert}/${state.organization.covertCells})`;
    } else if (state.organization.blackFunds < cost) {
      disabledReason = `Black Funds 부족 (${cost} BF 필요)`;
    } else if (actionType === 'OP_BLACK_SEAL' && countryView.activeCrises.length === 0) {
      disabledReason = '활성 위기(Stage 1+) 발생 국가에만 사용 가능';
    }
  } else {
    const usedDiplomatic = state.pendingActions.filter((a) => !a.isCovert).length;
    if (usedDiplomatic >= state.organization.diplomaticCapacity) {
      disabledReason = `외교 슬롯 부족 (${usedDiplomatic}/${state.organization.diplomaticCapacity})`;
    } else if (state.organization.officialBudget < cost) {
      disabledReason = `공식 예산 부족 (${cost} 필요)`;
    } else if (
      actionType === 'OFF_PEACEKEEPING' &&
      rawCountry.regimeType === 'Authoritarian' &&
      rawCountry.sovereigntySensitivity >= 1.3 &&
      rawCountry.hiddenControl < 30 &&
      rawCountry.officialStanding < 50
    ) {
      disabledReason = '주권 저항 거부 예상 (공식 ≥50 또는 은밀 ≥30 필요)';
    }
  }

  const { exposureMult, concealmentMult, combinedMult } = calcCovertMultipliers(rawCountry);
  const exposureMultText =
    concealmentMult < 1
      ? `체제 ${exposureMult.toFixed(2)}x × 은폐 0.60x = ${combinedMult.toFixed(2)}x (공식 ≥ ${OFFICIAL_CONCEALMENT_STANDING_THRESHOLD})`
      : `체제 ${exposureMult.toFixed(2)}x (공식 은폐 미달)`;

  let projectedSuspicionDelta: string | null = null;
  let projectedExposureDelta: string | null = null;

  if (covert) {
    const cSpec = COVERT_ACTION_SPECS[actionType];
    if (actionType === 'OP_COVER_UP') {
      projectedSuspicionDelta = `${cSpec.baseSuspicion}`;
      projectedExposureDelta = `${cSpec.baseExposure}`;
    } else {
      projectedSuspicionDelta = `+${(cSpec.baseSuspicion * combinedMult).toFixed(1)}`;
      projectedExposureDelta = `+${(cSpec.baseExposure * combinedMult).toFixed(1)}`;
    }
  }

  return {
    cost,
    costUnit: covert ? 'BF' : '예산',
    delayDays,
    disabledReason,
    exposureMultText,
    projectedSuspicionDelta,
    projectedExposureDelta,
    spec,
  };
}

/**
 * Pure wrapper ensuring `intelProjections` is populated deterministically on state transition
 * so React rendering of `CampaignView` stays completely side-effect free.
 */
export function syncCampaignSnapshot(rawState: CampaignState): {
  state: CampaignState;
  view: CampaignView;
} {
  const working: CampaignState = {
    ...rawState,
    intelProjections: { ...rawState.intelProjections },
  };
  for (const key of Object.keys(working.intelProjections)) {
    working.intelProjections[key] = { ...working.intelProjections[key] };
  }
  const view = buildCampaignView(working);
  return { state: working, view };
}

export function createInitialSnapshot(seed = DEFAULT_SEED): {
  state: CampaignState;
  view: CampaignView;
} {
  return syncCampaignSnapshot(createInitialState(seed));
}

export function dispatchCommandImmediate(
  prevState: CampaignState,
  command: PlayerCommand,
): {
  state: CampaignState;
  view: CampaignView;
  rejection: CommandRejection | null;
} {
  const cloned = structuredClone(prevState);
  const { rejected } = registerPlayerCommands(cloned, [command]);
  const synced = syncCampaignSnapshot(cloned);
  return {
    state: synced.state,
    view: synced.view,
    rejection: rejected[0] ?? null,
  };
}

export function advanceCampaignDays(
  prevState: CampaignState,
  days: number,
  autoPauseOnCrisis: boolean,
): {
  state: CampaignState;
  view: CampaignView;
  pausedForEvent: string | null;
} {
  let current = prevState;
  let pausedForEvent: string | null = null;

  for (let i = 0; i < days; i++) {
    if (current.status !== 'running') break;
    const prevCrisisCount = current.activeCrises.length;
    const prevEventCount = current.globalEventHistory.length;
    const res = stepDay(current, []);
    current = res.state;

    const crisisOutbreak = res.eventsToday.find(
      (e) => e.category === 'crisis' && e.channel === 'public',
    );
    const eventFired = current.globalEventHistory.length > prevEventCount;
    const newCrisisAdded = current.activeCrises.length > prevCrisisCount;

    if (autoPauseOnCrisis && (newCrisisAdded || crisisOutbreak || eventFired)) {
      if (eventFired) {
        const lastEvt = current.globalEventHistory[current.globalEventHistory.length - 1];
        pausedForEvent = `Day ${lastEvt.day} 글로벌 이벤트 발동: ${lastEvt.title}`;
      } else if (crisisOutbreak) {
        pausedForEvent = `Day ${crisisOutbreak.day} 위기 경보: ${crisisOutbreak.title}`;
      } else {
        pausedForEvent = `Day ${current.day - 1} 신규 위기가 발생해 자동 일시정지되었습니다.`;
      }
      break;
    }
  }

  const synced = syncCampaignSnapshot(current);
  return {
    state: synced.state,
    view: synced.view,
    pausedForEvent,
  };
}

export function saveCampaignToStorage(state: CampaignState): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(AUTOSAVE_STORAGE_KEY, serializeState(state));
    }
  } catch {
    // Ignore storage quota or restricted iframe storage gracefully
  }
}

export function loadCampaignFromStorage(): {
  state: CampaignState;
  view: CampaignView;
  restored: boolean;
} {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(AUTOSAVE_STORAGE_KEY);
      if (raw) {
        const parsed = deserializeState(raw);
        const synced = syncCampaignSnapshot(parsed);
        return { ...synced, restored: true };
      }
    }
  } catch {
    // Fall back to fresh default seed if corrupted
  }
  const initial = createInitialSnapshot(DEFAULT_SEED);
  return { ...initial, restored: false };
}

export function getCountryNodeColor(
  country: CountryView,
  mode: MapViewMode,
): { fill: string; stroke: string; badgeBg: string; badgeText: string } {
  if (mode === 'stability') {
    const score = metricCenter(country.countryStability);
    if (country.activeCrises.some((c) => c.stage >= 3)) {
      return { fill: '#FEE2E2', stroke: '#B91C1C', badgeBg: '#B91C1C', badgeText: '#FFFFFF' };
    }
    if (country.activeCrises.length > 0 || score < 38) {
      return { fill: '#FFEDD5', stroke: '#C2410C', badgeBg: '#C2410C', badgeText: '#FFFFFF' };
    }
    if (score < 54) {
      return { fill: '#FEF3C7', stroke: '#B45309', badgeBg: '#B45309', badgeText: '#FFFFFF' };
    }
    if (score >= 70) {
      return { fill: '#D1FAE5', stroke: '#047857', badgeBg: '#047857', badgeText: '#FFFFFF' };
    }
    return { fill: '#E0F2FE', stroke: '#0369A1', badgeBg: '#0369A1', badgeText: '#FFFFFF' };
  }

  // Influence / Dominance View: combines officialStanding & projected hiddenControl
  const hiddenCenter = metricCenter(country.hiddenControl);
  const strongHint = hiddenCenter >= 50 || (country.hiddenControl.kind === 'range' && country.hiddenControl.min >= 46);
  if (strongHint) {
    return { fill: '#EDE9FE', stroke: '#6D28D9', badgeBg: '#6D28D9', badgeText: '#FFFFFF' };
  }
  if (country.officialStanding >= 65) {
    return { fill: '#DBEAFE', stroke: '#1D4ED8', badgeBg: '#1D4ED8', badgeText: '#FFFFFF' };
  }
  if (country.officialStanding >= 45) {
    return { fill: '#E2E8F0', stroke: '#334155', badgeBg: '#334155', badgeText: '#FFFFFF' };
  }
  return { fill: '#F1F5F9', stroke: '#64748B', badgeBg: '#64748B', badgeText: '#FFFFFF' };
}

export function findCountryRaw(state: CampaignState, id: CountryId): Country | undefined {
  return state.countries.find((c) => c.id === id);
}
