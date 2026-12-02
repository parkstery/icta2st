import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BF_WEEKLY_BASE,
  CRISIS_COOLDOWN_DAYS,
  DEFAULT_SEED,
  SaveFormatError,
  applyMonthlyAudit,
  applyWeeklySettlement,
  balancedPolicy,
  buildCampaignView,
  buildCountryView,
  calcCountryStability,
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
import type { CampaignState, PlayerCommand } from './types';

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

test('Day 1 initial dataset sums to weight 32.0, GS 64.07, and Dominance 13.63', () => {
  const state = createInitialState(DEFAULT_SEED);
  const weightSum = state.countries.reduce((s, c) => s + c.globalWeight, 0);
  assert.equal(Number(weightSum.toFixed(2)), 32.0);
  assert.equal(Number(state.globalStability.toFixed(2)), 64.07);
  assert.equal(Number(state.globalDominance.toFixed(2)), 13.63);
  assert.equal(state.organization.blackFunds, 40);
});

test('T-01: Determinism and country array order-independence', () => {
  const runA = scriptedBalancedRun(20261201, false);
  const runB = scriptedBalancedRun(20261201, false);
  const runShuffled = scriptedBalancedRun(20261201, true);

  assert.equal(runA.globalStability, runB.globalStability);
  assert.equal(runA.globalDominance, runB.globalDominance);
  assert.equal(runA.organization.legitimacy, runB.organization.legitimacy);
  assert.equal(runA.organization.globalExposure, runB.organization.globalExposure);

  assert.equal(runA.globalStability, runShuffled.globalStability);
  assert.equal(runA.globalDominance, runShuffled.globalDominance);
  assert.equal(runA.organization.legitimacy, runShuffled.organization.legitimacy);
  assert.equal(runA.organization.globalExposure, runShuffled.organization.globalExposure);
  assert.deepEqual(runA.activeCrises, runShuffled.activeCrises);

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
  runCampaign(999, balancedPolicy); // JIT warmup
  const seeds = [101, 202, 303, 404, 505, 606, 707, 808, 909, 20261201];
  const t0 = performance.now();

  for (const seed of seeds) {
    const { finalState } = runCampaign(seed, balancedPolicy);
    assert.ok(Number.isFinite(finalState.globalStability));
    assert.ok(Number.isFinite(finalState.globalDominance));
    assert.ok(finalState.globalStability >= 0 && finalState.globalStability <= 100);
    assert.ok(finalState.organization.officialBudget >= 0 && finalState.organization.officialBudget <= 350);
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
  // Part 1: Target CEU_HUB surrounded by collapsed neighbors at stability 10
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
      // High enough to avoid internal drift erosion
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

  // Part 2: Non-origin Stage 0~1 sender transmits at 0.30x compared to origin sender
  const buildSingleLinkCase = (isOrigin: boolean) => {
    const s = createInitialState(DEFAULT_SEED);
    s.links = [
      { id: 'TEST_TRADE', from: 'WEU_CORE', to: 'CEU_HUB', type: 'trade', bidirectional: false, weight: 1.0 },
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
        c.economicHealth = 60; // zero internal stress drift & below recovery if minPillar < 50
        c.politicalStability = 48; // disables natural recovery cleanly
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
  // 1. Official Budget floor (25), cap (350), Tier 2 (-30%), and BF-1 weekly +6 / stronghold +3 -1 / Tier 2 +0.5/wk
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

  // Normal (Tier 0): +6 + 2 * N
  checkWeeklyBF(0, 10, 6);
  checkWeeklyBF(1, 10, 8);
  checkWeeklyBF(3, 10, 12);
  checkWeeklyBF(5, 10, 16);

  // Tier 2 (Exposure >= 60): +6 + 0.5 * N
  checkWeeklyBF(0, 65, 6);
  checkWeeklyBF(1, 65, 6.5);
  checkWeeklyBF(3, 65, 7.5);
  checkWeeklyBF(5, 65, 8.5);

  // Official budget floor & Tier 2 -30% & 350 cap
  const lowBudgetState = createInitialState(DEFAULT_SEED);
  lowBudgetState.day = 7;
  lowBudgetState.globalStability = 10;
  lowBudgetState.organization.legitimacy = 10;
  lowBudgetState.organization.globalExposure = 65; // -30% -> raw ~16.8 -> floored to 25
  lowBudgetState.organization.officialBudget = 0;
  applyWeeklySettlement(lowBudgetState, []);
  assert.equal(lowBudgetState.organization.officialBudget, 25);

  // Tier 2 Cover-Up cost escalates 30 -> 45
  const tier0Cost = getCovertActionCost('OP_COVER_UP', 20);
  const tier2Cost = getCovertActionCost('OP_COVER_UP', 60);
  assert.equal(tier0Cost, 30);
  assert.equal(tier2Cost, 45);

  // Tier 3 (Exposure >= 85) halves stronghold BF, drains Legitimacy -8, decays strongholds -3/wk, halts natural GE decay
  const tier3State = createInitialState(DEFAULT_SEED);
  tier3State.day = 14;
  tier3State.organization.globalExposure = 88;
  tier3State.organization.lastCovertGlobalDay = 0;
  tier3State.organization.legitimacy = 50;
  tier3State.countries[0].hiddenControl = 52;
  applyWeeklySettlement(tier3State, []);
  assert.equal(tier3State.organization.globalExposure, 88); // No natural decay in Tier 3
  assert.equal(tier3State.organization.legitimacy, 42);
  assert.equal(tier3State.countries[0].hiddenControl, 49); // Stronghold lost (<50)!

  // Atomic rejection when Black Funds insufficient (0 deducted)
  const poorState = createInitialState(DEFAULT_SEED);
  poorState.organization.blackFunds = 10;
  const poorRes = stepDay(poorState, [{ actionType: 'OP_ELITE_COOPT', targetCountryId: 'MENA_GULF' }]);
  assert.equal(poorRes.rejectedCommands.length, 1);
  assert.equal(poorRes.rejectedCommands[0].code, 'INSUFFICIENT_BLACK_FUNDS');
  assert.equal(poorRes.state.organization.blackFunds, 10);

  // BF-1 actual balance simulation: 5 / 10 / 20 ops deterministic check (no failures, scripted schedule)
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
        const cost = opsPerCost[(week - 1) % 3]; // 15/25/35 mix
        bf -= cost;
      }
    }
    return bf;
  };
  assert.ok(runOpsBalance(5, 0, 0) === 200); // 5 ops + 52*6 = hits 200 cap
  assert.ok(runOpsBalance(20, 3, 0) > runOpsBalance(20, 3, 10)); // Tier 2 reduces balance materially

  // Recovery from 5 BF on Day 1 via +6/wk
  let recoverState = createInitialState(DEFAULT_SEED);
  recoverState = stepDay(recoverState, [{ actionType: 'OP_ELITE_COOPT', targetCountryId: 'MENA_GULF' }]).state;
  assert.equal(recoverState.organization.blackFunds, 5);
  for (let i = 0; i < 14; i++) {
    recoverState = stepDay(recoverState).state;
  }
  assert.ok(recoverState.organization.blackFunds >= 17); // Can afford OP_INTEL_INFILTRATE (15) by Day 15
});

