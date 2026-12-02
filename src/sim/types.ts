export type CountryId =
  | 'NA_CORE'
  | 'WEU_CORE'
  | 'CEU_HUB'
  | 'EEU_BALKAN'
  | 'EURA_NORTH'
  | 'MENA_LEVANT'
  | 'MENA_GULF'
  | 'CAS_STEPPE'
  | 'SAS_UNION'
  | 'EAS_CORE'
  | 'SEA_MARITIME'
  | 'AFR_NORTH'
  | 'AFR_SUB'
  | 'LATAM_SOUTH';

export type RegimeType = 'Democratic' | 'Authoritarian' | 'Fragile';

export type EconomyProfile =
  | 'Trade/Finance Hub'
  | 'Diversified Domestic'
  | 'Resource-Dependent';

export type SpecialTag = 'Council Pillar' | 'Contagion Crossroads';

export type LinkType = 'border' | 'economic_dep' | 'trade' | 'bloc' | 'tension';

export type CrisisType = 'ECONOMIC' | 'POLITICAL' | 'SOCIAL' | 'GEOPOLITICAL';

export type CrisisStage = 1 | 2 | 3;

export type PillarKey =
  | 'politicalStability'
  | 'economicHealth'
  | 'socialStability'
  | 'geopoliticalSecurity';

export type HiddenMetricKey =
  | PillarKey
  | 'economicStress'
  | 'hiddenControl';

export type OfficialActionType =
  | 'OFF_ECONOMIC_LOAN'
  | 'OFF_PEACEKEEPING'
  | 'OFF_TRADE_FIREWALL'
  | 'OFF_SANCTIONS';

export type CovertActionType =
  | 'OP_INTEL_INFILTRATE'
  | 'OP_COVERT_PUBLIC'
  | 'OP_ELITE_COOPT'
  | 'OP_BLACK_SEAL'
  | 'OP_COVER_UP';

export type ActionType = OfficialActionType | CovertActionType;

export type ExposureTier = 0 | 1 | 2 | 3 | 4;

export type IntelTier = 'LOW' | 'MEDIUM' | 'HIGH';

export type CampaignStatus = 'running' | 'victory' | 'defeat';

export type DefeatReason =
  | 'GLOBAL_COLLAPSE_ACUTE'
  | 'GLOBAL_COLLAPSE_CHRONIC'
  | 'ICTA_DISSOLVED_LEGITIMACY'
  | 'ICTA_DISSOLVED_EXPOSURE'
  | 'GATE_FAILED_STABILITY';

export type CampaignGrade = 'S' | 'A' | 'B' | 'C';

export interface Country {
  id: CountryId;
  name: string;
  region: string;
  regimeType: RegimeType;
  economyProfile: EconomyProfile;
  economySize: number;
  specialTags: SpecialTag[];
  politicalStability: number;
  economicHealth: number;
  socialStability: number;
  geopoliticalSecurity: number;
  economicStress: number;
  officialStanding: number;
  hiddenControl: number;
  intelCoverage: number;
  localSuspicion: number;
  globalWeight: number;
  sovereigntySensitivity: number;
  crisisPressure: number;
  triggerBreachDays: number;
  crisisCooldownDays: number;
  tradeBreachDays: number;
  borderBreachDays: number;
  blocBreachDays: number;
  scandalCount: number;
  scandalCooldownDays: number;
  lastCovertDay: number;
  lastScandalDay: number;
  collapsePenaltyApplied: boolean;
  isCrisisOrigin: boolean;
}

export interface Link {
  id: string;
  from: CountryId;
  to: CountryId;
  type: LinkType;
  bidirectional: boolean;
  weight: number;
}

export interface ActiveCrisis {
  id: string;
  countryId: CountryId;
  type: CrisisType;
  stage: CrisisStage;
  causePillar: PillarKey;
  activeDays: number;
  stageDays: number;
  resolveHoldDays: number;
  originatedByContagion: boolean;
}

export interface PendingAction {
  id: string;
  actionType: ActionType;
  targetCountryId: CountryId;
  remainingDelay: number;
  submittedDay: number;
  costPaid: number;
  isCovert: boolean;
}

export interface ActiveModifier {
  id: string;
  countryId: CountryId;
  kind: 'ECONOMIC_LOAN' | 'PEACEKEEPING' | 'TRADE_FIREWALL' | 'SANCTIONS';
  remainingDays: number;
}

export interface OrganizationState {
  officialBudget: number;
  blackFunds: number;
  legitimacy: number;
  globalExposure: number;
  diplomaticCapacity: number;
  covertCells: number;
  lowStabilityStreakDays: number;
  lastCovertGlobalDay: number;
  scandalHistoryDays: number[];
  lastBurstBonusDay: number;
}

export interface MonthlyAuditRecord {
  day: number;
  globalStability: number;
  globalExposure: number;
  recentScandalCount: number;
  baseDelta: number;
  penalty: number;
  auditDelta: number;
  legitimacyAfter: number;
}

