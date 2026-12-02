import { getCovertActionCost, getOfficialActionCost } from './influence';
import { calcCountryStability } from './metrics';
import type { BotPolicy } from './engine';
import type { CampaignState, Country, PlayerCommand } from './types';

function sortCountriesByUrgency(state: CampaignState): Country[] {
  const crisisMap = new Map<string, number>();
  for (const c of state.activeCrises) {
    crisisMap.set(c.countryId, Math.max(crisisMap.get(c.countryId) ?? 0, c.stage));
  }
  const scored = state.countries.map((c) => {
    const stage = crisisMap.get(c.id) ?? 0;
    const score =
      (stage * 25 + (100 - calcCountryStability(c)) + c.crisisPressure * 0.4) *
      (0.6 + c.globalWeight * 0.25);
    return { country: c, score };
  });
  scored.sort((a, b) =>
    b.score !== a.score
      ? b.score - a.score
      : a.country.id < b.country.id
        ? -1
        : a.country.id > b.country.id
          ? 1
          : 0,
  );
  return scored.map((s) => s.country);
}

function isTargetPending(state: CampaignState, countryId: string, isCovert: boolean): boolean {
  return state.pendingActions.some((a) => a.targetCountryId === countryId && a.isCovert === isCovert);
}

/**
 * Scenario 4: Laissez-Faire (no intervention).
 */
export const laissezFairePolicy: BotPolicy = () => [];

/**
 * Scenario 2: Official-Only policy.
 */
export const officialOnlyPolicy: BotPolicy = (state) => {
  const cmds: PlayerCommand[] = [];
  let freeSlots =
    state.organization.diplomaticCapacity - state.pendingActions.filter((a) => !a.isCovert).length;
  let budget = state.organization.officialBudget;
  if (freeSlots <= 0) return cmds;

  for (const country of sortCountriesByUrgency(state)) {
    if (freeSlots <= 0) break;
    if (isTargetPending(state, country.id, false)) continue;

    const stab = calcCountryStability(country);
    const hasCrisis = state.activeCrises.some((c) => c.countryId === country.id);
    if (!hasCrisis && stab >= 58 && country.crisisPressure < 35) continue;

    let actionType: 'OFF_ECONOMIC_LOAN' | 'OFF_PEACEKEEPING' =
      country.economicHealth <= country.socialStability || country.economicStress >= 48
        ? 'OFF_ECONOMIC_LOAN'
        : 'OFF_PEACEKEEPING';

    if (
      actionType === 'OFF_PEACEKEEPING' &&
      country.regimeType === 'Authoritarian' &&
      country.sovereigntySensitivity >= 1.3 &&
      country.hiddenControl < 30 &&
      country.officialStanding < 50
    ) {
      actionType = 'OFF_ECONOMIC_LOAN';
    }

    const cost = getOfficialActionCost(actionType, country, state.organization.globalExposure);
    if (budget >= cost) {
      cmds.push({ actionType, targetCountryId: country.id });
      budget -= cost;
      freeSlots--;
    }
  }
  return cmds;
};

/**
 * Scenario 3: Hidden-Only policy (relies solely on covert ops, including Democratic hubs and Black Seal, without cover-ups).
 */
export const hiddenOnlyPolicy: BotPolicy = (state) => {
  const cmds: PlayerCommand[] = [];
  let freeCells =
    state.organization.covertCells - state.pendingActions.filter((a) => a.isCovert).length;
  let bf = state.organization.blackFunds;
  if (freeCells <= 0) return cmds;

  // 1. Prioritize Black Seal on active crises to avoid instant global collapse and collect +10 BF
  for (const crisis of [...state.activeCrises].sort((a, b) => b.stage - a.stage)) {
    if (freeCells <= 0) break;
    if (isTargetPending(state, crisis.countryId, true)) continue;
    const cost = getCovertActionCost('OP_BLACK_SEAL', state.organization.globalExposure);
    if (bf >= cost) {
      cmds.push({ actionType: 'OP_BLACK_SEAL', targetCountryId: crisis.countryId });
      bf -= cost;
      freeCells--;
    }
  }

  // 2. Aggressively co-opt high-weight hubs (including Democratic ones without cover)
  if (freeCells > 0) {
    const targets = [...state.countries]
      .filter((c) => !isTargetPending(state, c.id, true) && c.hiddenControl < 85)
      .sort((a, b) => b.globalWeight - a.globalWeight);

    for (const country of targets) {
      if (freeCells <= 0) break;
      const cooptCost = getCovertActionCost('OP_ELITE_COOPT', state.organization.globalExposure);
      if (bf >= cooptCost) {
        cmds.push({ actionType: 'OP_ELITE_COOPT', targetCountryId: country.id });
        bf -= cooptCost;
        freeCells--;
      } else {
        const pubCost = getCovertActionCost('OP_COVERT_PUBLIC', state.organization.globalExposure);
        if (bf >= pubCost) {
          cmds.push({ actionType: 'OP_COVERT_PUBLIC', targetCountryId: country.id });
          bf -= pubCost;
          freeCells--;
        }
      }
    }
  }
  return cmds;
};