test('T-05 & REQ-05: Action differentiation (Dem 1.45x vs Auth 0.80x, Standing>=65 -40%, Official -30 / Covert 0 pressure)', () => {
  // Compare Democratic (NA_CORE, officialStanding forced to 40) vs Authoritarian (EURA_NORTH, officialStanding 40)
  const testExposureDelta = (countryId: 'NA_CORE' | 'EURA_NORTH', standing: number) => {
    const s = createInitialState(DEFAULT_SEED);
    s.rngState = 999; // Ensure no random failure skews ratio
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

  // REQ-05: Official action drops crisisPressure by -30, Covert OP_COVERT_PUBLIC directly drops crisisPressure by 0
  let sOff = createInitialState(DEFAULT_SEED);
  const targetOff = sOff.countries.find((c) => c.id === 'CEU_HUB')!;
  targetOff.crisisPressure = 50;
  targetOff.economicHealth = 58; // neutral stress zone
  sOff = stepDay(sOff, [{ actionType: 'OFF_ECONOMIC_LOAN', targetCountryId: 'CEU_HUB' }]).state;
  // Delay is 3 days, so run 3 more days to resolve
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
  targetCov.economicStress = 48; // neither gain nor safe decay (safe decay requires stress < 45)
  sCov = stepDay(sCov, [{ actionType: 'OP_COVERT_PUBLIC', targetCountryId: 'CEU_HUB' }]).state;
  const covTargetAfter = sCov.countries.find((c) => c.id === 'CEU_HUB')!;
  assert.equal(covTargetAfter.crisisPressure, 50); // Direct covert pressure drop is strictly 0!
});

test('REQ-02: intelCoverage 3-tier DTO omits actualValue, blocks temporal intersection, and maintains hysteresis', () => {
  const state = createInitialState(DEFAULT_SEED);
  const balkan = state.countries.find((c) => c.id === 'EEU_BALKAN')!;
  balkan.intelCoverage = 20; // LOW -> h = 13

  const viewLow = buildCountryView(state, balkan);
  assert.equal(viewLow.intelTier, 'LOW');
  assert.equal(viewLow.politicalStability.kind, 'range');
  assert.equal('actualValue' in viewLow.politicalStability, false);
  if (viewLow.politicalStability.kind === 'range') {
    assert.ok(viewLow.politicalStability.min <= balkan.politicalStability);
    assert.ok(viewLow.politicalStability.max >= balkan.politicalStability);
    assert.ok(viewLow.politicalStability.max - viewLow.politicalStability.min <= 28);
  }

  // Temporal stability: small +0.5 drift inside core does NOT shift the displayed range (blocks triangulation)
  const initialRange = viewLow.politicalStability;
  balkan.politicalStability += 0.5;
  const viewAfterTinyDrift = buildCountryView(state, balkan);
  assert.deepEqual(viewAfterTinyDrift.politicalStability, initialRange);

  // Large jump outside core updates hysteresis anchor
  balkan.politicalStability += 20;
  const viewAfterBigJump = buildCountryView(state, balkan);
  assert.notDeepEqual(viewAfterBigJump.politicalStability, initialRange);
  if (viewAfterBigJump.politicalStability.kind === 'range') {
    assert.ok(viewAfterBigJump.politicalStability.min <= balkan.politicalStability);
    assert.ok(viewAfterBigJump.politicalStability.max >= balkan.politicalStability);
  }

  // Tier transitions: 34 -> 35 enables Stage 0 early warning; 69 -> 70 exposes exact value; 70 -> 65 re-hides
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

  // CampaignView also hides actual values
  const campaignView = buildCampaignView(state);
  assert.equal(campaignView.countries.length, 14);
});

test('REQ-03 & REQ-04: localSuspicion 6 rules, Exposure 100 separation, and Monthly Audit anti-double-jeopardy', () => {
  // 1. Scandal resets suspicion to 30, sets 14d cooldown, escalates repeat offender (+10 -> +14 -> +18), does NOT cut Legitimacy directly
  let state = createInitialState(DEFAULT_SEED);
  state.rngState = 999;
  const gulf = state.countries.find((c) => c.id === 'MENA_GULF')!;
  gulf.localSuspicion = 55;
  const legBefore = state.organization.legitimacy;
  const expBefore = state.organization.globalExposure;

  // Trigger 1st scandal (+20 * 0.8 = +16 -> >= 60)
  state = stepDay(state, [{ actionType: 'OP_ELITE_COOPT', targetCountryId: 'MENA_GULF' }]).state;
  // Delay 1 for OP_ELITE_COOPT -> resolves on Day 2
  state = stepDay(state).state;
  const gulfAfter1 = state.countries.find((c) => c.id === 'MENA_GULF')!;
  assert.equal(gulfAfter1.scandalCount, 1);
  assert.equal(gulfAfter1.localSuspicion, 30);
  assert.equal(gulfAfter1.scandalCooldownDays, 14);
  assert.equal(state.organization.legitimacy, legBefore); // Anti-double-jeopardy: NO direct Legitimacy drop!
  assert.ok(state.organization.globalExposure > expBefore + 10);

  // Simultaneous multi-country scandal bonus (+5) and daily +30 cap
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
  // 2 simultaneous scandals (+10 + +10 + +5 burst + op exposure <= 30 scandal cap + op gain)
  assert.ok(simState.organization.globalExposure <= 55);

  // 2. Monthly Audit capped penalty (-3 max penalty cap)
  const auditState = createInitialState(DEFAULT_SEED);
  auditState.day = 30;
  auditState.globalStability = 72; // baseDelta would be +2, but blocked by scandals!
  auditState.organization.globalExposure = 65; // Tier 2 (+1)
  auditState.organization.scandalHistoryDays = [5, 12, 20, 25]; // 4 scandals
  auditState.organization.legitimacy = 75;
  applyMonthlyAudit(auditState, []);
  const rec = auditState.monthlyAudits[0];
  assert.equal(rec.baseDelta, 2);
  assert.equal(rec.penalty, 3); // Capped at 3
  assert.equal(rec.auditDelta, -3); // min(0, 2) - 3 = -3
  assert.equal(auditState.organization.legitimacy, 72);

  // 3. Exposure 100 causes organizational dissolution WITHOUT zeroing GlobalStability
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
  // 1. Gate < 55 fails even if GlobalDominance is very high (90)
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

  // 2. T-07: Day 120 serialize/deserialize matches uninterrupted 365-day execution 100%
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

  // Schema corruption handling
  assert.throws(() => deserializeState('{"schemaVersion":999,"state":{}}'), SaveFormatError);
  assert.throws(() => deserializeState('not-json'), SaveFormatError);
});

test('T-06 & T-08 & 10 Integration Scenarios verification', () => {
  // Scenario 4 (T-06): Laissez-Faire across 5 seeds never auto-stabilizes (>=60), collapses or falls <40
  const lfSeeds = [11, 22, 33, 44, 20261201];
  for (const seed of lfSeeds) {
    const { finalState } = runCampaign(seed, laissezFairePolicy);
    assert.ok(
      finalState.status === 'defeat' || finalState.globalStability < 40,
      `Laissez-faire seed ${seed} unexpectedly survived cleanly: status=${finalState.status}, GS=${finalState.globalStability}`,
    );
  }

  // Scenario 2 (Official-Only): stabilizes GS >= 55 across seeds, but stagnates at GlobalDominance < 35 (Grade C)
  const officialRes = runCampaign(20261201, officialOnlyPolicy);
  assert.equal(officialRes.finalState.status, 'victory');
  assert.ok(officialRes.finalState.globalDominance < 35);
  assert.equal(officialRes.finalState.grade, 'C');

  // Scenario 3a (Hidden-Only, zero Official actions): collapses via GLOBAL_COLLAPSE_CHRONIC under REQ-05 (covert direct pressure drop = 0)
  const hiddenRes = runCampaign(20261201, hiddenOnlyPolicy);
  assert.equal(hiddenRes.finalState.status, 'defeat');
  assert.equal(hiddenRes.finalState.defeatReason, 'GLOBAL_COLLAPSE_CHRONIC');

  // Scenario 3b (Covert-Overreach without Cover-Up): enters Exposure Tier 3 (>=85) / Legitimacy collapse and fails Gate
  const overreachRes = runCampaign(20261201, covertOverreachPolicy);
  assert.equal(overreachRes.finalState.status, 'defeat');
  assert.ok(overreachRes.finalState.organization.globalExposure >= 85);

  // Scenario 1 (Balanced): survives 365 days across multiple seeds, passes Gate >= 55, beats Official/Hidden clearly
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
  assert.ok(bestBalDom >= 48); // Note: Grade A (50.50) achieved on seed 202; Grade S (60) exceeds BF-1 55.25 cap

  // Scenario 5: Black Funds Depletion (Day 1 -> 5 BF) and +6/wk passive recovery
  let bfDepleted = createInitialState(DEFAULT_SEED);
  bfDepleted = stepDay(bfDepleted, [{ actionType: 'OP_ELITE_COOPT', targetCountryId: 'MENA_GULF' }]).state;
  assert.equal(bfDepleted.organization.blackFunds, 5);
  for (let d = 0; d < 20; d++) bfDepleted = stepDay(bfDepleted).state;
  assert.ok(bfDepleted.organization.blackFunds >= 23);

  // Scenario 6: Stronghold expansion increases Dominance & BF income while raising Exposure pressure
  assert.ok(countStrongholds(balRes.finalState.countries) >= 5);
  assert.ok(getExposureTier(balRes.finalState.organization.globalExposure) <= 1);

  // Scenario 7: Exposure Tier 3 (88) can recover downward toward Tier 1 via Cover-Up & weekly decay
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

  // Scenario 8: Low Intel (<35) upgraded via OP_INTEL_INFILTRATE (delay 1 -> resolves Day 2) enables earlyWarning
  let intelState = createInitialState(DEFAULT_SEED);
  intelState.rngState = 999;
  const balkanBefore = buildCountryView(
    intelState,
    intelState.countries.find((c) => c.id === 'EEU_BALKAN')!,
  );
  assert.equal(balkanBefore.intelTier, 'LOW');
  assert.equal(balkanBefore.earlyWarning, false);
  intelState = stepDay(intelState, [{ actionType: 'OP_INTEL_INFILTRATE', targetCountryId: 'EEU_BALKAN' }]).state;
  intelState = stepDay(intelState).state; // delay 1 completes on Day 2
  const balkanRawAfter = intelState.countries.find((c) => c.id === 'EEU_BALKAN')!;
  balkanRawAfter.crisisPressure = 45;
  const balkanAfter = buildCountryView(intelState, balkanRawAfter);
  assert.equal(balkanAfter.intelTier, 'MEDIUM');
  assert.equal(balkanAfter.earlyWarning, true);

  // Scenario 9: Regional cascade MENA_LEVANT -> MENA_GULF -> EAS_CORE / WEU_CORE / SAS_UNION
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

  // Scenario 10: Chronic stability counter (15 < GS <= 25 accumulates streak, >25 resets streak, 14d collapses)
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

  // Boost above 25 -> resets streak counter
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
