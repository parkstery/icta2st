import {
  CRISIS_THRESHOLD_S0,
  CRISIS_THRESHOLD_S1,
  clamp,
} from './constants';
import { calcCountryStability, getExposureTier } from './metrics';
import { hashToUnitSigned } from './rng';
import type {
  CampaignState,
  CampaignView,
  Country,
  CountryMetricView,
  CountryView,
  CrisisType,
  HiddenMetricKey,
  IntelProjectionAnchor,
  IntelTier,
} from './types';

export function getIntelTier(intelCoverage: number): IntelTier {
  if (intelCoverage < 35) return 'LOW';
  if (intelCoverage < 70) return 'MEDIUM';
  return 'HIGH';
}

export function calcIntelHalfWidth(intelCoverage: number): number {
  const intel = clamp(intelCoverage, 0, 100);
  if (intel < 35) {
    return Math.round(18 - (intel / 34) * 8);
  }
  if (intel < 70) {
    return Math.round(8 - ((intel - 35) / 34) * 4);
  }
  return 0;
}

function projectMetricValue(
  state: CampaignState,
  country: Country,
  metricKey: HiddenMetricKey | 'countryStability',
  trueVal: number,
): CountryMetricView {
  const tier = getIntelTier(country.intelCoverage);
  if (tier === 'HIGH') {
    return {
      kind: 'exact',
      value: Math.round(trueVal * 10) / 10,
    };
  }

  const h = calcIntelHalfWidth(country.intelCoverage);
  const countryAnchors = state.intelProjections[country.id] ?? {};
  const prev = countryAnchors[metricKey];

  const needsReanchor =
    !prev ||
    prev.tier !== tier ||
    trueVal < prev.center - 0.5 * prev.halfWidth ||
    trueVal > prev.center + 0.5 * prev.halfWidth ||
    trueVal < prev.min ||
    trueVal > prev.max;

  if (!needsReanchor && prev) {
    return { kind: 'range', min: prev.min, max: prev.max };
  }

  // Bias locked per (seed, countryId, metricKey, tier) to block temporal intersection triangulation
  const u = hashToUnitSigned(`${state.seed}:${country.id}:${metricKey}:${tier}`) * 0.55;
  const center = trueVal + u * h;
  let min = center - h;
  let max = center + h;

  if (tier === 'LOW') {
    min = Math.floor(min / 2) * 2;
    max = Math.ceil(max / 2) * 2;
  } else {
    min = Math.floor(min);
    max = Math.ceil(max);
  }

  min = clamp(min, 0, 100);
  max = clamp(max, 0, 100);

  // Guarantee trueVal stays strictly contained inside [min, max]
  if (trueVal < min) min = Math.floor(trueVal);
  if (trueVal > max) max = Math.ceil(trueVal);

  const nextAnchor: IntelProjectionAnchor = {
    tier,
    halfWidth: h,
    center,
    min,
    max,
  };

  if (!state.intelProjections[country.id]) {
    state.intelProjections[country.id] = {};
  }
  state.intelProjections[country.id][metricKey] = nextAnchor;

  return { kind: 'range', min, max };
}

function inferPrimaryCrisisCause(country: Country): CrisisType {
  if (country.economicHealth < 42 || country.economicStress > 65) return 'ECONOMIC';
  const minPillar = Math.min(
    country.politicalStability,
    country.economicHealth,
    country.socialStability,
    country.geopoliticalSecurity,
  );
  if (minPillar === country.socialStability) return 'SOCIAL';
  if (minPillar === country.politicalStability) return 'POLITICAL';
  if (minPillar === country.geopoliticalSecurity) return 'GEOPOLITICAL';
  return 'ECONOMIC';
}

function estimateDaysToOutbreak(country: Country): number | null {
  if (country.crisisPressure >= CRISIS_THRESHOLD_S1) {
    return Math.max(0, 4 - country.triggerBreachDays);
  }
  const minPillar = Math.min(
    country.politicalStability,
    country.economicHealth,
    country.socialStability,
    country.geopoliticalSecurity,
  );
  if (minPillar >= 45 && country.economicStress <= 60) {
    return null;
  }
  const dailyGain =
    0.35 * Math.max(0, 45 - minPillar) + 0.25 * Math.max(0, country.economicStress - 60);
  if (dailyGain <= 0.05) return null;
  return Math.max(1, Math.ceil((CRISIS_THRESHOLD_S1 - country.crisisPressure) / dailyGain) + 4);
}

