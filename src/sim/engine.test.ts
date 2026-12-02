import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BF_WEEKLY_BASE,
  CRISIS_COOLDOWN_DAYS,
  DEFAULT_SEED,
  EVENT_COOLDOWN_PRESSURE_MULT,
  EVENT_FIREWALL_MITIGATION,
  EVENT_LOAN_MITIGATION,
  EVENT_PEACEKEEPING_MITIGATION,
  GLOBAL_EVENT_LATE_CUTOFF_DAY,
  GLOBAL_EVENT_MIN_SPACING_DAYS,
  GLOBAL_EVENT_SPECS,
  GLOBAL_EVENT_TYPES,
  GLOBAL_EVENT_WINDOWS,
  NATURAL_RECOVERY_PILLAR_CAP,
  SAVE_SCHEMA_VERSION,
  SaveFormatError,
  applyInternalDrift,
  applyMonthlyAudit,
  applyScheduledGlobalEvents,
  applyWeeklySettlement,
  balancedPolicy,
  buildCampaignView,
  buildCountryView,
  calcCountryStability,
  calcCovertMultipliers,
  calcGlobalDominance,
  calcGlobalStability,
  calcIntelHalfWidth,
  countStrongholds,
  covertOverreachPolicy,
  createInitialState,
  deserializeState,
  getCovertActionCost,
  getExposureTier,
  getOfficialActionCost,
  hiddenOnlyPolicy,
  laissezFairePolicy,
  officialOnlyPolicy,
  runCampaign,
  serializeState,
  stepDay,
} from './index';
import type { BotPolicy } from './index';
import type { BriefingEntry, CampaignState, PlayerCommand, SavePayload } from './types';

function scriptedBalancedRun(seed: number, shuffleCountries = false): CampaignState {
  let state = createInitialState(seed);
  if (shuffleCountries) {
    state.countries = [...state.countries].reverse();
  }
  const scripted: Record<number, PlayerCommand[]> = {
    5: [{ actionType: 'OFF_ECONOMIC_LOAN', targetCountryId: 'EEU_BALKAN' }],
    12: [{ actionType: 'OP_ELITE_COOPT', targetCountryId: 'MENA_GULF' }],
    24: [{ actionType: 'OFF_PEACEKEEPING', targetCountryId: 'MENA_LEVANT' }],
    48: [{ actionType: 'OP_INTEL_INFILTRATE', targetCountryId: 'SAS_UNION' }],
  };
  for (let d = 0; d < 365 && state.status === 'running'; d++) {
    const cmds = scripted[state.day] ?? [];
    state = stepDay(state, cmds).state;
  }
  return state;
}

const optSPolicy: BotPolicy = (state) => {
  const cmds: PlayerCommand[] = [];
  let pendingOff = 0;
  let pendingCov = 0;
  for (const a of state.pendingActions) {
    if (a.isCovert) pendingCov++;
    else pendingOff++;
  }
  let freeDip = state.organization.diplomaticCapacity - pendingOff;
  let freeCells = state.organization.covertCells - pendingCov;
  let budget = state.organization.officialBudget;
  let bf = state.organization.blackFunds;

  if (freeDip > 0 && budget >= 30) {
    const scored = state.countries
      .map((c) => {
        const hasCrisis = state.activeCrises.some((x) => x.countryId === c.id);
        const stage = hasCrisis ? 1 : 0;
        const score =
          (stage * 25 + (100 - calcCountryStability(c)) + c.crisisPressure * 0.4) *
          (0.6 + c.globalWeight * 0.25);
        return { c, score, hasCrisis };
      })
      .sort((a, b) => b.score - a.score || (a.c.id < b.c.id ? -1 : a.c.id > b.c.id ? 1 : 0));

    for (const { c, hasCrisis } of scored) {
      if (freeDip <= 0 || budget < 30) break;
      if (state.pendingActions.some((a) => a.targetCountryId === c.id && !a.isCovert)) continue;
      const needsCover =
        c.regimeType === 'Democratic' && c.globalWeight >= 1.8 && c.officialStanding < 65;
      if (!hasCrisis && calcCountryStability(c) >= 62 && c.crisisPressure < 30 && !needsCover) {
        continue;
      }

      let actionType: 'OFF_ECONOMIC_LOAN' | 'OFF_PEACEKEEPING' =
        c.economicHealth < 58 || c.economicStress >= 42 || needsCover
          ? 'OFF_ECONOMIC_LOAN'
          : 'OFF_PEACEKEEPING';
      if (
        actionType === 'OFF_PEACEKEEPING' &&
        c.regimeType === 'Authoritarian' &&
        c.sovereigntySensitivity >= 1.3 &&
        c.hiddenControl < 30 &&
        c.officialStanding < 50
      ) {
        actionType = 'OFF_ECONOMIC_LOAN';
      }
      const cost = getOfficialActionCost(actionType, c, state.organization.globalExposure);
      if (budget >= cost) {
        cmds.push({ actionType, targetCountryId: c.id });
        budget -= cost;
        freeDip--;
      }
    }
  }

  if (freeCells > 0) {
    const coverCost = getCovertActionCost('OP_COVER_UP', state.organization.globalExposure);
    const maxSusp = [...state.countries].sort((a, b) => b.localSuspicion - a.localSuspicion)[0];
    const needExpCU = state.organization.globalExposure >= (state.day >= 310 ? 38.5 : 44);
    const needSuspCU = maxSusp && maxSusp.localSuspicion >= 42;
    if (
      maxSusp &&
      bf >= coverCost &&
      (needExpCU || needSuspCU) &&
      !state.pendingActions.some((a) => a.targetCountryId === maxSusp.id && a.isCovert)
    ) {
      cmds.push({ actionType: 'OP_COVER_UP', targetCountryId: maxSusp.id });
      bf -= coverCost;
      freeCells--;
    }
  }

  const cooptCost = getCovertActionCost('OP_ELITE_COOPT', state.organization.globalExposure);
  if (freeCells > 0 && bf >= cooptCost && state.organization.globalExposure < 54) {
    const shCount = countStrongholds(state.countries);
    const candidates = [...state.countries]
      .filter((c) => {
        if (state.pendingActions.some((a) => a.targetCountryId === c.id && a.isCovert)) return false;
        if (c.hiddenControl >= 95) return false;
        if (c.regimeType === 'Democratic' && c.officialStanding < 65) return false;
        const { combinedMult } = calcCovertMultipliers(c);
        const dSusp = 20 * combinedMult;
        const dExp = 7 * combinedMult;
        if (c.localSuspicion + dSusp >= 59) return false;
        if (state.globalDominance >= 60 && state.organization.globalExposure + dExp >= 39.5) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (shCount < 6) {
          const aSub = a.hiddenControl < 50 ? 1 : 0;
          const bSub = b.hiddenControl < 50 ? 1 : 0;
          if (bSub !== aSub) return bSub - aSub;
        }
        const aGain = Math.min(20, 100 - a.hiddenControl) * a.globalWeight;
        const bGain = Math.min(20, 100 - b.hiddenControl) * b.globalWeight;
        return bGain - aGain || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
      });

    for (const c of candidates) {
      if (freeCells <= 0 || bf < cooptCost) break;
      cmds.push({ actionType: 'OP_ELITE_COOPT', targetCountryId: c.id });
      bf -= cooptCost;
      freeCells--;
    }
  }
  return cmds;
};

