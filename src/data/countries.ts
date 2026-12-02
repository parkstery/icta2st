import {
  CRISIS_PRESSURE_INIT_FRAGILE,
  CRISIS_PRESSURE_INIT_STABLE,
} from '../sim/constants';
import type { Country, CountryId, EconomyProfile, Link, RegimeType, SpecialTag } from '../sim/types';

interface CountrySeedDef {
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
  globalWeight: number;
  sovereigntySensitivity: number;
}

export const INITIAL_COUNTRY_DEFS: readonly CountrySeedDef[] = [
  {
    id: 'NA_CORE',
    name: '북미 연방',
    region: '북미·대서양/태평양 핵심축',
    regimeType: 'Democratic',
    economyProfile: 'Trade/Finance Hub',
    economySize: 95,
    specialTags: ['Council Pillar'],
    politicalStability: 78,
    economicHealth: 80,
    socialStability: 70,
    geopoliticalSecurity: 82,
    economicStress: 24,
    officialStanding: 74,
    hiddenControl: 12,
    intelCoverage: 55,
    globalWeight: 4.5,
    sovereigntySensitivity: 1.25,
  },
  {
    id: 'WEU_CORE',
    name: '서유럽 공동체',
    region: '서유럽·대서양 연안',
    regimeType: 'Democratic',
    economyProfile: 'Diversified Domestic',
    economySize: 88,
    specialTags: ['Council Pillar'],
    politicalStability: 76,
    economicHealth: 74,
    socialStability: 72,
    geopoliticalSecurity: 78,
    economicStress: 28,
    officialStanding: 78,
    hiddenControl: 14,
    intelCoverage: 60,
    globalWeight: 4.0,
    sovereigntySensitivity: 1.15,
  },
  {
    id: 'CEU_HUB',
    name: '중부유럽 산업연합',
    region: '중부유럽·동서 공급망 교차',
    regimeType: 'Democratic',
    economyProfile: 'Trade/Finance Hub',
    economySize: 76,
    specialTags: [],
    politicalStability: 70,
    economicHealth: 60,
    socialStability: 68,
    geopoliticalSecurity: 66,
    economicStress: 40,
    officialStanding: 64,
    hiddenControl: 10,
    intelCoverage: 48,
    globalWeight: 2.5,
    sovereigntySensitivity: 1.1,
  },
  {
    id: 'EEU_BALKAN',
    name: '발칸-카르파티아 연방',
    region: '동유럽·흑해-발칸 회랑',
    regimeType: 'Fragile',
    economyProfile: 'Diversified Domestic',
    economySize: 42,
    specialTags: ['Contagion Crossroads'],
    politicalStability: 46,
    economicHealth: 46,
    socialStability: 48,
    geopoliticalSecurity: 50,
    economicStress: 54,
    officialStanding: 48,
    hiddenControl: 16,
    intelCoverage: 24,
    globalWeight: 1.6,
    sovereigntySensitivity: 0.75,
  },
  {
    id: 'EURA_NORTH',
    name: '북방 대륙 연합',
    region: '북유라시아·자원/군사 대국',
    regimeType: 'Authoritarian',
    economyProfile: 'Resource-Dependent',
    economySize: 74,
    specialTags: ['Council Pillar'],
    politicalStability: 68,
    economicHealth: 58,
    socialStability: 60,
    geopoliticalSecurity: 52,
    economicStress: 42,
    officialStanding: 34,
    hiddenControl: 18,
    intelCoverage: 32,
    globalWeight: 2.8,
    sovereigntySensitivity: 1.45,
  },
  {
    id: 'MENA_LEVANT',
    name: '동지중해-레반트 권역',
    region: '서남아시아·지중해 동부',
    regimeType: 'Authoritarian',
    economyProfile: 'Resource-Dependent',
    economySize: 52,
    specialTags: ['Contagion Crossroads'],
    politicalStability: 52,
    economicHealth: 48,
    socialStability: 46,
    geopoliticalSecurity: 40,
    economicStress: 56,
    officialStanding: 38,
    hiddenControl: 12,
    intelCoverage: 30,
    globalWeight: 1.8,
    sovereigntySensitivity: 1.3,
  },
  {
    id: 'MENA_GULF',
    name: '걸프 에너지 협의체',
    region: '중동 아라비아반도·호르무즈',
    regimeType: 'Authoritarian',
    economyProfile: 'Resource-Dependent',
    economySize: 80,
    specialTags: [],
    politicalStability: 74,
    economicHealth: 78,
    socialStability: 70,
    geopoliticalSecurity: 56,
    economicStress: 26,
    officialStanding: 52,
    hiddenControl: 20,
    intelCoverage: 42,
    globalWeight: 2.0,
    sovereigntySensitivity: 1.25,
  },
  {
    id: 'CAS_STEPPE',
    name: '중앙아시아 자원 회랑',
    region: '중앙아시아·내륙 에너지 통로',
    regimeType: 'Authoritarian',
    economyProfile: 'Resource-Dependent',
    economySize: 38,
    specialTags: [],
    politicalStability: 58,
    economicHealth: 52,
    socialStability: 56,
    geopoliticalSecurity: 54,
    economicStress: 44,
    officialStanding: 42,
    hiddenControl: 14,
    intelCoverage: 26,
    globalWeight: 1.2,
    sovereigntySensitivity: 1.15,
  },
  {
    id: 'SAS_UNION',
    name: '남아시아 대륙연합',
    region: '남아시아·인도양 북부',
    regimeType: 'Fragile',
    economyProfile: 'Diversified Domestic',
    economySize: 70,
    specialTags: ['Contagion Crossroads'],
    politicalStability: 52,
    economicHealth: 50,
    socialStability: 44,
    geopoliticalSecurity: 50,
    economicStress: 55,
    officialStanding: 54,
    hiddenControl: 10,
    intelCoverage: 34,
    globalWeight: 2.3,
    sovereigntySensitivity: 0.95,
  },
  {
    id: 'EAS_CORE',
    name: '동아시아 기술-제조축',
    region: '동아시아·서태평양',
    regimeType: 'Democratic',
    economyProfile: 'Trade/Finance Hub',
    economySize: 92,
    specialTags: ['Council Pillar'],
    politicalStability: 74,
    economicHealth: 82,
    socialStability: 76,
    geopoliticalSecurity: 62,
    economicStress: 25,
    officialStanding: 70,
    hiddenControl: 14,
    intelCoverage: 52,
    globalWeight: 4.0,
    sovereigntySensitivity: 1.2,
  },
  {
    id: 'SEA_MARITIME',
    name: '동남아 해협 연맹',
    region: '동남아시아·말라카 해협',
    regimeType: 'Fragile',
    economyProfile: 'Trade/Finance Hub',
    economySize: 58,
    specialTags: ['Contagion Crossroads'],
    politicalStability: 56,
    economicHealth: 62,
    socialStability: 58,
    geopoliticalSecurity: 54,
    economicStress: 40,
    officialStanding: 58,
    hiddenControl: 12,
    intelCoverage: 38,
    globalWeight: 1.8,
    sovereigntySensitivity: 0.85,
  },
  {
    id: 'AFR_NORTH',
    name: '북아프리카 지중해 벨트',
    region: '북아프리카·지중해 남안',
    regimeType: 'Fragile',
    economyProfile: 'Resource-Dependent',
    economySize: 36,
    specialTags: [],
    politicalStability: 48,
    economicHealth: 48,
    socialStability: 46,
    geopoliticalSecurity: 52,
    economicStress: 50,
    officialStanding: 50,
    hiddenControl: 12,
    intelCoverage: 28,
    globalWeight: 1.0,
    sovereigntySensitivity: 0.8,
  },
  {
    id: 'AFR_SUB',
    name: '사하라 이남 자원 공동체',
    region: '중남부 아프리카',
    regimeType: 'Fragile',
    economyProfile: 'Resource-Dependent',
    economySize: 34,
    specialTags: [],
    politicalStability: 46,
    economicHealth: 44,
    socialStability: 48,
    geopoliticalSecurity: 54,
    economicStress: 52,
    officialStanding: 60,
    hiddenControl: 16,
    intelCoverage: 22,
    globalWeight: 1.0,
    sovereigntySensitivity: 0.7,
  },
  {
    id: 'LATAM_SOUTH',
    name: '남미 대서양-안데스 블록',
    region: '남아메리카',
    regimeType: 'Democratic',
    economyProfile: 'Resource-Dependent',
    economySize: 64,
    specialTags: [],
    politicalStability: 60,
    economicHealth: 56,
    socialStability: 58,
    geopoliticalSecurity: 74,
    economicStress: 44,
    officialStanding: 62,
    hiddenControl: 12,
    intelCoverage: 40,
    globalWeight: 1.5,
    sovereigntySensitivity: 1.05,
  },
];

