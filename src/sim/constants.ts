import type {
  ActionType,
  CovertActionType,
  GlobalEventType,
  OfficialActionType,
  RegimeType,
} from './types';

export const SAVE_SCHEMA_VERSION = 2;
export const LEGACY_SAVE_SCHEMA_VERSION_1 = 1;
export const DEFAULT_SEED = 20261201;
export const MAX_CAMPAIGN_DAYS = 365;

// Global initial organization resources (APPROVED)
export const INITIAL_OFFICIAL_BUDGET = 120;
export const MAX_OFFICIAL_BUDGET = 350;
export const INITIAL_BLACK_FUNDS = 40; // BF-1 APPROVED
export const MAX_BLACK_FUNDS = 200;
export const INITIAL_LEGITIMACY = 75;
export const INITIAL_GLOBAL_EXPOSURE = 8;
export const BASE_DIPLOMATIC_CAPACITY = 3;
export const BASE_COVERT_CELLS = 2;

// Weekly Black Funds BF-1 (REQ-01 APPROVED)
export const BF_WEEKLY_BASE = 6;
export const BF_STRONGHOLD_THRESHOLD = 50;
export const BF_STRONGHOLD_GROSS = 3.0;
export const BF_STRONGHOLD_TIER2_GROSS = 1.5;
export const BF_STRONGHOLD_UPKEEP = 1.0;
export const BF_STAGE2_COVERT_CRISIS_REWARD = 10;

// Official Budget weekly formula
export const BUDGET_MIN_FLOOR = 25;
export const BUDGET_TIER2_PENALTY_MULT = 0.70;

// Country Stability & Weakest Link (REQ-03 APPROVED: 35)
export const WEAKEST_LINK_THRESHOLD = 35;
export const WEAKEST_LINK_PENALTY_COEFF = 0.65;
export const COLLAPSED_COUNTRY_THRESHOLD = 25;
export const COLLAPSED_PENALTY_PER_COUNTRY = 3.5;
export const COLLAPSED_PENALTY_CAP = 18;
export const CLUSTER_PENALTY_PER_CLUSTER = 4.0;
export const CLUSTER_PENALTY_CAP = 16;
export const CRISIS_NODE_STABILITY_THRESHOLD = 40;

// Regime parameters
export const REGIME_RECOVERY_THRESHOLD: Record<RegimeType, number> = {
  Democratic: 50,
  Authoritarian: 55,
  Fragile: 60,
};

export const NATURAL_RECOVERY_PILLAR_CAP = 75;

export const REGIME_RECOVERY_RATE: Record<RegimeType, number> = {
  Democratic: 0.25,
  Authoritarian: 0.15,
  Fragile: 0.08,
};

export const REGIME_EXPOSURE_MULT: Record<RegimeType, number> = {
  Democratic: 1.45,
  Authoritarian: 0.80,
  Fragile: 0.90,
};

export const REGIME_PRESSURE_MULT: Record<RegimeType, number> = {
  Democratic: 0.85,
  Authoritarian: 0.75,
  Fragile: 1.25,
};

export const OFFICIAL_CONCEALMENT_STANDING_THRESHOLD = 65;
export const OFFICIAL_CONCEALMENT_MULT = 0.60;

// Daily Contagion Caps (T-03)
export const CONTAGION_CAP_ECONOMIC = -1.5;
export const CONTAGION_CAP_SOCIAL = -1.8;
export const CONTAGION_CAP_POLITICAL = -1.2;
export const CONTAGION_CAP_GEOPOLITICAL = -1.5;
export const SECONDARY_HOP_DAMPING = 0.30;

// Crisis Parameters (CRISIS_PARAMETER_SPEC + REQ-05 APPROVED)
export const CRISIS_PRESSURE_INIT_STABLE = 0;
export const CRISIS_PRESSURE_INIT_FRAGILE = 18;
export const CRISIS_PRESSURE_GAIN_PILLAR = 0.35;
export const CRISIS_PRESSURE_GAIN_STRESS = 0.25;
export const CRISIS_PRESSURE_DECAY_SAFE = -2.5;
export const CRISIS_THRESHOLD_S0 = 40;
export const CRISIS_THRESHOLD_S1 = 100;
export const CRISIS_S1_HOLD_DAYS = 4;
export const CRISIS_ESCALATE_S1_TO_S2_DAYS = 12;
export const CRISIS_ESCALATE_S2_TO_S3_DAYS = 15;
export const CRISIS_DAILY_DAMAGE_S1 = -0.40;
export const CRISIS_DAILY_DAMAGE_S2 = -0.70;
export const CRISIS_DAILY_DAMAGE_S3 = -1.10;
export const CRISIS_RESOLVE_MIN_PILLAR = 52;
export const CRISIS_RESOLVE_HOLD_DAYS = 5;
export const CRISIS_COOLDOWN_DAYS = 21;
export const CRISIS_TIER3_PRESSURE_MULT = 1.25;
export const INTERVENTION_PRESSURE_DROP_OFFICIAL = -30; // REQ-05 APPROVED
export const INTERVENTION_PRESSURE_DROP_COVERT = 0; // REQ-05 APPROVED