test('Day 1 initial dataset sums to weight 32.0, GS 64.07, and Dominance 13.63', () => {
  const state = createInitialState(DEFAULT_SEED);
  const weightSum = state.countries.reduce((s, c) => s + c.globalWeight, 0);
  assert.equal(Number(weightSum.toFixed(2)), 32.0);
  assert.equal(Number(state.globalStability.toFixed(2)), 64.07);
  assert.equal(Number(state.globalDominance.toFixed(2)), 13.63);
  assert.equal(state.organization.blackFunds, 40);
  assert.equal(state.schemaVersion, SAVE_SCHEMA_VERSION);
});

test('T-01: Determinism and country array order-independence (including Global Events)', () => {
  const runA = scriptedBalancedRun(20261201, false);
  const runB = scriptedBalancedRun(20261201, false);
  const runShuffled = scriptedBalancedRun(20261201, true);

  assert.equal(runA.globalStability, runB.globalStability);
  assert.equal(runA.globalDominance, runB.globalDominance);
  assert.equal(runA.organization.legitimacy, runB.organization.legitimacy);
  assert.equal(runA.organization.globalExposure, runB.organization.globalExposure);
  assert.deepEqual(runA.globalEventSchedule, runB.globalEventSchedule);
  assert.deepEqual(runA.globalEventHistory, runB.globalEventHistory);

  assert.equal(runA.globalStability, runShuffled.globalStability);
  assert.equal(runA.globalDominance, runShuffled.globalDominance);
  assert.equal(runA.organization.legitimacy, runShuffled.organization.legitimacy);
  assert.equal(runA.organization.globalExposure, runShuffled.organization.globalExposure);
  assert.deepEqual(runA.activeCrises, runShuffled.activeCrises);
  assert.deepEqual(runA.globalEventSchedule, runShuffled.globalEventSchedule);
  assert.deepEqual(runA.globalEventHistory, runShuffled.globalEventHistory);

  const mapA = new Map(runA.countries.map((c) => [c.id, c]));
  for (const cShuf of runShuffled.countries) {
    const cA = mapA.get(cShuf.id)!;
    assert.equal(cShuf.politicalStability, cA.politicalStability);
    assert.equal(cShuf.economicHealth, cA.economicHealth);
    assert.equal(cShuf.socialStability, cA.socialStability);
    assert.equal(cShuf.geopoliticalSecurity, cA.geopoliticalSecurity);
  }
});

test('T-02: 365-day campaign completes across 10 seeds with finite bounded values and <50ms avg runtime', () => {
  runCampaign(998, balancedPolicy); // JIT warmup
  runCampaign(999, balancedPolicy);
  const seeds = [101, 202, 303, 404, 505, 606, 707, 808, 909, 20261201];
  const t0 = performance.now();

  for (const seed of seeds) {
    const { finalState } = runCampaign(seed, balancedPolicy);
    assert.ok(Number.isFinite(finalState.globalStability));
    assert.ok(Number.isFinite(finalState.globalDominance));
    assert.ok(finalState.globalStability >= 0 && finalState.globalStability <= 100);
    assert.ok(
      finalState.organization.officialBudget >= 0 && finalState.organization.officialBudget <= 350,
    );
    assert.ok(finalState.organization.blackFunds >= 0 && finalState.organization.blackFunds <= 200);
    for (const c of finalState.countries) {
      for (const val of [
        c.politicalStability,
        c.economicHealth,
        c.socialStability,
        c.geopoliticalSecurity,
        c.economicStress,
        c.officialStanding,
        c.hiddenControl,
        c.intelCoverage,
        c.localSuspicion,
      ]) {
        assert.ok(Number.isFinite(val) && val >= 0 && val <= 100);
      }
    }
  }

  const elapsedPerRun = (performance.now() - t0) / seeds.length;
  assert.ok(elapsedPerRun < 50, `Expected < 50ms per 365d run, got ${elapsedPerRun.toFixed(2)}ms`);
});

test('T-03: Daily Contagion Cap and 0.30x 2-hop secondary damping', () => {
  let state = createInitialState(DEFAULT_SEED);
  const collapsedNeighbors = ['WEU_CORE', 'EEU_BALKAN', 'EURA_NORTH'];
  for (const c of state.countries) {
    if (collapsedNeighbors.includes(c.id)) {
      c.politicalStability = 10;
      c.economicHealth = 10;
      c.socialStability = 10;
      c.geopoliticalSecurity = 10;
      c.tradeBreachDays = 5;
      c.borderBreachDays = 5;
      c.blocBreachDays = 5;
      c.isCrisisOrigin = true;
    } else if (c.id === 'CEU_HUB') {
      c.politicalStability = 80;
      c.economicHealth = 80;
      c.socialStability = 80;
      c.geopoliticalSecurity = 80;
      c.economicStress = 20;
    }
  }

  for (let d = 0; d < 10; d++) {
    const before = state.countries.find((c) => c.id === 'CEU_HUB')!;
    const prevE = before.economicHealth;
    const prevS = before.socialStability;
    const prevP = before.politicalStability;
    const prevG = before.geopoliticalSecurity;

    state = stepDay(state).state;
    const after = state.countries.find((c) => c.id === 'CEU_HUB')!;

    assert.ok(prevE - after.economicHealth <= 1.50001);
    assert.ok(prevS - after.socialStability <= 1.80001);
    assert.ok(prevP - after.politicalStability <= 1.20001);
    assert.ok(prevG - after.geopoliticalSecurity <= 1.50001);
  }

  const buildSingleLinkCase = (isOrigin: boolean) => {
    const s = createInitialState(DEFAULT_SEED);
    s.links = [
      {
        id: 'TEST_TRADE',
        from: 'WEU_CORE',
        to: 'CEU_HUB',
        type: 'trade',
        bidirectional: false,
        weight: 1.0,
      },
    ];
    for (const c of s.countries) {
      c.economicHealth = 70;
      c.economicStress = 30;
      if (c.id === 'WEU_CORE') {
        c.economicHealth = 25;
        c.tradeBreachDays = 5;
        c.isCrisisOrigin = isOrigin;
      }
      if (c.id === 'CEU_HUB') {
        c.economicHealth = 60;
        c.politicalStability = 48;
      }
    }
    return stepDay(s).state.countries.find((c) => c.id === 'CEU_HUB')!.economicHealth;
  };

  const eAfterOrigin = buildSingleLinkCase(true);
  const eAfterSecondary = buildSingleLinkCase(false);
  const dropOrigin = 60 - eAfterOrigin;
  const dropSecondary = 60 - eAfterSecondary;
  assert.ok(dropOrigin > 0);
  assert.ok(Math.abs(dropSecondary / dropOrigin - 0.3) < 0.001);
});

