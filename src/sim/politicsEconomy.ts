import {
  CONTAGION_CAP_ECONOMIC,
  CONTAGION_CAP_GEOPOLITICAL,
  CONTAGION_CAP_POLITICAL,
  CONTAGION_CAP_SOCIAL,
  NATURAL_RECOVERY_PILLAR_CAP,
  REGIME_RECOVERY_RATE,
  REGIME_RECOVERY_THRESHOLD,
  SECONDARY_HOP_DAMPING,
  clamp,
} from './constants';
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

/**
 * Step 5: Internal causal drift and regime-based natural recovery.
 * Reads strictly from `prevCountries` snapshot to guarantee order-independence.
 */
export function applyInternalDrift(
  prevCountries: readonly Country[],
  activeCrises: readonly ActiveCrisis[],
): Country[] {
  const n = prevCountries.length;
  const nextCountries = new Array<Country>(n);

  for (let i = 0; i < n; i++) {
    const prev = prevCountries[i];
    const next = cloneCountry(prev);
    nextCountries[i] = next;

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
    const minPillar = Math.min(
      prev.politicalStability,
      prev.economicHealth,
      prev.socialStability,
      prev.geopoliticalSecurity,
    );

    if (minPillar >= REGIME_RECOVERY_THRESHOLD[prev.regimeType]) {
      let hasActiveCrisis = false;
      for (let c = 0; c < activeCrises.length; c++) {
        if (activeCrises[c].countryId === prev.id) {
          hasActiveCrisis = true;
          break;
        }
      }
      if (!hasActiveCrisis) {
        let lowestKey: PillarKey = PILLAR_ORDER[0];
        let lowestVal = prev[lowestKey];
        for (let p = 1; p < PILLAR_ORDER.length; p++) {
          const key = PILLAR_ORDER[p];
          if (prev[key] < lowestVal) {
            lowestVal = prev[key];
            lowestKey = key;
          }
        }
        if (lowestVal < NATURAL_RECOVERY_PILLAR_CAP) {
          next[lowestKey] = clamp(
            Math.min(
              NATURAL_RECOVERY_PILLAR_CAP,
              next[lowestKey] + REGIME_RECOVERY_RATE[prev.regimeType],
            ),
            0,
            100,
          );
        }
      }
    }
  }

  return nextCountries;
}

export interface ContagionStepResult {
  countries: Country[];
  tensionExposedCountries: Set<CountryId>;
}

// Reusable scratch buffers for synchronous single-tick contagion math (zero per-tick buffer allocations)
let scratchCap = 32;
let stageArr = new Uint8Array(scratchCap);
let firewallArr = new Uint8Array(scratchCap);
let peaceArr = new Uint8Array(scratchCap);
let sanctionArr = new Uint8Array(scratchCap);
let tradeBreachArr = new Uint16Array(scratchCap);
let borderBreachArr = new Uint16Array(scratchCap);
let blocBreachArr = new Uint16Array(scratchCap);
let dEcon = new Float64Array(scratchCap);
let dSocial = new Float64Array(scratchCap);
let dPol = new Float64Array(scratchCap);
let dGeo = new Float64Array(scratchCap);
let dStress = new Float64Array(scratchCap);
let tensionExposedArr = new Uint8Array(scratchCap);

function ensureScratchCapacity(n: number): void {
  if (n <= scratchCap) return;
  while (scratchCap < n) scratchCap *= 2;
  stageArr = new Uint8Array(scratchCap);
  firewallArr = new Uint8Array(scratchCap);
  peaceArr = new Uint8Array(scratchCap);
  sanctionArr = new Uint8Array(scratchCap);
  tradeBreachArr = new Uint16Array(scratchCap);
  borderBreachArr = new Uint16Array(scratchCap);
  blocBreachArr = new Uint16Array(scratchCap);
  dEcon = new Float64Array(scratchCap);
  dSocial = new Float64Array(scratchCap);
  dPol = new Float64Array(scratchCap);
  dGeo = new Float64Array(scratchCap);
  dStress = new Float64Array(scratchCap);
  tensionExposedArr = new Uint8Array(scratchCap);
}