export type GlobalEventType =
  | 'EVT_TRADE_DISRUPTION'
  | 'EVT_DEBT_ENERGY_SHOCK'
  | 'EVT_GEOPOLITICAL_FLASHPOINT'
  | 'EVT_RESOURCE_MIGRATION_CRISIS'
  | 'EVT_FINANCIAL_CONTAGION';

export interface ScheduledGlobalEvent {
  id: string;
  slotIndex: 1 | 2 | 3 | 4 | 5;
  triggerDay: number;
  type: GlobalEventType;
  maxTargets: number;
  executed: boolean;
}

export interface GlobalEventRecord {
  id: string;
  day: number;
  type: GlobalEventType;
  title: string;
  affectedCountryIds: CountryId[];
}

export interface BriefingEntry {
  id: string;
  day: number;
  channel: 'public' | 'classified';
  category: 'action' | 'crisis' | 'scandal' | 'audit' | 'contagion' | 'campaign' | 'event';
  countryId?: CountryId;
  title: string;
  detail: string;
}

export interface IntelProjectionAnchor {
  tier: IntelTier;
  halfWidth: number;
  center: number;
  min: number;
  max: number;
}

export type CountryMetricView =
  | { kind: 'exact'; value: number }
  | { kind: 'range'; min: number; max: number };

export interface CountryView {
  id: CountryId;
  name: string;
  region: string;
  regimeType: RegimeType;
  economyProfile: EconomyProfile;
  economySize: number;
  specialTags: SpecialTag[];
  globalWeight: number;
  sovereigntySensitivity: number;
  officialStanding: number;
  intelCoverage: number;
  intelTier: IntelTier;
  politicalStability: CountryMetricView;
  economicHealth: CountryMetricView;
  socialStability: CountryMetricView;
  geopoliticalSecurity: CountryMetricView;
  economicStress: CountryMetricView;
  hiddenControl: CountryMetricView;
  countryStability: CountryMetricView;
  localSuspicion: number;
  earlyWarning: boolean;
  crisisCause: CrisisType | null;
  estimatedDaysToOutbreak: number | null;
  activeCrises: Array<{
    id: string;
    type: CrisisType;
    stage: CrisisStage;
    activeDays: number;
  }>;
  activeModifiers: Array<{
    kind: ActiveModifier['kind'];
    remainingDays: number;
  }>;
}

export interface CampaignView {
  day: number;
  status: CampaignStatus;
  defeatReason: DefeatReason | null;
  gatePassed: boolean | null;
  grade: CampaignGrade | null;
  globalStability: number;
  globalDominance: number;
  legitimacy: number;
  globalExposure: number;
  exposureTier: ExposureTier;
  officialBudget: number;
  blackFunds: number;
  diplomaticCapacity: number;
  diplomaticUsed: number;
  covertCells: number;
  covertUsed: number;
  countries: CountryView[];
  recentGlobalEvents: GlobalEventRecord[];
}

export interface CampaignEndReport {
  endDay: number;
  status: Exclude<CampaignStatus, 'running'>;
  defeatReason: DefeatReason | null;
  gatePassed: boolean;
  grade: CampaignGrade | null;
  finalGlobalStability: number;
  finalGlobalDominance: number;
  finalLegitimacy: number;
  finalGlobalExposure: number;
  strongholdCount: number;
}

export interface CampaignState {
  schemaVersion: number;
  day: number;
  seed: number;
  rngState: number;
  status: CampaignStatus;
  defeatReason: DefeatReason | null;
  gatePassed: boolean | null;
  grade: CampaignGrade | null;
  globalStability: number;
  globalDominance: number;
  countries: Country[];
  links: Link[];
  activeCrises: ActiveCrisis[];
  pendingActions: PendingAction[];
  activeModifiers: ActiveModifier[];
  organization: OrganizationState;
  intelProjections: Record<string, Record<string, IntelProjectionAnchor>>;
  monthlyAudits: MonthlyAuditRecord[];
  briefings: BriefingEntry[];
  globalEventSchedule: ScheduledGlobalEvent[];
  globalEventHistory: GlobalEventRecord[];
  nextEntitySeq: number;
  endReport: CampaignEndReport | null;
}

export interface PlayerCommand {
  actionType: ActionType;
  targetCountryId: CountryId;
}

export type CommandErrorCode =
  | 'CAMPAIGN_ENDED'
  | 'INVALID_COUNTRY'
  | 'INSUFFICIENT_BUDGET'
  | 'INSUFFICIENT_BLACK_FUNDS'
  | 'NO_DIPLOMATIC_CAPACITY'
  | 'NO_COVERT_CAPACITY'
  | 'NO_ACTIVE_CRISIS_FOR_BLACK_SEAL'
  | 'SOVEREIGNTY_REFUSAL';

export interface CommandRejection {
  command: PlayerCommand;
  code: CommandErrorCode;
  message: string;
}

export interface DayResult {
  state: CampaignState;
  rejectedCommands: CommandRejection[];
  eventsToday: BriefingEntry[];
}

export interface SavePayload {
  schemaVersion: number;
  savedAt: string;
  meta: {
    day: number;
    globalStability: number;
    globalDominance: number;
    status: CampaignStatus;
  };
  state: CampaignState;
}