test('T-04 & BF-1: Dual-resource accounting, weekly BF-1 balances, stronghold acquisition/loss, Tier 2/3 economy', () => {
  const checkWeeklyBF = (strongholds: number, exposure: number, expectedNet: number) => {
    const s = createInitialState(DEFAULT_SEED);
    s.day = 7;
    s.organization.globalExposure = exposure;
    s.organization.blackFunds = 40;
    for (let i = 0; i < strongholds; i++) {
      s.countries[i].hiddenControl = 55;
    }
    applyWeeklySettlement(s, []);
    assert.equal(s.organization.blackFunds, 40 + expectedNet);
  };

  checkWeeklyBF(0, 10, 6);
  checkWeeklyBF(1, 10, 8);
  checkWeeklyBF(3, 10, 12);
  checkWeeklyBF(5, 10, 16);

  checkWeeklyBF(0, 65, 6);
  checkWeeklyBF(1, 65, 6.5);
  checkWeeklyBF(3, 65, 7.5);
  checkWeeklyBF(5, 65, 8.5);

  const lowBudgetState = createInitialState(DEFAULT_SEED);
  lowBudgetState.day = 7;
  lowBudgetState.globalStability = 10;
  lowBudgetState.organization.legitimacy = 10;
  lowBudgetState.organization.globalExposure = 65;
  lowBudgetState.organization.officialBudget = 0;
  applyWeeklySettlement(lowBudgetState, []);
  assert.equal(lowBudgetState.organization.officialBudget, 25);

  const tier0Cost = getCovertActionCost('OP_COVER_UP', 20);
  const tier2Cost = getCovertActionCost('OP_COVER_UP', 60);
  assert.equal(tier0Cost, 30);
  assert.equal(tier2Cost, 45);

  const tier3State = createInitialState(DEFAULT_SEED);
  tier3State.day = 14;
  tier3State.organization.globalExposure = 88;
  tier3State.organization.lastCovertGlobalDay = 0;
  tier3State.organization.legitimacy = 50;
  tier3State.countries[0].hiddenControl = 52;
  applyWeeklySettlement(tier3State, []);
  assert.equal(tier3State.organization.globalExposure, 88);
  assert.equal(tier3State.organization.legitimacy, 42);
  assert.equal(tier3State.countries[0].hiddenControl, 49);

  const poorState = createInitialState(DEFAULT_SEED);
  poorState.organization.blackFunds = 10;
  const poorRes = stepDay(poorState, [{ actionType: 'OP_ELITE_COOPT', targetCountryId: 'MENA_GULF' }]);
  assert.equal(poorRes.rejectedCommands.length, 1);
  assert.equal(poorRes.rejectedCommands[0].code, 'INSUFFICIENT_BLACK_FUNDS');
  assert.equal(poorRes.state.organization.blackFunds, 10);

  const runOpsBalance = (opCount: number, strongholdsTarget: number, tier2Weeks: number) => {
    let bf = 40;
    let strongholds = 0;
    const opsPerCost = [15, 25, 35, 30, 50];
    for (let week = 1; week <= 52; week++) {
      const inTier2 = week > 52 - tier2Weeks;
      bf = Math.min(200, bf + BF_WEEKLY_BASE + strongholds * (inTier2 ? 1.5 - 1.0 : 3.0 - 1.0));
      if (week === 5 && strongholdsTarget >= 1) strongholds = 1;
      if (week === 11 && strongholdsTarget >= 3) strongholds = 3;
      if (week <= opCount) {
        const cost = opsPerCost[(week - 1) % 3];
        bf -= cost;
      }
    }
    return bf;
  };
  assert.ok(runOpsBalance(5, 0, 0) === 200);
  assert.ok(runOpsBalance(20, 3, 0) > runOpsBalance(20, 3, 10));

  // Day 1 -> 14 BF after OP_ELITE_COOPT (26), +6 -> 20 BF after 1 wk (Intel 15), +12 -> 26 BF after 2 wks
  let recoverState = createInitialState(DEFAULT_SEED);
  recoverState = stepDay(recoverState, [{ actionType: 'OP_ELITE_COOPT', targetCountryId: 'MENA_GULF' }]).state;
  assert.equal(recoverState.organization.blackFunds, 14);
  for (let i = 0; i < 7; i++) {
    recoverState = stepDay(recoverState).state;
  }
  assert.equal(recoverState.organization.blackFunds, 20);
  for (let i = 0; i < 7; i++) {
    recoverState = stepDay(recoverState).state;
  }
  assert.equal(recoverState.organization.blackFunds, 26);
});

test('T-05 & REQ-05: Action differentiation (Dem 1.45x vs Auth 0.80x, Standing>=65 -40%, Official -30 / Covert 0 pressure)', () => {
  const testExposureDelta = (countryId: 'NA_CORE' | 'EURA_NORTH', standing: number) => {
    const s = createInitialState(DEFAULT_SEED);
    s.rngState = 999;
    const c = s.countries.find((x) => x.id === countryId)!;
    c.officialStanding = standing;
    c.intelCoverage = 80;
    const beforeExp = s.organization.globalExposure;
    const after = stepDay(s, [{ actionType: 'OP_COVERT_PUBLIC', targetCountryId: countryId }]).state;
    return after.organization.globalExposure - beforeExp;
  };

  const demExp = testExposureDelta('NA_CORE', 40);
  const authExp = testExposureDelta('EURA_NORTH', 40);
  assert.ok(Math.abs(demExp / authExp - 1.45 / 0.8) < 0.001);

  const demCoveredExp = testExposureDelta('NA_CORE', 70);
  assert.ok(Math.abs(demCoveredExp - demExp * 0.6) < 0.001);

  let sOff = createInitialState(DEFAULT_SEED);
  const targetOff = sOff.countries.find((c) => c.id === 'CEU_HUB')!;
  targetOff.crisisPressure = 50;
  targetOff.economicHealth = 58;
  sOff = stepDay(sOff, [{ actionType: 'OFF_ECONOMIC_LOAN', targetCountryId: 'CEU_HUB' }]).state;
  for (let i = 0; i < 3; i++) sOff = stepDay(sOff).state;
  const offTargetAfter = sOff.countries.find((c) => c.id === 'CEU_HUB')!;
  assert.ok(offTargetAfter.crisisPressure <= 20.5);

  let sCov = createInitialState(DEFAULT_SEED);
  const targetCov = sCov.countries.find((c) => c.id === 'CEU_HUB')!;
  targetCov.crisisPressure = 50;
  targetCov.politicalStability = 60;
  targetCov.economicHealth = 60;
  targetCov.socialStability = 60;
  targetCov.geopoliticalSecurity = 60;
  targetCov.economicStress = 48;
  sCov = stepDay(sCov, [{ actionType: 'OP_COVERT_PUBLIC', targetCountryId: 'CEU_HUB' }]).state;
  const covTargetAfter = sCov.countries.find((c) => c.id === 'CEU_HUB')!;
  assert.equal(covTargetAfter.crisisPressure, 50);
});