/**
 * Projection DTO builder: NEVER includes `actualValue` when `intelCoverage < 70`.
 */
export function buildCountryView(state: CampaignState, country: Country): CountryView {
  const tier = getIntelTier(country.intelCoverage);
  const hasStage0OrHigher =
    country.crisisPressure >= CRISIS_THRESHOLD_S0 ||
    state.activeCrises.some((c) => c.countryId === country.id);

  const trueStability = calcCountryStability(country);

  return {
    id: country.id,
    name: country.name,
    region: country.region,
    regimeType: country.regimeType,
    economyProfile: country.economyProfile,
    economySize: country.economySize,
    specialTags: [...country.specialTags],
    globalWeight: country.globalWeight,
    sovereigntySensitivity: country.sovereigntySensitivity,
    officialStanding: Math.round(country.officialStanding * 10) / 10,
    intelCoverage: Math.round(country.intelCoverage * 10) / 10,
    intelTier: tier,
    politicalStability: projectMetricValue(
      state,
      country,
      'politicalStability',
      country.politicalStability,
    ),
    economicHealth: projectMetricValue(state, country, 'economicHealth', country.economicHealth),
    socialStability: projectMetricValue(state, country, 'socialStability', country.socialStability),
    geopoliticalSecurity: projectMetricValue(
      state,
      country,
      'geopoliticalSecurity',
      country.geopoliticalSecurity,
    ),
    economicStress: projectMetricValue(state, country, 'economicStress', country.economicStress),
    hiddenControl: projectMetricValue(state, country, 'hiddenControl', country.hiddenControl),
    countryStability: projectMetricValue(state, country, 'countryStability', trueStability),
    localSuspicion: Math.round(country.localSuspicion * 10) / 10,
    earlyWarning: tier !== 'LOW' && hasStage0OrHigher,
    crisisCause: tier === 'HIGH' && hasStage0OrHigher ? inferPrimaryCrisisCause(country) : null,
    estimatedDaysToOutbreak:
      tier === 'HIGH' && hasStage0OrHigher ? estimateDaysToOutbreak(country) : null,
    activeCrises: state.activeCrises
      .filter((c) => c.countryId === country.id)
      .map((c) => ({
        id: c.id,
        type: c.type,
        stage: c.stage,
        activeDays: c.activeDays,
      })),
    activeModifiers: state.activeModifiers
      .filter((m) => m.countryId === country.id && m.remainingDays > 0)
      .map((m) => ({
        kind: m.kind,
        remainingDays: m.remainingDays,
      })),
  };
}

export function buildCampaignView(state: CampaignState): CampaignView {
  return {
    day: state.day,
    status: state.status,
    defeatReason: state.defeatReason,
    gatePassed: state.gatePassed,
    grade: state.grade,
    globalStability: Math.round(state.globalStability * 100) / 100,
    globalDominance: Math.round(state.globalDominance * 100) / 100,
    legitimacy: Math.round(state.organization.legitimacy * 10) / 10,
    globalExposure: Math.round(state.organization.globalExposure * 10) / 10,
    exposureTier: getExposureTier(state.organization.globalExposure),
    officialBudget: Math.round(state.organization.officialBudget * 10) / 10,
    blackFunds: Math.round(state.organization.blackFunds * 10) / 10,
    diplomaticCapacity: state.organization.diplomaticCapacity,
    diplomaticUsed: state.pendingActions.filter((a) => !a.isCovert).length,
    covertCells: state.organization.covertCells,
    covertUsed: state.pendingActions.filter((a) => a.isCovert).length,
    countries: state.countries.map((c) => buildCountryView(state, c)),
    recentGlobalEvents: state.globalEventHistory.slice(-5).map((e) => ({
      ...e,
      affectedCountryIds: [...e.affectedCountryIds],
    })),
  };
}
