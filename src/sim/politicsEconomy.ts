import {
  CONTAGION_CAP_ECONOMIC,
  CONTAGION_CAP_GEOPOLITICAL,
  CONTAGION_CAP_POLITICAL,
  CONTAGION_CAP_SOCIAL,
  REGIME_RECOVERY_RATE,
  REGIME_RECOVERY_THRESHOLD,
  SECONDARY_HOP_DAMPING,
  clamp,
} from './constants';
import { getMaxCrisisStageForCountry } from './metrics';
import type {
  ActiveCrisis,
  ActiveModifier,
  Country,
  CountryId,
  Link,
  PillarKey,
} from './types';

const PILLAR_ORDER: readonly PillarKey[] = [
  'politicalStability',
  'economicHealth',
  'socialStability',
  'geopoliticalSecurity',
];

function cloneCountry(c: Country): Country {
  return { ...c };
}

function hasModifier(
  modifiers: readonly ActiveModifier[],
  countryId: CountryId,
  kind: ActiveModifier['kind'],
): boolean {
  return modifiers.some((m) => m.countryId === countryId && m.kind === kind && m.remainingDays > 0);
}

/**
 * Step 5: Internal causal drift and regime-based natural recovery.
 * Reads strictly from `prevCountries` snapshot to guarantee order-independence.
 */
export function applyInternalDrift(
  prevCountries: readonly Country[],
  activeCrises: readonly ActiveCrisis[],
): Country[] {
  const nextCountries = prevCountries.map(cloneCountry);

  for (let i = 0; i < prevCountries.length; i++) {
    const prev = prevCountries[i];
    const next = nextCountries[i];

    // 1. Economic stress drift
    let dStress = 0;
    if (prev.economicHealth < 55) {
      dStress = 0.045 * (55 - prev.economicHealth);
    } else if (prev.economicHealth >= 60) {
      dStress = -0.03 * (prev.economicHealth - 60);
    }
    next.economicStress = clamp(prev.economicStress + dStress, 0, 100);

    // 2. Internal causal erosion
    const dSocial = prev.economicStress > 50 ? -0.04 * (prev.economicStress - 50) : 0;
    const dPolitical = prev.socialStability < 45 ? -0.035 * (45 - prev.socialStability) : 0;

    next.socialStability = clamp(prev.socialStability + dSocial, 0, 100);
    next.politicalStability = clamp(prev.politicalStability + dPolitical, 0, 100);

    // 3. Natural recovery when no active crisis and all pillars >= regime threshold
    const hasActiveCrisis = activeCrises.some((c) => c.countryId === prev.id);
    const minPillar = Math.min(
      prev.politicalStability,
      prev.economicHealth,
      prev.socialStability,
      prev.geopoliticalSecurity,
    );

    if (!hasActiveCrisis && minPillar >= REGIME_RECOVERY_THRESHOLD[prev.regimeType]) {
      let lowestKey: PillarKey = PILLAR_ORDER[0];
      let lowestVal = prev[lowestKey];
      for (let p = 1; p < PILLAR_ORDER.length; p++) {
        const key = PILLAR_ORDER[p];
        if (prev[key] < lowestVal) {
          lowestVal = prev[key];
          lowestKey = key;
        }
      }
      next[lowestKey] = clamp(next[lowestKey] + REGIME_RECOVERY_RATE[prev.regimeType], 0, 100);
    }
  }

  return nextCountries;
}

interface ContagionAccumulator {
  economic: number;
  social: number;
  political: number;
  geopolitical: number;
  stress: number;
  hasIncomingTension: boolean;
}

export interface ContagionStepResult {
  countries: Country[];
  tensionExposedCountries: Set<CountryId>;
}

/**
 * Step 6: Double-buffered cross-border contagion across the 5 link types.
 * Reads sender state strictly from `prevSnapshot` so country array order never changes results.
 */