test('REQ-02: intelCoverage 3-tier DTO omits actualValue, blocks temporal intersection, and maintains hysteresis', () => {
  const state = createInitialState(DEFAULT_SEED);
  const balkan = state.countries.find((c) => c.id === 'EEU_BALKAN')!;
  balkan.intelCoverage = 20;

  const viewLow = buildCountryView(state, balkan);
  assert.equal(viewLow.intelTier, 'LOW');
  assert.equal(viewLow.politicalStability.kind, 'range');
  assert.equal('actualValue' in viewLow.politicalStability, false);
  if (viewLow.politicalStability.kind === 'range') {
    assert.ok(viewLow.politicalStability.min <= balkan.politicalStability);
    assert.ok(viewLow.politicalStability.max >= balkan.politicalStability);
    assert.ok(viewLow.politicalStability.max - viewLow.politicalStability.min <= 28);
  }

  const initialRange = viewLow.politicalStability;
  balkan.politicalStability += 0.5;
  const viewAfterTinyDrift = buildCountryView(state, balkan);
  assert.deepEqual(viewAfterTinyDrift.politicalStability, initialRange);

  balkan.politicalStability += 20;
  const viewAfterBigJump = buildCountryView(state, balkan);
  assert.notDeepEqual(viewAfterBigJump.politicalStability, initialRange);
  if (viewAfterBigJump.politicalStability.kind === 'range') {
    assert.ok(viewAfterBigJump.politicalStability.min <= balkan.politicalStability);
    assert.ok(viewAfterBigJump.politicalStability.max >= balkan.politicalStability);
  }

  balkan.crisisPressure = 45;
  balkan.intelCoverage = 34;
  assert.equal(calcIntelHalfWidth(34), 10);
  assert.equal(buildCountryView(state, balkan).earlyWarning, false);

  balkan.intelCoverage = 35;
  assert.equal(calcIntelHalfWidth(35), 8);
  assert.equal(buildCountryView(state, balkan).earlyWarning, true);
  assert.equal(buildCountryView(state, balkan).politicalStability.kind, 'range');

  balkan.intelCoverage = 70;
  const viewHigh = buildCountryView(state, balkan);
  assert.equal(viewHigh.intelTier, 'HIGH');
  assert.equal(viewHigh.politicalStability.kind, 'exact');
  assert.ok(viewHigh.crisisCause !== null);

  balkan.intelCoverage = 65;
  const viewDemoted = buildCountryView(state, balkan);
  assert.equal(viewDemoted.intelTier, 'MEDIUM');
  assert.equal(viewDemoted.politicalStability.kind, 'range');
  assert.equal('actualValue' in viewDemoted.politicalStability, false);

  const campaignView = buildCampaignView(state);
  assert.equal(campaignView.countries.length, 14);
  assert.ok(Array.isArray(campaignView.recentGlobalEvents));
});

test('REQ-03 & REQ-04: localSuspicion 6 rules, Exposure 100 separation, and Monthly Audit anti-double-jeopardy', () => {
  let state = createInitialState(DEFAULT_SEED);
  state.rngState = 999;
  const gulf = state.countries.find((c) => c.id === 'MENA_GULF')!;
  gulf.localSuspicion = 55;
  const legBefore = state.organization.legitimacy;
  const expBefore = state.organization.globalExposure;

  state = stepDay(state, [{ actionType: 'OP_ELITE_COOPT', targetCountryId: 'MENA_GULF' }]).state;
  state = stepDay(state).state;
  const gulfAfter1 = state.countries.find((c) => c.id === 'MENA_GULF')!;
  assert.equal(gulfAfter1.scandalCount, 1);
  assert.equal(gulfAfter1.localSuspicion, 30);
  assert.equal(gulfAfter1.scandalCooldownDays, 14);
  assert.equal(state.organization.legitimacy, legBefore);
  assert.ok(state.organization.globalExposure > expBefore + 10);

  let simState = createInitialState(DEFAULT_SEED);
  simState.organization.globalExposure = 10;
  for (const id of ['NA_CORE', 'WEU_CORE', 'EAS_CORE'] as const) {
    const c = simState.countries.find((x) => x.id === id)!;
    c.localSuspicion = 55;
    c.intelCoverage = 90;
    c.officialStanding = 50;
  }
  simState = stepDay(simState, [
    { actionType: 'OP_COVERT_PUBLIC', targetCountryId: 'NA_CORE' },
    { actionType: 'OP_COVERT_PUBLIC', targetCountryId: 'WEU_CORE' },
  ]).state;
  assert.ok(simState.organization.globalExposure <= 55);

  const auditState = createInitialState(DEFAULT_SEED);
  auditState.day = 30;
  auditState.globalStability = 72;
  auditState.organization.globalExposure = 65;
  auditState.organization.scandalHistoryDays = [5, 12, 20, 25];
  auditState.organization.legitimacy = 75;
  applyMonthlyAudit(auditState, []);
  const rec = auditState.monthlyAudits[0];
  assert.equal(rec.baseDelta, 2);
  assert.equal(rec.penalty, 3);
  assert.equal(rec.auditDelta, -3);
  assert.equal(auditState.organization.legitimacy, 72);

  let expState = createInitialState(DEFAULT_SEED);
  expState.organization.globalExposure = 98;
  expState.countries.find((c) => c.id === 'NA_CORE')!.officialStanding = 40;
  const gsBeforeDissolution = expState.globalStability;
  expState = stepDay(expState, [{ actionType: 'OP_COVERT_PUBLIC', targetCountryId: 'NA_CORE' }]).state;
  assert.equal(expState.status, 'defeat');
  assert.equal(expState.defeatReason, 'ICTA_DISSOLVED_EXPOSURE');
  assert.ok(expState.globalStability > 50 && Math.abs(expState.globalStability - gsBeforeDissolution) < 5);
});

test('REQ-06 & T-07: Gate (>=55) vs Grade separation & 365-day Save/Load exact continuity', () => {
  let lowGateState = createInitialState(DEFAULT_SEED);
  lowGateState.day = 365;
  for (const c of lowGateState.countries) {
    c.hiddenControl = 90;
    c.politicalStability = 50;
    c.economicHealth = 50;
    c.socialStability = 50;
    c.geopoliticalSecurity = 50;
  }
  lowGateState.globalStability = calcGlobalStability(lowGateState.countries, lowGateState.links, []);
  lowGateState.globalDominance = calcGlobalDominance(lowGateState.countries);
  const resLowGate = stepDay(lowGateState).state;
  assert.equal(resLowGate.status, 'defeat');
  assert.equal(resLowGate.defeatReason, 'GATE_FAILED_STABILITY');
  assert.equal(resLowGate.gatePassed, false);
  assert.equal(resLowGate.grade, null);

  let fullRun = createInitialState(DEFAULT_SEED);
  let resumedRun: CampaignState | null = null;
  for (let d = 1; d <= 365; d++) {
    const cmds = balancedPolicy(fullRun);
    if (fullRun.status === 'running') {
      fullRun = stepDay(fullRun, cmds).state;
    }
    if (d === 120) {
      const json = serializeState(fullRun, '2026-12-02T00:00:00.000Z');
      resumedRun = deserializeState(json);
    } else if (resumedRun && resumedRun.status === 'running') {
      const resumedCmds = balancedPolicy(resumedRun);
      resumedRun = stepDay(resumedRun, resumedCmds).state;
    }
  }
  assert.ok(resumedRun !== null);
  assert.equal(resumedRun!.globalStability, fullRun.globalStability);
  assert.equal(resumedRun!.globalDominance, fullRun.globalDominance);
  assert.equal(resumedRun!.organization.officialBudget, fullRun.organization.officialBudget);
  assert.equal(resumedRun!.organization.blackFunds, fullRun.organization.blackFunds);
  assert.equal(resumedRun!.rngState, fullRun.rngState);
  assert.deepEqual(resumedRun!.globalEventSchedule, fullRun.globalEventSchedule);
  assert.deepEqual(resumedRun!.globalEventHistory, fullRun.globalEventHistory);
  assert.equal(resumedRun!.globalEventHistory.length, 5);
});