function accumulateDirectedEdge(
  prevSnapshot: readonly Country[],
  uIdx: number,
  vIdx: number,
  link: Link,
): void {
  const u = prevSnapshot[uIdx];
  const uStage = stageArr[uIdx];
  const hopMult = uStage >= 2 || u.isCrisisOrigin ? 1.0 : SECONDARY_HOP_DAMPING;
  const sanctionMult = sanctionArr[uIdx] ? 0.30 : 1.0;

  if (link.type === 'trade') {
    if (u.economicHealth < 45 && tradeBreachArr[uIdx] >= 3) {
      const firewallMult = firewallArr[vIdx] ? 0.30 : 1.0;
      dEcon[vIdx] +=
        -0.035 * (45 - u.economicHealth) * link.weight * firewallMult * hopMult * sanctionMult;
    }
    return;
  }

  if (link.type === 'economic_dep') {
    if ((u.economicHealth < 45 && tradeBreachArr[uIdx] >= 3) || uStage >= 2) {
      const firewallMult = firewallArr[vIdx] ? 0.30 : 1.0;
      const econGap = Math.max(45 - u.economicHealth, uStage >= 2 ? 8 : 0);
      dEcon[vIdx] +=
        -0.035 * 1.25 * econGap * link.weight * firewallMult * hopMult * sanctionMult;
      dStress[vIdx] += 0.025 * econGap * link.weight * firewallMult * hopMult * sanctionMult;
    }
    return;
  }

  if (link.type === 'border') {
    if ((u.socialStability < 40 || u.politicalStability < 35) && borderBreachArr[uIdx] >= 2) {
      const peaceMult = peaceArr[vIdx] ? 0.50 : 1.0;
      const severity = Math.max(40 - u.socialStability, 35 - u.politicalStability, 0);
      dSocial[vIdx] += -0.030 * severity * link.weight * peaceMult * hopMult * sanctionMult;
      dGeo[vIdx] += -0.025 * severity * link.weight * peaceMult * hopMult * sanctionMult;
    }
    return;
  }

  if (link.type === 'bloc') {
    if ((u.politicalStability < 30 || uStage >= 2) && blocBreachArr[uIdx] >= 4) {
      const peaceMult = peaceArr[vIdx] ? 0.50 : 1.0;
      const severity = Math.max(35 - u.politicalStability, 10);
      dPol[vIdx] += -0.020 * severity * link.weight * peaceMult * hopMult * sanctionMult;
    }
    return;
  }

  if (link.type === 'tension') {
    if (uStage >= 2 || u.geopoliticalSecurity < 40) {
      const peaceMult = peaceArr[vIdx] ? 0.50 : 1.0;
      const severity = Math.max(40 - u.geopoliticalSecurity, 10);
      dGeo[vIdx] += -0.022 * severity * link.weight * peaceMult * hopMult * sanctionMult;
      tensionExposedArr[vIdx] = 1;
    }
  }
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
  mutateTargetInPlace = false,
): ContagionStepResult {
  const n = prevSnapshot.length;
  ensureScratchCapacity(n);

  const nextCountries = mutateTargetInPlace ? (targetCountries as Country[]) : new Array<Country>(n);
  const indexById: Record<string, number> = Object.create(null);

  for (let i = 0; i < n; i++) {
    if (!mutateTargetInPlace) {
      nextCountries[i] = { ...targetCountries[i] };
    }
    indexById[prevSnapshot[i].id] = i;
    stageArr[i] = 0;
    firewallArr[i] = 0;
    peaceArr[i] = 0;
    sanctionArr[i] = 0;
    dEcon[i] = 0;
    dSocial[i] = 0;
    dPol[i] = 0;
    dGeo[i] = 0;
    dStress[i] = 0;
    tensionExposedArr[i] = 0;
  }

  for (let i = 0; i < activeCrises.length; i++) {
    const cr = activeCrises[i];
    const idx = indexById[cr.countryId];
    if (idx !== undefined && cr.stage > stageArr[idx]) {
      stageArr[idx] = cr.stage;
    }
  }

  for (let i = 0; i < activeModifiers.length; i++) {
    const m = activeModifiers[i];
    if (m.remainingDays <= 0) continue;
    const idx = indexById[m.countryId];
    if (idx === undefined) continue;
    if (m.kind === 'TRADE_FIREWALL') firewallArr[idx] = 1;
    else if (m.kind === 'PEACEKEEPING') peaceArr[idx] = 1;
    else if (m.kind === 'SANCTIONS') sanctionArr[idx] = 1;
  }

  for (let i = 0; i < n; i++) {
    const prev = prevSnapshot[i];
    const next = nextCountries[i];
    const stage = stageArr[i];
    const tb = prev.economicHealth < 45 ? prev.tradeBreachDays + 1 : 0;
    const bb = prev.socialStability < 40 || prev.politicalStability < 35 ? prev.borderBreachDays + 1 : 0;
    const blb = prev.politicalStability < 30 || stage >= 2 ? prev.blocBreachDays + 1 : 0;
    next.tradeBreachDays = tb;
    next.borderBreachDays = bb;
    next.blocBreachDays = blb;
    tradeBreachArr[i] = tb;
    borderBreachArr[i] = bb;
    blocBreachArr[i] = blb;
  }

  for (let i = 0; i < links.length; i++) {
    const link = links[i];
    const fromIdx = indexById[link.from];
    const toIdx = indexById[link.to];
    if (fromIdx === undefined || toIdx === undefined) continue;

    accumulateDirectedEdge(prevSnapshot, fromIdx, toIdx, link);
    if (link.bidirectional) {
      accumulateDirectedEdge(prevSnapshot, toIdx, fromIdx, link);
    }
  }

  const tensionExposedCountries = new Set<CountryId>();

  for (let i = 0; i < n; i++) {
    const next = nextCountries[i];
    if (tensionExposedArr[i]) {
      tensionExposedCountries.add(next.id);
    }

    next.economicHealth = clamp(
      next.economicHealth + Math.max(CONTAGION_CAP_ECONOMIC, dEcon[i]),
      0,
      100,
    );
    next.socialStability = clamp(
      next.socialStability + Math.max(CONTAGION_CAP_SOCIAL, dSocial[i]),
      0,
      100,
    );
    next.politicalStability = clamp(
      next.politicalStability + Math.max(CONTAGION_CAP_POLITICAL, dPol[i]),
      0,
      100,
    );
    next.geopoliticalSecurity = clamp(
      next.geopoliticalSecurity + Math.max(CONTAGION_CAP_GEOPOLITICAL, dGeo[i]),
      0,
      100,
    );
    next.economicStress = clamp(next.economicStress + Math.min(0.8, dStress[i]), 0, 100);
  }

  return {
    countries: nextCountries,
    tensionExposedCountries,
  };
}