export function applyCrossBorderContagion(
  prevSnapshot: readonly Country[],
  targetCountries: readonly Country[],
  links: readonly Link[],
  activeCrises: readonly ActiveCrisis[],
  activeModifiers: readonly ActiveModifier[],
): ContagionStepResult {
  const n = prevSnapshot.length;
  const prevMap = new Map<CountryId, Country>();
  const nextCountries = targetCountries.map(cloneCountry);
  const nextMap = new Map<CountryId, Country>();
  const deltaMap = new Map<CountryId, ContagionAccumulator>();

  // Pre-index active crisis stages and modifier bitmasks once per tick
  const stageMap = new Map<CountryId, number>();
  for (let i = 0; i < activeCrises.length; i++) {
    const cr = activeCrises[i];
    const prevStage = stageMap.get(cr.countryId) ?? 0;
    if (cr.stage > prevStage) stageMap.set(cr.countryId, cr.stage);
  }

  const firewallSet = new Set<CountryId>();
  const peaceSet = new Set<CountryId>();
  const sanctionSet = new Set<CountryId>();
  for (let i = 0; i < activeModifiers.length; i++) {
    const m = activeModifiers[i];
    if (m.remainingDays <= 0) continue;
    if (m.kind === 'TRADE_FIREWALL') firewallSet.add(m.countryId);
    else if (m.kind === 'PEACEKEEPING') peaceSet.add(m.countryId);
    else if (m.kind === 'SANCTIONS') sanctionSet.add(m.countryId);
  }

  for (let i = 0; i < n; i++) {
    const prev = prevSnapshot[i];
    const next = nextCountries[i];
    prevMap.set(prev.id, prev);
    nextMap.set(next.id, next);
    deltaMap.set(next.id, {
      economic: 0,
      social: 0,
      political: 0,
      geopolitical: 0,
      stress: 0,
      hasIncomingTension: false,
    });

    const stage = stageMap.get(prev.id) ?? 0;
    next.tradeBreachDays = prev.economicHealth < 45 ? prev.tradeBreachDays + 1 : 0;
    next.borderBreachDays =
      prev.socialStability < 40 || prev.politicalStability < 35 ? prev.borderBreachDays + 1 : 0;
    next.blocBreachDays =
      prev.politicalStability < 30 || stage >= 2 ? prev.blocBreachDays + 1 : 0;
  }

  const processDirectedEdge = (
    u: Country,
    v: Country,
    link: Link,
  ): void => {
    const uStage = stageMap.get(u.id) ?? 0;
    const uNext = nextMap.get(u.id)!;

    // 2-hop damping: Stage 0~1 non-origin sender attenuates to 0.30x
    const hopMult = uStage >= 2 || u.isCrisisOrigin ? 1.0 : SECONDARY_HOP_DAMPING;

    // Outgoing sanctions cut sender's external contagion by 70%
    const sanctionMult = sanctionSet.has(u.id) ? 0.30 : 1.0;

    const acc = deltaMap.get(v.id)!;

    if (link.type === 'trade') {
      if (u.economicHealth < 45 && uNext.tradeBreachDays >= 3) {
        const firewallMult = firewallSet.has(v.id) ? 0.30 : 1.0;
        acc.economic +=
          -0.035 * (45 - u.economicHealth) * link.weight * firewallMult * hopMult * sanctionMult;
      }
      return;
    }

    if (link.type === 'economic_dep') {
      if ((u.economicHealth < 45 && uNext.tradeBreachDays >= 3) || uStage >= 2) {
        const firewallMult = firewallSet.has(v.id) ? 0.30 : 1.0;
        const econGap = Math.max(45 - u.economicHealth, uStage >= 2 ? 8 : 0);
        acc.economic +=
          -0.035 * 1.25 * econGap * link.weight * firewallMult * hopMult * sanctionMult;
        acc.stress += 0.025 * econGap * link.weight * firewallMult * hopMult * sanctionMult;
      }
      return;
    }

    if (link.type === 'border') {
      if ((u.socialStability < 40 || u.politicalStability < 35) && uNext.borderBreachDays >= 2) {
        const peaceMult = peaceSet.has(v.id) ? 0.50 : 1.0;
        const severity = Math.max(40 - u.socialStability, 35 - u.politicalStability, 0);
        acc.social += -0.030 * severity * link.weight * peaceMult * hopMult * sanctionMult;
        acc.geopolitical += -0.025 * severity * link.weight * peaceMult * hopMult * sanctionMult;
      }
      return;
    }

    if (link.type === 'bloc') {
      if ((u.politicalStability < 30 || uStage >= 2) && uNext.blocBreachDays >= 4) {
        const peaceMult = peaceSet.has(v.id) ? 0.50 : 1.0;
        const severity = Math.max(35 - u.politicalStability, 10);
        acc.political += -0.020 * severity * link.weight * peaceMult * hopMult * sanctionMult;
      }
      return;
    }

    if (link.type === 'tension') {
      if (uStage >= 2 || u.geopoliticalSecurity < 40) {
        const peaceMult = peaceSet.has(v.id) ? 0.50 : 1.0;
        const severity = Math.max(40 - u.geopoliticalSecurity, 10);
        acc.geopolitical += -0.022 * severity * link.weight * peaceMult * hopMult * sanctionMult;
        acc.hasIncomingTension = true;
      }
    }
  };

  for (let i = 0; i < links.length; i++) {
    const link = links[i];
    const fromCountry = prevMap.get(link.from);
    const toCountry = prevMap.get(link.to);
    if (!fromCountry || !toCountry) continue;

    processDirectedEdge(fromCountry, toCountry, link);
    if (link.bidirectional) {
      processDirectedEdge(toCountry, fromCountry, link);
    }
  }

  const tensionExposedCountries = new Set<CountryId>();

  for (let i = 0; i < nextCountries.length; i++) {
    const next = nextCountries[i];
    const d = deltaMap.get(next.id)!;
    if (d.hasIncomingTension) {
      tensionExposedCountries.add(next.id);
    }

    next.economicHealth = clamp(
      next.economicHealth + Math.max(CONTAGION_CAP_ECONOMIC, d.economic),
      0,
      100,
    );
    next.socialStability = clamp(
      next.socialStability + Math.max(CONTAGION_CAP_SOCIAL, d.social),
      0,
      100,
    );
    next.politicalStability = clamp(
      next.politicalStability + Math.max(CONTAGION_CAP_POLITICAL, d.political),
      0,
      100,
    );
    next.geopoliticalSecurity = clamp(
      next.geopoliticalSecurity + Math.max(CONTAGION_CAP_GEOPOLITICAL, d.geopolitical),
      0,
      100,
    );
    next.economicStress = clamp(next.economicStress + Math.min(0.8, d.stress), 0, 100);
  }

  return {
    countries: nextCountries,
    tensionExposedCountries,
  };
}