// Blowback & Exposure (REQ-03 APPROVED)
export const EXPOSURE_TIER1_MIN = 35;
export const EXPOSURE_TIER2_MIN = 60;
export const EXPOSURE_TIER3_MIN = 85;
export const EXPOSURE_DISSOLUTION = 100;
export const EXPOSURE_WEEKLY_DECAY = 1.2;
export const EXPOSURE_TIER1_LEGITIMACY_DRAIN = 1.5;
export const EXPOSURE_TIER2_LEGITIMACY_DRAIN = 4.5;
export const EXPOSURE_TIER3_LEGITIMACY_DRAIN = 8.0;
export const EXPOSURE_TIER3_STRONGHOLD_DECAY = 3.0;

// Layer 1 localSuspicion (REQ-04 APPROVED)
export const LOCAL_SUSPICION_SCANDAL_THRESHOLD = 60;
export const LOCAL_SUSPICION_POST_SCANDAL_RESET = 30;
export const LOCAL_SUSPICION_SCANDAL_COOLDOWN_DAYS = 14;
export const LOCAL_SUSPICION_WEEKLY_DECAY = 2.5;
export const LOCAL_SCANDAL_SIMULTANEOUS_BONUS = 5;
export const LOCAL_SCANDAL_DAILY_EXPOSURE_CAP = 30;

// Stronghold loss thresholds (BF-1 APPROVED)
export const STRONGHOLD_COLLAPSE_HIDDEN_LOSS = 15;

// Defeat & Gate/Grade Thresholds (REQ-03 & REQ-06 APPROVED)
export const GLOBAL_COLLAPSE_ACUTE_THRESHOLD = 15;
export const GLOBAL_COLLAPSE_CHRONIC_THRESHOLD = 25;
export const GLOBAL_COLLAPSE_CHRONIC_DAYS = 14;
export const SURVIVAL_GATE_GLOBAL_STABILITY = 55;

export const OFFICIAL_ACTION_SPECS: Record<
  OfficialActionType,
  { baseCost: number; delay: number; duration: number }
> = {
  OFF_ECONOMIC_LOAN: { baseCost: 40, delay: 3, duration: 18 },
  OFF_PEACEKEEPING: { baseCost: 30, delay: 2, duration: 14 },
  OFF_TRADE_FIREWALL: { baseCost: 30, delay: 2, duration: 21 },
  OFF_SANCTIONS: { baseCost: 25, delay: 2, duration: 14 },
};

export const COVERT_ACTION_SPECS: Record<
  CovertActionType,
  {
    baseCost: number;
    delay: number;
    baseSuspicion: number;
    baseExposure: number;
    baseFailChance: number;
  }
> = {
  OP_INTEL_INFILTRATE: {
    baseCost: 15,
    delay: 1,
    baseSuspicion: 6,
    baseExposure: 2,
    baseFailChance: 0.03,
  },
  OP_COVERT_PUBLIC: {
    baseCost: 25,
    delay: 0,
    baseSuspicion: 14,
    baseExposure: 5,
    baseFailChance: 0.08,
  },
  OP_ELITE_COOPT: {
    baseCost: 26,
    delay: 1,
    baseSuspicion: 20,
    baseExposure: 7,
    baseFailChance: 0.12,
  },
  OP_BLACK_SEAL: {
    baseCost: 50,
    delay: 0,
    baseSuspicion: 28,
    baseExposure: 12,
    baseFailChance: 0.16,
  },
  OP_COVER_UP: {
    baseCost: 30, // 45 in Tier 2+ (Exposure >= 60)
    delay: 0,
    baseSuspicion: -22,
    baseExposure: -10,
    baseFailChance: 0.04,
  },
};

export function isCovertAction(actionType: ActionType): actionType is CovertActionType {
  return actionType.startsWith('OP_');
}

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

// Phase 2 Global Event Layer (PHASE2_GLOBAL_EVENT_SPEC.md)
export const GLOBAL_EVENT_TYPES: readonly GlobalEventType[] = [
  'EVT_TRADE_DISRUPTION',
  'EVT_DEBT_ENERGY_SHOCK',
  'EVT_GEOPOLITICAL_FLASHPOINT',
  'EVT_RESOURCE_MIGRATION_CRISIS',
  'EVT_FINANCIAL_CONTAGION',
];

export const GLOBAL_EVENT_WINDOWS: ReadonlyArray<{
  slotIndex: 1 | 2 | 3 | 4 | 5;
  minDay: number;
  maxDay: number;
  maxTargets: number;
}> = [
  { slotIndex: 1, minDay: 52, maxDay: 66, maxTargets: 5 },
  { slotIndex: 2, minDay: 112, maxDay: 128, maxTargets: 5 },
  { slotIndex: 3, minDay: 174, maxDay: 190, maxTargets: 5 },
  { slotIndex: 4, minDay: 236, maxDay: 252, maxTargets: 5 },
  { slotIndex: 5, minDay: 297, maxDay: 312, maxTargets: 4 },
];

export const GLOBAL_EVENT_LATE_CUTOFF_DAY = 315;
export const GLOBAL_EVENT_MIN_SPACING_DAYS = 45;
export const EVENT_FIREWALL_MITIGATION = 0.6;
export const EVENT_PEACEKEEPING_MITIGATION = 0.6;
export const EVENT_LOAN_MITIGATION = 0.7;
export const EVENT_COOLDOWN_PRESSURE_MULT = 0.5;