test('T-06 & T-08 & 10 Integration Scenarios verification', () => {
  const lfSeeds = [11, 22, 33, 44, 20261201];
  for (const seed of lfSeeds) {
    const { finalState } = runCampaign(seed, laissezFairePolicy);
    assert.ok(
      finalState.status === 'defeat' || finalState.globalStability < 40,
      `Laissez-faire seed ${seed} unexpectedly survived cleanly: status=${finalState.status}, GS=${finalState.globalStability}`,
    );
  }

  const officialRes = runCampaign(20261201, officialOnlyPolicy);
  assert.equal(officialRes.finalState.status, 'victory');
  assert.ok(officialRes.finalState.globalDominance < 35);
  assert.equal(officialRes.finalState.grade, 'C');

  const hiddenRes = runCampaign(20261201, hiddenOnlyPolicy);
  assert.equal(hiddenRes.finalState.status, 'defeat');
  assert.equal(hiddenRes.finalState.defeatReason, 'GLOBAL_COLLAPSE_CHRONIC');

  const overreachRes = runCampaign(20261201, covertOverreachPolicy);
  assert.equal(overreachRes.finalState.status, 'defeat');
  assert.ok(overreachRes.finalState.organization.globalExposure >= 85);

  const balSeeds = [20261201, 101, 202];
  let bestBalDom = 0;
  for (const seed of balSeeds) {
    const bal = runCampaign(seed, balancedPolicy).finalState;
    assert.equal(bal.status, 'victory');
    assert.equal(bal.gatePassed, true);
    assert.ok(bal.globalStability >= 65);
    assert.ok(bal.globalDominance > officialRes.finalState.globalDominance + 25);
    assert.ok(bal.grade === 'S' || bal.grade === 'A' || bal.grade === 'B');
    bestBalDom = Math.max(bestBalDom, bal.globalDominance);
  }
  const balRes = runCampaign(20261201, balancedPolicy);
  assert.ok(balRes.finalState.organization.globalExposure < 50);
  assert.ok(bestBalDom >= 48);

  let bfDepleted = createInitialState(DEFAULT_SEED);
  bfDepleted = stepDay(bfDepleted, [{ actionType: 'OP_ELITE_COOPT', targetCountryId: 'MENA_GULF' }]).state;
  assert.equal(bfDepleted.organization.blackFunds, 14);
  for (let d = 0; d < 20; d++) bfDepleted = stepDay(bfDepleted).state;
  assert.ok(bfDepleted.organization.blackFunds >= 32);

  assert.ok(countStrongholds(balRes.finalState.countries) >= 5);
  assert.ok(getExposureTier(balRes.finalState.organization.globalExposure) <= 1);

  let expRecover = createInitialState(DEFAULT_SEED);
  expRecover.organization.globalExposure = 88;
  expRecover.organization.lastCovertGlobalDay = -100;
  for (let d = 1; d <= 90 && expRecover.status === 'running'; d++) {
    const cmds: PlayerCommand[] = [];
    if (
      expRecover.organization.globalExposure >= 35 &&
      expRecover.organization.blackFunds >=
        getCovertActionCost('OP_COVER_UP', expRecover.organization.globalExposure) &&
      expRecover.pendingActions.filter((a) => a.isCovert).length === 0
    ) {
      cmds.push({ actionType: 'OP_COVER_UP', targetCountryId: 'MENA_GULF' });
    }
    const needy = [...expRecover.countries].sort(
      (a, b) => calcCountryStability(a) - calcCountryStability(b),
    )[0];
    if (
      needy &&
      expRecover.pendingActions.filter((a) => !a.isCovert).length === 0 &&
      expRecover.organization.officialBudget >= 40
    ) {
      cmds.push({ actionType: 'OFF_ECONOMIC_LOAN', targetCountryId: needy.id });
    }
    expRecover = stepDay(expRecover, cmds).state;
  }
  assert.ok(getExposureTier(expRecover.organization.globalExposure) <= 1);

  let intelState = createInitialState(DEFAULT_SEED);
  intelState.rngState = 999;
  const balkanBefore = buildCountryView(
    intelState,
    intelState.countries.find((c) => c.id === 'EEU_BALKAN')!,
  );
  assert.equal(balkanBefore.intelTier, 'LOW');
  assert.equal(balkanBefore.earlyWarning, false);
  intelState = stepDay(intelState, [{ actionType: 'OP_INTEL_INFILTRATE', targetCountryId: 'EEU_BALKAN' }]).state;
  intelState = stepDay(intelState).state;
  const balkanRawAfter = intelState.countries.find((c) => c.id === 'EEU_BALKAN')!;
  balkanRawAfter.crisisPressure = 45;
  const balkanAfter = buildCountryView(intelState, balkanRawAfter);
  assert.equal(balkanAfter.intelTier, 'MEDIUM');
  assert.equal(balkanAfter.earlyWarning, true);

  let cascadeState = createInitialState(DEFAULT_SEED);
  const levant = cascadeState.countries.find((c) => c.id === 'MENA_LEVANT')!;
  const gulf = cascadeState.countries.find((c) => c.id === 'MENA_GULF')!;
  levant.economicHealth = 20;
  levant.socialStability = 20;
  levant.geopoliticalSecurity = 20;
  levant.isCrisisOrigin = true;
  gulf.economicHealth = 25;
  gulf.geopoliticalSecurity = 25;
  gulf.isCrisisOrigin = true;
  const easBefore = cascadeState.countries.find((c) => c.id === 'EAS_CORE')!.economicHealth;
  const weuBefore = cascadeState.countries.find((c) => c.id === 'WEU_CORE')!.economicHealth;
  const sasBefore = cascadeState.countries.find((c) => c.id === 'SAS_UNION')!.economicHealth;
  for (let d = 0; d < 10; d++) cascadeState = stepDay(cascadeState).state;
  assert.ok(cascadeState.countries.find((c) => c.id === 'EAS_CORE')!.economicHealth < easBefore);
  assert.ok(cascadeState.countries.find((c) => c.id === 'WEU_CORE')!.economicHealth < weuBefore);
  assert.ok(cascadeState.countries.find((c) => c.id === 'SAS_UNION')!.economicHealth < sasBefore);

  let chronicState = createInitialState(DEFAULT_SEED);
  for (const c of chronicState.countries) {
    c.politicalStability = 32;
    c.economicHealth = 32;
    c.socialStability = 32;
    c.geopoliticalSecurity = 32;
  }
  for (let d = 0; d < 5; d++) chronicState = stepDay(chronicState).state;
  assert.equal(chronicState.status, 'running');
  assert.ok(chronicState.globalStability > 15 && chronicState.globalStability <= 25);
  assert.ok(chronicState.organization.lowStabilityStreakDays >= 1);

  for (const c of chronicState.countries) {
    c.politicalStability = 65;
    c.economicHealth = 65;
    c.socialStability = 65;
    c.geopoliticalSecurity = 65;
  }
  chronicState = stepDay(chronicState).state;
  assert.equal(chronicState.organization.lowStabilityStreakDays, 0);
  assert.equal(chronicState.status, 'running');

  assert.equal(CRISIS_COOLDOWN_DAYS, 21);
});