export function createInitialCountries(): Country[] {
  return INITIAL_COUNTRY_DEFS.map((def) => ({
    ...def,
    specialTags: [...def.specialTags],
    localSuspicion: 0,
    crisisPressure:
      def.economicStress >= 50
        ? CRISIS_PRESSURE_INIT_FRAGILE
        : CRISIS_PRESSURE_INIT_STABLE,
    triggerBreachDays: 0,
    crisisCooldownDays: 0,
    tradeBreachDays: 0,
    borderBreachDays: 0,
    blocBreachDays: 0,
    scandalCount: 0,
    scandalCooldownDays: 0,
    lastCovertDay: -999,
    lastScandalDay: -999,
    collapsePenaltyApplied: false,
    isCrisisOrigin: false,
  }));
}

/**
 * Canonical 33 geopolitical relationship rows from COUNTRY_RELATIONSHIP_MATRIX.md
 * expanded into typed directed/bidirectional simulation links.
 */
export const INITIAL_LINKS: readonly Link[] = [
  // 1. NA_CORE <-> WEU_CORE (trade 0.85 / bloc 0.80)
  { id: 'L01_TRADE', from: 'NA_CORE', to: 'WEU_CORE', type: 'trade', bidirectional: true, weight: 0.85 },
  { id: 'L01_BLOC', from: 'NA_CORE', to: 'WEU_CORE', type: 'bloc', bidirectional: true, weight: 0.80 },
  // 2. NA_CORE <-> EAS_CORE (trade 0.90)
  { id: 'L02_TRADE', from: 'NA_CORE', to: 'EAS_CORE', type: 'trade', bidirectional: true, weight: 0.90 },
  // 3. NA_CORE -> LATAM_SOUTH (economic_dep 0.75)
  { id: 'L03_ECONDEP', from: 'NA_CORE', to: 'LATAM_SOUTH', type: 'economic_dep', bidirectional: false, weight: 0.75 },
  // 4. NA_CORE <-> SEA_MARITIME (trade 0.55)
  { id: 'L04_TRADE', from: 'NA_CORE', to: 'SEA_MARITIME', type: 'trade', bidirectional: true, weight: 0.55 },
  // 5. WEU_CORE <-> CEU_HUB (trade 0.90 / bloc 0.85)
  { id: 'L05_TRADE', from: 'WEU_CORE', to: 'CEU_HUB', type: 'trade', bidirectional: true, weight: 0.90 },
  { id: 'L05_BLOC', from: 'WEU_CORE', to: 'CEU_HUB', type: 'bloc', bidirectional: true, weight: 0.85 },
  // 6. WEU_CORE <-> AFR_NORTH (border 0.60 / trade 0.65)
  { id: 'L06_BORDER', from: 'WEU_CORE', to: 'AFR_NORTH', type: 'border', bidirectional: true, weight: 0.60 },
  { id: 'L06_TRADE', from: 'WEU_CORE', to: 'AFR_NORTH', type: 'trade', bidirectional: true, weight: 0.65 },
  // 7. WEU_CORE <-> EURA_NORTH (tension 0.65)
  { id: 'L07_TENSION', from: 'WEU_CORE', to: 'EURA_NORTH', type: 'tension', bidirectional: true, weight: 0.65 },
  // 8. WEU_CORE <- MENA_GULF (economic_dep 0.65: MENA_GULF -> WEU_CORE)
  { id: 'L08_ECONDEP', from: 'MENA_GULF', to: 'WEU_CORE', type: 'economic_dep', bidirectional: false, weight: 0.65 },
  // 9. CEU_HUB <-> EEU_BALKAN (border 0.80 / trade 0.70)
  { id: 'L09_BORDER', from: 'CEU_HUB', to: 'EEU_BALKAN', type: 'border', bidirectional: true, weight: 0.80 },
  { id: 'L09_TRADE', from: 'CEU_HUB', to: 'EEU_BALKAN', type: 'trade', bidirectional: true, weight: 0.70 },
  // 10. CEU_HUB <- EURA_NORTH (tension 0.55: EURA_NORTH -> CEU_HUB)
  { id: 'L10_TENSION', from: 'EURA_NORTH', to: 'CEU_HUB', type: 'tension', bidirectional: false, weight: 0.55 },
  // 11. EEU_BALKAN <-> MENA_LEVANT (border 0.75)
  { id: 'L11_BORDER', from: 'EEU_BALKAN', to: 'MENA_LEVANT', type: 'border', bidirectional: true, weight: 0.75 },
  // 12. EEU_BALKAN <-> EURA_NORTH (border 0.70 / tension 0.60)
  { id: 'L12_BORDER', from: 'EEU_BALKAN', to: 'EURA_NORTH', type: 'border', bidirectional: true, weight: 0.70 },
  { id: 'L12_TENSION', from: 'EEU_BALKAN', to: 'EURA_NORTH', type: 'tension', bidirectional: true, weight: 0.60 },
  // 13. EURA_NORTH <-> CAS_STEPPE (border 0.80 / bloc 0.75)
  { id: 'L13_BORDER', from: 'EURA_NORTH', to: 'CAS_STEPPE', type: 'border', bidirectional: true, weight: 0.80 },
  { id: 'L13_BLOC', from: 'EURA_NORTH', to: 'CAS_STEPPE', type: 'bloc', bidirectional: true, weight: 0.75 },
  // 14. EURA_NORTH -> MENA_LEVANT (bloc 0.55)
  { id: 'L14_BLOC', from: 'EURA_NORTH', to: 'MENA_LEVANT', type: 'bloc', bidirectional: false, weight: 0.55 },
  // 15. EURA_NORTH <-> EAS_CORE (border 0.50 / tension 0.55)
  { id: 'L15_BORDER', from: 'EURA_NORTH', to: 'EAS_CORE', type: 'border', bidirectional: true, weight: 0.50 },
  { id: 'L15_TENSION', from: 'EURA_NORTH', to: 'EAS_CORE', type: 'tension', bidirectional: true, weight: 0.55 },
  // 16. MENA_LEVANT <-> MENA_GULF (border 0.75 / tension 0.70)
  { id: 'L16_BORDER', from: 'MENA_LEVANT', to: 'MENA_GULF', type: 'border', bidirectional: true, weight: 0.75 },
  { id: 'L16_TENSION', from: 'MENA_LEVANT', to: 'MENA_GULF', type: 'tension', bidirectional: true, weight: 0.70 },
  // 17. MENA_LEVANT <-> AFR_NORTH (border 0.80)
  { id: 'L17_BORDER', from: 'MENA_LEVANT', to: 'AFR_NORTH', type: 'border', bidirectional: true, weight: 0.80 },
  // 18. MENA_GULF <-> CAS_STEPPE (trade 0.45)
  { id: 'L18_TRADE', from: 'MENA_GULF', to: 'CAS_STEPPE', type: 'trade', bidirectional: true, weight: 0.45 },
  // 19. MENA_GULF -> SAS_UNION (economic_dep 0.75)
  { id: 'L19_ECONDEP', from: 'MENA_GULF', to: 'SAS_UNION', type: 'economic_dep', bidirectional: false, weight: 0.75 },
  // 20. MENA_GULF -> EAS_CORE (economic_dep 0.80)
  { id: 'L20_ECONDEP', from: 'MENA_GULF', to: 'EAS_CORE', type: 'economic_dep', bidirectional: false, weight: 0.80 },
  // 21. CAS_STEPPE <-> SAS_UNION (border 0.55)
  { id: 'L21_BORDER', from: 'CAS_STEPPE', to: 'SAS_UNION', type: 'border', bidirectional: true, weight: 0.55 },
  // 22. CAS_STEPPE <-> EAS_CORE (trade 0.50)
  { id: 'L22_TRADE', from: 'CAS_STEPPE', to: 'EAS_CORE', type: 'trade', bidirectional: true, weight: 0.50 },
  // 23. SAS_UNION <-> SEA_MARITIME (border 0.60 / trade 0.60)
  { id: 'L23_BORDER', from: 'SAS_UNION', to: 'SEA_MARITIME', type: 'border', bidirectional: true, weight: 0.60 },
  { id: 'L23_TRADE', from: 'SAS_UNION', to: 'SEA_MARITIME', type: 'trade', bidirectional: true, weight: 0.60 },
  // 24. SAS_UNION <- MENA_GULF (tension 0.40: MENA_GULF -> SAS_UNION)
  { id: 'L24_TENSION', from: 'MENA_GULF', to: 'SAS_UNION', type: 'tension', bidirectional: false, weight: 0.40 },
  // 25. EAS_CORE <-> SEA_MARITIME (border 0.75 / trade 0.85)
  { id: 'L25_BORDER', from: 'EAS_CORE', to: 'SEA_MARITIME', type: 'border', bidirectional: true, weight: 0.75 },
  { id: 'L25_TRADE', from: 'EAS_CORE', to: 'SEA_MARITIME', type: 'trade', bidirectional: true, weight: 0.85 },
  // 26. EAS_CORE -> LATAM_SOUTH (economic_dep 0.65)
  { id: 'L26_ECONDEP', from: 'EAS_CORE', to: 'LATAM_SOUTH', type: 'economic_dep', bidirectional: false, weight: 0.65 },
  // 27. EAS_CORE <-> NA_CORE (tension 0.50)
  { id: 'L27_TENSION', from: 'EAS_CORE', to: 'NA_CORE', type: 'tension', bidirectional: true, weight: 0.50 },
  // 28. SEA_MARITIME <-> AFR_SUB (trade 0.35)
  { id: 'L28_TRADE', from: 'SEA_MARITIME', to: 'AFR_SUB', type: 'trade', bidirectional: true, weight: 0.35 },
  // 29. AFR_NORTH <-> AFR_SUB (border 0.75)
  { id: 'L29_BORDER', from: 'AFR_NORTH', to: 'AFR_SUB', type: 'border', bidirectional: true, weight: 0.75 },
  // 30. AFR_SUB <- WEU_CORE (economic_dep 0.60: WEU_CORE -> AFR_SUB)
  { id: 'L30_ECONDEP', from: 'WEU_CORE', to: 'AFR_SUB', type: 'economic_dep', bidirectional: false, weight: 0.60 },
  // 31. AFR_SUB <-> LATAM_SOUTH (trade 0.35)
  { id: 'L31_TRADE', from: 'AFR_SUB', to: 'LATAM_SOUTH', type: 'trade', bidirectional: true, weight: 0.35 },
  // 32. LATAM_SOUTH <-> WEU_CORE (trade 0.50)
  { id: 'L32_TRADE', from: 'LATAM_SOUTH', to: 'WEU_CORE', type: 'trade', bidirectional: true, weight: 0.50 },
  // 33. NA_CORE <-> EURA_NORTH (tension 0.70)
  { id: 'L33_TENSION', from: 'NA_CORE', to: 'EURA_NORTH', type: 'tension', bidirectional: true, weight: 0.70 },
];

export function createInitialLinks(): Link[] {
  return INITIAL_LINKS.map((link) => ({ ...link }));
}