/**
 * Covert-Overreach policy: uses minimal official actions to delay global collapse while
 * spamming unshielded covert ops on Democratic hubs without Cover-Up, demonstrating Tier 3 Blowback.
 */
export const covertOverreachPolicy: BotPolicy = (state) => {
  const cmds: PlayerCommand[] = [];
  let freeDip =
    state.organization.diplomaticCapacity - state.pendingActions.filter((a) => !a.isCovert).length;
  let freeCells =
    state.organization.covertCells - state.pendingActions.filter((a) => a.isCovert).length;
  let budget = state.organization.officialBudget;
  let bf = state.organization.blackFunds;

  for (const country of sortCountriesByUrgency(state)) {
    if (freeDip <= 0) break;
    if (isTargetPending(state, country.id, false)) continue;
    const hasCrisis = state.activeCrises.some((c) => c.countryId === country.id);
    if (!hasCrisis && calcCountryStability(country) >= 55 && country.crisisPressure < 35) continue;

    let actionType: 'OFF_ECONOMIC_LOAN' | 'OFF_PEACEKEEPING' =
      country.economicHealth <= country.socialStability || country.economicStress >= 48
        ? 'OFF_ECONOMIC_LOAN'
        : 'OFF_PEACEKEEPING';
    if (
      actionType === 'OFF_PEACEKEEPING' &&
      country.regimeType === 'Authoritarian' &&
      country.sovereigntySensitivity >= 1.3 &&
      country.hiddenControl < 30 &&
      country.officialStanding < 50
    ) {
      actionType = 'OFF_ECONOMIC_LOAN';
    }
    const cost = getOfficialActionCost(actionType, country, state.organization.globalExposure);
    if (budget >= cost) {
      cmds.push({ actionType, targetCountryId: country.id });
      budget -= cost;
      freeDip--;
    }
  }

  const demFirst = [...state.countries]
    .filter((c) => !isTargetPending(state, c.id, true))
    .sort((a, b) => {
      const aUnshieldedDem = a.regimeType === 'Democratic' && a.officialStanding < 65 ? 1 : 0;
      const bUnshieldedDem = b.regimeType === 'Democratic' && b.officialStanding < 65 ? 1 : 0;
      if (bUnshieldedDem !== aUnshieldedDem) return bUnshieldedDem - aUnshieldedDem;
      return (
        (b.regimeType === 'Democratic' ? 1 : 0) - (a.regimeType === 'Democratic' ? 1 : 0) ||
        b.globalWeight - a.globalWeight
      );
    });

  for (const country of demFirst) {
    if (freeCells <= 0) break;
    const cost = getCovertActionCost('OP_COVERT_PUBLIC', state.organization.globalExposure);
    if (bf >= cost) {
      cmds.push({ actionType: 'OP_COVERT_PUBLIC', targetCountryId: country.id });
      bf -= cost;
      freeCells--;
    }
  }

  return cmds;
};

/**
 * Scenario 1: Balanced Dual-Apparatus policy.
 * - Uses official actions to prevent/resolve crises AND raise officialStanding >= 65 cover in major hubs.
 * - Builds strongholds (hiddenControl >= 50) in highest-weight covered/safe countries to grow BF-1 income.
 * - Triggers Cover-Up before localSuspicion hits 60 or GlobalExposure enters Tier 2.
 */