test('BA-03 (T-08A & T-08B): Official failure scenarios Hidden-Only and Covert-Overreach across multiple seeds', () => {
  const seeds = [20261201, 101, 202, 303, 404];

  // VAL-FAIL-01 (T-08A): Hidden-Only collapses via GLOBAL_COLLAPSE_CHRONIC <= Day 120 under REQ-05
  for (const seed of seeds) {
    const { finalState } = runCampaign(seed, hiddenOnlyPolicy);
    assert.equal(finalState.status, 'defeat');
    assert.equal(finalState.defeatReason, 'GLOBAL_COLLAPSE_CHRONIC');
    assert.ok(finalState.day <= 120, `Expected Hidden-Only collapse <= Day 120, got Day ${finalState.day}`);
  }

  // VAL-FAIL-02 (T-08B): Covert-Overreach enters Exposure >= 85 (Tier 3) and dissolves organization
  for (const seed of seeds) {
    const { finalState } = runCampaign(seed, covertOverreachPolicy);
    assert.equal(finalState.status, 'defeat');
    assert.ok(
      finalState.defeatReason === 'ICTA_DISSOLVED_LEGITIMACY' ||
        finalState.defeatReason === 'ICTA_DISSOLVED_EXPOSURE',
    );
    assert.ok(finalState.organization.globalExposure >= 85);
  }
});

test('T-09: Natural recovery ceiling (NATURAL_RECOVERY_PILLAR_CAP = 75) stops at 75 without eroding >75 pillars', () => {
  assert.equal(NATURAL_RECOVERY_PILLAR_CAP, 75);

  const nearCapState = createInitialState(DEFAULT_SEED);
  const dem = nearCapState.countries.find((c) => c.regimeType === 'Democratic')!;
  dem.politicalStability = 74.9;
  dem.economicHealth = 75;
  dem.socialStability = 75;
  dem.geopoliticalSecurity = 75;
  dem.economicStress = 20;

  let drifted = [dem];
  for (let d = 0; d < 10; d++) {
    drifted = applyInternalDrift(drifted, []);
  }
  assert.equal(drifted[0].politicalStability, 75);

  const aboveCapState = createInitialState(DEFAULT_SEED);
  const naCore = aboveCapState.countries.find((c) => c.id === 'NA_CORE')!;
  naCore.politicalStability = 80;
  naCore.economicHealth = 82;
  naCore.socialStability = 76;
  naCore.geopoliticalSecurity = 78;
  naCore.economicStress = 20;
  const afterAbove = applyInternalDrift([naCore], [])[0];
  assert.equal(afterAbove.politicalStability, 80);
  assert.equal(afterAbove.economicHealth, 82);
  assert.equal(afterAbove.socialStability, 76);
  assert.equal(afterAbove.geopoliticalSecurity, 78);

  const belowCap = {
    ...naCore,
    politicalStability: 60,
    economicHealth: 75,
    socialStability: 75,
    geopoliticalSecurity: 75,
  };
  const afterBelow = applyInternalDrift([belowCap], [])[0];
  assert.equal(afterBelow.politicalStability, 60.25);

  // Control run with events disabled: Official-Only converges into [69.5, 72.5] rather than Phase 1 80.88
  let noEventOfficial = createInitialState(DEFAULT_SEED);
  noEventOfficial.globalEventSchedule = [];
  for (let d = 0; d < 365 && noEventOfficial.status === 'running'; d++) {
    noEventOfficial = stepDay(noEventOfficial, officialOnlyPolicy(noEventOfficial)).state;
  }
  assert.equal(noEventOfficial.status, 'victory');
  assert.ok(noEventOfficial.globalStability >= 69.5 && noEventOfficial.globalStability <= 72.5);

  // With Global Events active: Official-Only still stabilizes comfortably inside [68.0, 74.5]
  const offFinal = runCampaign(DEFAULT_SEED, officialOnlyPolicy).finalState;
  assert.equal(offFinal.status, 'victory');
  assert.ok(offFinal.globalStability >= 68.0 && offFinal.globalStability <= 74.5);
});

test('T-10: Global Event Layer schedule invariants, mitigation, REQ-02 briefing masking, and audit ordering', () => {
  const seeds = [20261201, 101, 202, 303, 404, 505, 606, 707, 808, 909, 1010];

  // 1. Schedule invariants across 11 seeds
  for (const seed of seeds) {
    const s = createInitialState(seed);
    assert.equal(s.globalEventSchedule.length, 5);
    const seenTypes = new Set(s.globalEventSchedule.map((e) => e.type));
    assert.equal(seenTypes.size, GLOBAL_EVENT_TYPES.length);

    for (let i = 0; i < s.globalEventSchedule.length; i++) {
      const slot = s.globalEventSchedule[i];
      const win = GLOBAL_EVENT_WINDOWS[i];
      assert.equal(slot.slotIndex, win.slotIndex);
      assert.ok(slot.triggerDay >= win.minDay && slot.triggerDay <= win.maxDay);
      assert.ok(slot.triggerDay <= GLOBAL_EVENT_LATE_CUTOFF_DAY);
      if (slot.slotIndex === 5) {
        assert.ok(slot.maxTargets <= 4);
      } else {
        assert.ok(slot.maxTargets <= 5);
      }
      if (i > 0) {
        const spacing = slot.triggerDay - s.globalEventSchedule[i - 1].triggerDay;
        assert.ok(spacing >= GLOBAL_EVENT_MIN_SPACING_DAYS);
      }
    }
  }

  // 2. Active modifiers mitigation (0.6x firewall/peacekeeping, 0.7x loan, 0.5x cooldown) & non-interference
  const mitState = createInitialState(DEFAULT_SEED);
  mitState.day = 55;
  for (const c of mitState.countries) {
    c.politicalStability = 75;
    c.economicHealth = 75;
    c.socialStability = 75;
    c.geopoliticalSecurity = 75;
    c.economicStress = 25;
    c.crisisPressure = 0;
    c.crisisCooldownDays = 0;
    c.intelCoverage = c.id === 'NA_CORE' ? 80 : 30;
  }
  mitState.countries.find((c) => c.id === 'WEU_CORE')!.crisisCooldownDays = 10;
  mitState.activeModifiers = [
    { id: 'MOD_FW', countryId: 'NA_CORE', kind: 'TRADE_FIREWALL', remainingDays: 5 },
  ];
  mitState.globalEventSchedule = [
    {
      id: 'GEVT_T',
      slotIndex: 1,
      triggerDay: 55,
      type: 'EVT_TRADE_DISRUPTION',
      maxTargets: 5,
      executed: false,
    },
  ];
  const bfBefore = mitState.organization.blackFunds;
  const budgetBefore = mitState.organization.officialBudget;
  const expBefore = mitState.organization.globalExposure;
  const legBefore = mitState.organization.legitimacy;
  const hiddenBefore = mitState.countries.map((c) => c.hiddenControl);
  const suspBefore = mitState.countries.map((c) => c.localSuspicion);

  const eventBriefings: BriefingEntry[] = [];
  applyScheduledGlobalEvents(mitState, eventBriefings);

  // Strict non-interference on covert/org resources
  assert.equal(mitState.organization.blackFunds, bfBefore);
  assert.equal(mitState.organization.officialBudget, budgetBefore);
  assert.equal(mitState.organization.globalExposure, expBefore);
  assert.equal(mitState.organization.legitimacy, legBefore);
  assert.deepEqual(mitState.countries.map((c) => c.hiddenControl), hiddenBefore);
  assert.deepEqual(mitState.countries.map((c) => c.localSuspicion), suspBefore);

  const specTrade = GLOBAL_EVENT_SPECS.EVT_TRADE_DISRUPTION;
  const naAfter = mitState.countries.find((c) => c.id === 'NA_CORE')!;
  const weuAfter = mitState.countries.find((c) => c.id === 'WEU_CORE')!;
  assert.ok(
    Math.abs(naAfter.economicHealth - (75 + specTrade.dEconomic * EVENT_FIREWALL_MITIGATION)) < 0.001,
  );
  assert.ok(
    Math.abs(weuAfter.crisisPressure - specTrade.dPressure * EVENT_COOLDOWN_PRESSURE_MULT) < 0.001,
  );

  // 3. REQ-02 briefing privacy masking: public hides numbers; classified hides LOW/MEDIUM targets
  const publicBrf = eventBriefings.find((b) => b.channel === 'public')!;
  const classifiedBrf = eventBriefings.find((b) => b.channel === 'classified')!;
  assert.equal(publicBrf.category, 'event');
  assert.ok(!publicBrf.detail.includes('-8.0') && !publicBrf.detail.includes('압력+'));
  assert.ok(classifiedBrf.detail.includes('NA_CORE: E-4.8')); // intelCoverage 80 >= 70 shows exact
  assert.ok(classifiedBrf.detail.includes('WEU_CORE: 충격 관측 (정보 부족')); // intelCoverage 30 < 70 masked

  // Test PEACEKEEPING (0.6x) & ECONOMIC_LOAN (0.7x)
  const pkState = createInitialState(DEFAULT_SEED);
  pkState.day = 180;
  pkState.activeModifiers = [
    { id: 'MOD_PK', countryId: 'NA_CORE', kind: 'PEACEKEEPING', remainingDays: 5 },
  ];
  pkState.globalEventSchedule = [
    {
      id: 'GEVT_PK',
      slotIndex: 3,
      triggerDay: 180,
      type: 'EVT_GEOPOLITICAL_FLASHPOINT',
      maxTargets: 5,
      executed: false,
    },
  ];
  const naGeoBefore = pkState.countries.find((c) => c.id === 'NA_CORE')!.geopoliticalSecurity;
  applyScheduledGlobalEvents(pkState, []);
  const naGeoAfter = pkState.countries.find((c) => c.id === 'NA_CORE')!.geopoliticalSecurity;
  assert.ok(
    Math.abs(
      naGeoBefore - naGeoAfter - Math.abs(GLOBAL_EVENT_SPECS.EVT_GEOPOLITICAL_FLASHPOINT.dGeopolitical * EVENT_PEACEKEEPING_MITIGATION),
    ) < 0.001,
  );

  const loanState = createInitialState(DEFAULT_SEED);
  loanState.day = 115;
  loanState.activeModifiers = [
    { id: 'MOD_LN', countryId: 'WEU_CORE', kind: 'ECONOMIC_LOAN', remainingDays: 5 },
  ];
  loanState.globalEventSchedule = [
    {
      id: 'GEVT_LN',
      slotIndex: 2,
      triggerDay: 115,
      type: 'EVT_DEBT_ENERGY_SHOCK',
      maxTargets: 5,
      executed: false,
    },
  ];
  const weuEconBefore = loanState.countries.find((c) => c.id === 'WEU_CORE')!.economicHealth;
  applyScheduledGlobalEvents(loanState, []);
  const weuEconAfter = loanState.countries.find((c) => c.id === 'WEU_CORE')!.economicHealth;
  assert.ok(
    Math.abs(
      weuEconBefore - weuEconAfter - Math.abs(GLOBAL_EVENT_SPECS.EVT_DEBT_ENERGY_SHOCK.dEconomic * EVENT_LOAN_MITIGATION),
    ) < 0.001,
  );

  // 4. Day 60 audit runs BEFORE Step 4.5 Global Events (no ambush penalty on audit day)
  let auditDayState = createInitialState(DEFAULT_SEED);
  auditDayState.day = 60;
  auditDayState.globalEventSchedule = [
    {
      id: 'GEVT_D60',
      slotIndex: 1,
      triggerDay: 60,
      type: 'EVT_TRADE_DISRUPTION',
      maxTargets: 5,
      executed: false,
    },
  ];
  const gsBeforeD60 = auditDayState.globalStability;
  auditDayState = stepDay(auditDayState).state;
  assert.equal(auditDayState.monthlyAudits.length, 1);
  assert.ok(Math.abs(auditDayState.monthlyAudits[0].globalStability - gsBeforeD60) < 0.5);
  assert.equal(auditDayState.globalEventHistory.length, 1);
  assert.ok(auditDayState.globalStability < gsBeforeD60 - 0.5);
});