export const balancedPolicy: BotPolicy = (state) => {
  const cmds: PlayerCommand[] = [];
  let pendingOfficial = 0;
  let pendingCovert = 0;
  for (const a of state.pendingActions) {
    if (a.isCovert) pendingCovert++;
    else pendingOfficial++;
  }
  let freeDip = state.organization.diplomaticCapacity - pendingOfficial;
  let freeCells = state.organization.covertCells - pendingCovert;
  let budget = state.organization.officialBudget;
  let bf = state.organization.blackFunds;

  if (freeDip > 0 && budget >= 30) {
    const urgent = sortCountriesByUrgency(state);

    // 1. Official actions: stabilize vulnerable/democratic nodes & crises + build official cover
    for (const country of urgent) {
      if (freeDip <= 0 || budget < 30) break;
      if (isTargetPending(state, country.id, false)) continue;

      const stab = calcCountryStability(country);
      const hasCrisis = state.activeCrises.some((c) => c.countryId === country.id);
      const needsCover = country.globalWeight >= 2.0 && country.officialStanding < 65;

      if (!hasCrisis && stab >= 62 && country.crisisPressure < 30 && !needsCover) {
        continue;
      }

      let actionType: 'OFF_ECONOMIC_LOAN' | 'OFF_PEACEKEEPING' =
        country.economicHealth < 58 || country.economicStress >= 42 || needsCover
          ? 'OFF_ECONOMIC_LOAN'
          : 'OFF_PEACEKEEPING';

      if (
        actionType === 'OFF_PEACEKEEPING' &&
        country.regimeType === 'Authoritarian' &&
        country.sovereigntySensitivity >= 1.3 &&
        country.hiddenControl < 30 &&
        country.officialStanding < 50
      ) {
        actionType = 'OFF_ECONOMIC_LOAN';
      }

      const cost = getOfficialActionCost(actionType, country, state.organization.globalExposure);
      if (budget >= cost) {
        cmds.push({ actionType, targetCountryId: country.id });
        budget -= cost;
        freeDip--;
      }
    }
  }

  // 2. Cover-up only when suspicion nears scandal (>= 48) or globalExposure approaches Tier 2 (>= 46)
  if (freeCells > 0) {
    const coverUpCost = getCovertActionCost('OP_COVER_UP', state.organization.globalExposure);
    if (bf >= coverUpCost) {
      let coverUpTarget: Country | null = null;
      for (const c of state.countries) {
        if (!coverUpTarget || c.localSuspicion > coverUpTarget.localSuspicion) {
          coverUpTarget = c;
        }
      }
      if (
        coverUpTarget &&
        (state.organization.globalExposure >= 46 || coverUpTarget.localSuspicion >= 48) &&
        !isTargetPending(state, coverUpTarget.id, true)
      ) {
        cmds.push({ actionType: 'OP_COVER_UP', targetCountryId: coverUpTarget.id });
        bf -= coverUpCost;
        freeCells--;
      }
    }
  }

  // 3. Covert stronghold expansion prioritized by weight & safety (<= 2 ops per country to hit 50+ quickly, then push high-weight hubs)
  const cooptCost = getCovertActionCost('OP_ELITE_COOPT', state.organization.globalExposure);
  if (freeCells > 0 && bf >= cooptCost && state.organization.globalExposure < 54) {
    let strongholdsCount = 0;
    for (const c of state.countries) {
      if (c.hiddenControl >= 50) strongholdsCount++;
    }
    const covertCandidates = [...state.countries]
      .filter(
        (c) =>
          !isTargetPending(state, c.id, true) &&
          c.localSuspicion < 45 &&
          c.hiddenControl < 95 &&
          (c.officialStanding >= 65 || c.regimeType !== 'Democratic'),
      )
      .sort((a, b) => {
        if (strongholdsCount < 6) {
          const aSub50 = a.hiddenControl < 50 ? 1 : 0;
          const bSub50 = b.hiddenControl < 50 ? 1 : 0;
          if (bSub50 !== aSub50) return bSub50 - aSub50;
        }
        return b.globalWeight - a.globalWeight;
      });

    for (const country of covertCandidates) {
      if (freeCells <= 0 || bf < cooptCost) break;
      cmds.push({ actionType: 'OP_ELITE_COOPT', targetCountryId: country.id });
      bf -= cooptCost;
      freeCells--;
    }
  }

  return cmds;
};