test('T-11: OP_ELITE_COOPT = 26 BF unlocks Grade S under optimal play while preserving Balanced Grade A and scandal penalty', () => {
  assert.equal(getCovertActionCost('OP_ELITE_COOPT', 10), 26);
  assert.equal(getCovertActionCost('OP_COVERT_PUBLIC', 10), 25);

  const failState = createInitialState(DEFAULT_SEED);
  failState.rngState = 1; // deterministic failure check via direct 26 BF forfeiture
  failState.organization.blackFunds = 26;
  const afterBuy = stepDay(failState, [{ actionType: 'OP_ELITE_COOPT', targetCountryId: 'NA_CORE' }]).state;
  assert.equal(afterBuy.organization.blackFunds, 0);

  const seeds = [20261201, 101, 202, 303, 404, 505, 606, 707, 808, 909, 1010];
  let balS = 0;
  let balA = 0;
  for (const seed of seeds) {
    const bal = runCampaign(seed, balancedPolicy).finalState;
    assert.equal(bal.status, 'victory');
    if (bal.grade === 'S') balS++;
    if (bal.grade === 'A') balA++;
  }
  assert.equal(balS, 0);
  assert.ok(balA >= 8);

  let optSCount = 0;
  let optPass = 0;
  let sampleSSeed: number | null = null;
  for (const seed of seeds) {
    const res = runCampaign(seed, optSPolicy).finalState;
    if (res.status === 'victory') optPass++;
    if (res.grade === 'S') {
      optSCount++;
      if (sampleSSeed === null) sampleSSeed = seed;
    }
  }
  assert.ok(optPass >= 10, `Expected >= 10/11 Opt-S Gate pass, got ${optPass}`);
  assert.ok(optSCount >= 2, `Expected >= 2 Grade S runs with 26 BF, got ${optSCount}`);

  // Forced mid-game scandal drops a Grade S seed below Grade S
  let scandalState = createInitialState(sampleSSeed!);
  let forcedScandalTriggered = false;
  for (let d = 1; d <= 365 && scandalState.status === 'running'; d++) {
    let cmds = optSPolicy(scandalState);
    if (
      !forcedScandalTriggered &&
      scandalState.day >= 160 &&
      scandalState.organization.blackFunds >= 26 &&
      scandalState.pendingActions.filter((a) => a.isCovert).length <
        scandalState.organization.covertCells
    ) {
      const na = scandalState.countries.find((c) => c.id === 'NA_CORE')!;
      na.localSuspicion = 55;
      na.scandalCooldownDays = 0;
      cmds = [{ actionType: 'OP_ELITE_COOPT', targetCountryId: 'NA_CORE' }];
      forcedScandalTriggered = true;
    }
    scandalState = stepDay(scandalState, cmds).state;
  }
  assert.equal(forcedScandalTriggered, true);
  assert.ok(scandalState.countries.find((c) => c.id === 'NA_CORE')!.scandalCount >= 1);
  assert.notEqual(scandalState.grade, 'S');
});

test('T-12: Save/Load schemaVersion = 2 round-trip, v1 -> v2 migration adapter, and error handling', () => {
  const s = createInitialState(DEFAULT_SEED);
  const v2Json = serializeState(s, '2026-12-02T00:00:00.000Z');
  const parsedV2 = JSON.parse(v2Json) as SavePayload;
  assert.equal(parsedV2.schemaVersion, 2);
  const restoredV2 = deserializeState(v2Json);
  assert.equal(restoredV2.schemaVersion, 2);
  assert.deepEqual(restoredV2.globalEventSchedule, s.globalEventSchedule);

  // Simulated legacy v1 payload at Day 150 (missing globalEventSchedule/globalEventHistory)
  const legacyStateCopy = structuredClone(s) as unknown as Record<string, unknown>;
  legacyStateCopy.schemaVersion = 1;
  legacyStateCopy.day = 150;
  delete legacyStateCopy.globalEventSchedule;
  delete legacyStateCopy.globalEventHistory;

  const v1Json = JSON.stringify({
    schemaVersion: 1,
    savedAt: '2026-12-01T00:00:00.000Z',
    meta: {
      day: 150,
      globalStability: s.globalStability,
      globalDominance: s.globalDominance,
      status: 'running',
    },
    state: legacyStateCopy,
  });

  const migrated = deserializeState(v1Json);
  assert.equal(migrated.schemaVersion, 2);
  assert.equal(migrated.globalEventSchedule.length, 5);
  assert.deepEqual(migrated.globalEventHistory, []);
  for (const slot of migrated.globalEventSchedule) {
    if (slot.triggerDay < 150) {
      assert.equal(slot.executed, true);
    } else {
      assert.equal(slot.executed, false);
    }
  }
  const afterOneTick = stepDay(migrated).state;
  assert.equal(afterOneTick.day, 151);

  assert.throws(() => deserializeState('{"schemaVersion":999,"state":{}}'), SaveFormatError);
  assert.throws(() => deserializeState('not-json'), SaveFormatError);
});

test('Phase 2 11-Seed Statistical Regression Guardrails (PHASE2_VALIDATION_AND_TEST_PLAN §4)', () => {
  const seeds = [20261201, 101, 202, 303, 404, 505, 606, 707, 808, 909, 1010];

  const collectStats = (policy: BotPolicy) => {
    let pass = 0;
    let sCount = 0;
    let aCount = 0;
    let cCount = 0;
    let gsSum = 0;
    let domSum = 0;
    let satSum = 0;
    const finals: CampaignState[] = [];

    for (const seed of seeds) {
      let st = createInitialState(seed);
      let sat = 0;
      for (let d = 0; d < 365 && st.status === 'running'; d++) {
        if (st.organization.officialBudget >= 349.999) sat++;
        st = stepDay(st, policy(st)).state;
      }
      finals.push(st);
      if (st.status === 'victory') pass++;
      if (st.grade === 'S') sCount++;
      if (st.grade === 'A') aCount++;
      if (st.grade === 'C') cCount++;
      gsSum += st.globalStability;
      domSum += st.globalDominance;
      satSum += sat;
    }

    const n = seeds.length;
    return {
      pass,
      sCount,
      aCount,
      cCount,
      gsAvg: gsSum / n,
      domAvg: domSum / n,
      satAvg: satSum / n,
      finals,
    };
  };

  const bal = collectStats(balancedPolicy);
  assert.equal(bal.pass, 11);
  assert.ok(bal.sCount <= 1);
  assert.ok(bal.aCount >= 8);
  assert.ok(bal.gsAvg >= 70.0 && bal.gsAvg <= 75.5);
  assert.ok(bal.domAvg >= 52.0 && bal.domAvg <= 57.5);
  assert.ok(bal.satAvg <= 35);

  const opt = collectStats(optSPolicy);
  assert.ok(opt.pass >= 10);
  assert.ok(opt.sCount >= 2);
  assert.ok(opt.gsAvg >= 63.0);
  assert.ok(opt.satAvg <= 40);

  const off = collectStats(officialOnlyPolicy);
  assert.equal(off.pass, 11);
  assert.equal(off.cCount, 11);
  assert.ok(off.gsAvg >= 69.0 && off.gsAvg <= 74.5);
  assert.ok(off.domAvg >= 13.0 && off.domAvg <= 15.0);
  assert.ok(off.satAvg <= 80);

  const lf = collectStats(laissezFairePolicy);
  assert.equal(lf.pass, 0);
  assert.ok(lf.gsAvg < 25.0);

  const hid = collectStats(hiddenOnlyPolicy);
  assert.equal(hid.pass, 0);
  assert.ok(hid.gsAvg < 25.0);
  for (const f of hid.finals) {
    assert.equal(f.defeatReason, 'GLOBAL_COLLAPSE_CHRONIC');
    assert.ok(f.day <= 120);
  }

  const ovr = collectStats(covertOverreachPolicy);
  assert.equal(ovr.pass, 0);
  assert.ok(ovr.gsAvg >= 65.0);
  for (const f of ovr.finals) {
    assert.ok(f.organization.globalExposure >= 85);
  }
});
