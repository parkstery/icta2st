import {
  BF_STAGE2_COVERT_CRISIS_REWARD,
  BF_STRONGHOLD_GROSS,
  BF_STRONGHOLD_TIER2_GROSS,
  BF_STRONGHOLD_UPKEEP,
  BF_WEEKLY_BASE,
  BUDGET_MIN_FLOOR,
  BUDGET_TIER2_PENALTY_MULT,
  COVERT_ACTION_SPECS,
  EXPOSURE_TIER1_LEGITIMACY_DRAIN,
  EXPOSURE_TIER1_MIN,
  EXPOSURE_TIER2_LEGITIMACY_DRAIN,
  EXPOSURE_TIER2_MIN,
  EXPOSURE_TIER3_LEGITIMACY_DRAIN,
  EXPOSURE_TIER3_MIN,
  EXPOSURE_TIER3_STRONGHOLD_DECAY,
  EXPOSURE_WEEKLY_DECAY,
  INTERVENTION_PRESSURE_DROP_OFFICIAL,
  LOCAL_SCANDAL_DAILY_EXPOSURE_CAP,
  LOCAL_SCANDAL_SIMULTANEOUS_BONUS,
  LOCAL_SUSPICION_POST_SCANDAL_RESET,
  LOCAL_SUSPICION_SCANDAL_COOLDOWN_DAYS,
  LOCAL_SUSPICION_SCANDAL_THRESHOLD,
  LOCAL_SUSPICION_WEEKLY_DECAY,
  MAX_BLACK_FUNDS,
  MAX_OFFICIAL_BUDGET,
  OFFICIAL_ACTION_SPECS,
  OFFICIAL_CONCEALMENT_MULT,
  OFFICIAL_CONCEALMENT_STANDING_THRESHOLD,
  REGIME_EXPOSURE_MULT,
  clamp,
  isCovertAction,
} from './constants';
import { countStrongholds, getExposureTier } from './metrics';
import { nextRandom } from './rng';
import type {
  ActionType,
  BriefingEntry,
  CampaignState,
  CommandRejection,
  Country,
  CovertActionType,
  OfficialActionType,
  PendingAction,
  PlayerCommand,
} from './types';

export function getOfficialActionCost(
  actionType: OfficialActionType,
  target: Country,
  globalExposure: number,
): number {
  const base = OFFICIAL_ACTION_SPECS[actionType].baseCost;
  const tier = getExposureTier(globalExposure);
  const tierMult = tier >= 3 ? 1.5 : tier >= 1 ? 1.2 : 1.0;
  const sovMult = target.sovereigntySensitivity > 1.2 ? 1.2 : 1.0;
  return Math.round(base * tierMult * sovMult);
}

export function getCovertActionCost(
  actionType: CovertActionType,
  globalExposure: number,
): number {
  const base = COVERT_ACTION_SPECS[actionType].baseCost;
  if (actionType === 'OP_COVER_UP' && globalExposure >= EXPOSURE_TIER2_MIN) {
    return Math.round(base * 1.5); // 30 -> 45 in Tier 2+
  }
  return base;
}

export function getActionCost(
  actionType: ActionType,
  target: Country,
  globalExposure: number,
): number {
  if (isCovertAction(actionType)) {
    return getCovertActionCost(actionType, globalExposure);
  }
  return getOfficialActionCost(actionType, target, globalExposure);
}

export function calcCovertMultipliers(target: Country): {
  exposureMult: number;
  concealmentMult: number;
  combinedMult: number;
} {
  const exposureMult = REGIME_EXPOSURE_MULT[target.regimeType];
  const concealmentMult =
    target.officialStanding >= OFFICIAL_CONCEALMENT_STANDING_THRESHOLD
      ? OFFICIAL_CONCEALMENT_MULT
      : 1.0;
  return {
    exposureMult,
    concealmentMult,
    combinedMult: exposureMult * concealmentMult,
  };
}

function nextId(state: CampaignState, prefix: string): string {
  const seq = state.nextEntitySeq;
  state.nextEntitySeq += 1;
  return `${prefix}_${seq}`;
}

/**
 * Step 1: Validate and register player commands atomically.
 */
export function registerPlayerCommands(
  state: CampaignState,
  commands: readonly PlayerCommand[],
): { rejected: CommandRejection[] } {
  if (commands.length === 0) {
    return { rejected: [] };
  }
  const rejected: CommandRejection[] = [];
  const countryMap = new Map<string, Country>();
  for (let i = 0; i < state.countries.length; i++) {
    countryMap.set(state.countries[i].id, state.countries[i]);
  }

  for (const cmd of commands) {
    if (state.status !== 'running') {
      rejected.push({
        command: cmd,
        code: 'CAMPAIGN_ENDED',
        message: 'Campaign has already ended.',
      });
      continue;
    }

    const target = countryMap.get(cmd.targetCountryId);
    if (!target) {
      rejected.push({
        command: cmd,
        code: 'INVALID_COUNTRY',
        message: `Unknown country: ${cmd.targetCountryId}`,
      });
      continue;
    }

    const actionType = cmd.actionType;
    const cost = getActionCost(actionType, target, state.organization.globalExposure);

    if (isCovertAction(actionType)) {
      const usedCovert = state.pendingActions.filter((a) => a.isCovert).length;
      if (usedCovert >= state.organization.covertCells) {
        rejected.push({
          command: cmd,
          code: 'NO_COVERT_CAPACITY',
          message: 'No covert cell capacity available.',
        });
        continue;
      }

      if (state.organization.blackFunds < cost) {
        rejected.push({
          command: cmd,
          code: 'INSUFFICIENT_BLACK_FUNDS',
          message: `Requires ${cost} Black Funds (have ${state.organization.blackFunds}).`,
        });
        continue;
      }

      if (cmd.actionType === 'OP_BLACK_SEAL') {
        const hasCrisis = state.activeCrises.some((c) => c.countryId === target.id);
        if (!hasCrisis) {
          rejected.push({
            command: cmd,
            code: 'NO_ACTIVE_CRISIS_FOR_BLACK_SEAL',
            message: 'Black Seal requires an active Stage 1+ crisis in target country.',
          });
          continue;
        }
      }

      state.organization.blackFunds = clamp(state.organization.blackFunds - cost, 0, MAX_BLACK_FUNDS);
      const pending: PendingAction = {
        id: nextId(state, 'ACT'),
        actionType,
        targetCountryId: cmd.targetCountryId,
        remainingDelay: COVERT_ACTION_SPECS[actionType].delay,
        submittedDay: state.day,
        costPaid: cost,
        isCovert: true,
      };
      state.pendingActions.push(pending);
    } else {
      const usedDiplomatic = state.pendingActions.filter((a) => !a.isCovert).length;
      if (usedDiplomatic >= state.organization.diplomaticCapacity) {
        rejected.push({
          command: cmd,
          code: 'NO_DIPLOMATIC_CAPACITY',
          message: 'No diplomatic slot available.',
        });
        continue;
      }

      if (state.organization.officialBudget < cost) {
        rejected.push({
          command: cmd,
          code: 'INSUFFICIENT_BUDGET',
          message: `Requires ${cost} Official Budget (have ${state.organization.officialBudget}).`,
        });
        continue;
      }

      // Authoritarian sovereignty block for peacekeeping if neither covertly co-opted nor high official standing
      if (
        cmd.actionType === 'OFF_PEACEKEEPING' &&
        target.regimeType === 'Authoritarian' &&
        target.sovereigntySensitivity >= 1.3 &&
        target.hiddenControl < 30 &&
        target.officialStanding < 50
      ) {
        rejected.push({
          command: cmd,
          code: 'SOVEREIGNTY_REFUSAL',
          message: `${target.name} rejected official peacekeeping due to sovereignty resistance.`,
        });
        continue;
      }

      state.organization.officialBudget = clamp(
        state.organization.officialBudget - cost,
        0,
        MAX_OFFICIAL_BUDGET,
      );
      const pending: PendingAction = {
        id: nextId(state, 'ACT'),
        actionType,
        targetCountryId: cmd.targetCountryId,
        remainingDelay: OFFICIAL_ACTION_SPECS[actionType].delay,
        submittedDay: state.day,
        costPaid: cost,
        isCovert: false,
      };
      state.pendingActions.push(pending);
    }
  }

  return { rejected };
}

function triggerScandalIfThresholdReached(
  state: CampaignState,
  target: Country,
  eventsToday: BriefingEntry[],
  scandalExposureState: { appliedToday: number; triggeredCountToday: number },
): void {
  if (
    target.localSuspicion < LOCAL_SUSPICION_SCANDAL_THRESHOLD ||
    target.scandalCooldownDays > 0
  ) {
    return;
  }

  target.scandalCount += 1;
  target.lastScandalDay = state.day;
  target.localSuspicion = LOCAL_SUSPICION_POST_SCANDAL_RESET;
  target.scandalCooldownDays = LOCAL_SUSPICION_SCANDAL_COOLDOWN_DAYS;

  // Repeat offender escalation: 1st +10, 2nd +14, 3rd+ +18
  const baseExposureJump =
    target.scandalCount === 1 ? 10 : target.scandalCount === 2 ? 14 : 18;

  // Simultaneous multi-country detection bonus (+5 once within 7d window if 2+ countries)
  const recentOtherScandals = state.organization.scandalHistoryDays.filter(
    (d) => state.day - d <= 6,
  ).length;
  let burstBonus = 0;
  if (recentOtherScandals >= 1 && state.organization.lastBurstBonusDay < state.day - 6) {
    burstBonus = LOCAL_SCANDAL_SIMULTANEOUS_BONUS;
    state.organization.lastBurstBonusDay = state.day;
  }
  state.organization.scandalHistoryDays.push(state.day);

  const rawExposureDelta = baseExposureJump + burstBonus;
  const remainingCap = Math.max(
    0,
    LOCAL_SCANDAL_DAILY_EXPOSURE_CAP - scandalExposureState.appliedToday,
  );
  const cappedExposureDelta = Math.min(rawExposureDelta, remainingCap);
  scandalExposureState.appliedToday += cappedExposureDelta;
  scandalExposureState.triggeredCountToday += 1;

  state.organization.globalExposure = clamp(
    state.organization.globalExposure + cappedExposureDelta,
    0,
    100,
  );

  // Country penalties (NO direct global Legitimacy penalty here — anti-double-jeopardy)
  const standingPenalty = target.scandalCount >= 2 ? 20 : 15;
  target.officialStanding = clamp(target.officialStanding - standingPenalty, 0, 100);
  target.hiddenControl = clamp(target.hiddenControl - 12, 0, 100);
  target.politicalStability = clamp(target.politicalStability - 6, 0, 100);
  if (target.scandalCount >= 2) {
    target.sovereigntySensitivity = Number((target.sovereigntySensitivity + 0.1).toFixed(2));
  }

  const publicMsg: BriefingEntry = {
    id: nextId(state, 'BRF'),
    day: state.day,
    channel: 'public',
    category: 'scandal',
    countryId: target.id,
    title: `${target.name} 외교·정보 스캔들 보도`,
    detail: `현지 언론이 ICTA 비공식 접촉 의혹을 보도하며 정부 신뢰가 흔들렸습니다.`,
  };
  const secretMsg: BriefingEntry = {
    id: nextId(state, 'BRF'),
    day: state.day,
    channel: 'classified',
    category: 'scandal',
    countryId: target.id,
    title: `[LOCAL_SCANDAL #${target.scandalCount}] ${target.id} 현지 발각`,
    detail: `Global Exposure +${cappedExposureDelta.toFixed(1)}, OfficialStanding -${standingPenalty}, HiddenControl -12, localSuspicion 30 리셋(14일 쿨다운).`,
  };
  eventsToday.push(publicMsg, secretMsg);
}

/**
 * Step 2: Resolve due official & covert actions.
 */
export function resolvePendingActions(
  state: CampaignState,
  eventsToday: BriefingEntry[],
): void {
  if (state.pendingActions.length === 0) {
    return;
  }
  const countryMap = new Map<string, Country>();
  for (let i = 0; i < state.countries.length; i++) {
    countryMap.set(state.countries[i].id, state.countries[i]);
  }
  const remainingActions: PendingAction[] = [];
  const scandalExposureState = { appliedToday: 0, triggeredCountToday: 0 };

  // Sort deterministically by submission order (action id / array order)
  for (const action of state.pendingActions) {
    if (action.submittedDay < state.day && action.remainingDelay > 0) {
      action.remainingDelay -= 1;
    }

    if (action.remainingDelay > 0) {
      remainingActions.push(action);
      continue;
    }

    const target = countryMap.get(action.targetCountryId);
    if (!target) continue;

    if (!action.isCovert) {
      const offType = action.actionType as OfficialActionType;
      const spec = OFFICIAL_ACTION_SPECS[offType];
      // Synergy bonus if hiddenControl >= 50 (+35%), leakage if politicalStability < 25 & hidden < 50 (0.5x)
      const effMult =
        target.hiddenControl >= 50 ? 1.35 : target.politicalStability < 25 ? 0.5 : 1.0;

      if (offType === 'OFF_ECONOMIC_LOAN') {
        target.economicHealth = clamp(target.economicHealth + 14 * effMult, 0, 100);
        target.economicStress = clamp(target.economicStress - 16 * effMult, 0, 100);
        target.officialStanding = clamp(target.officialStanding + 8, 0, 100);
        state.organization.legitimacy = clamp(state.organization.legitimacy + 2, 0, 100);
        target.crisisPressure = clamp(
          target.crisisPressure + INTERVENTION_PRESSURE_DROP_OFFICIAL,
          0,
          100,
        );
      } else if (offType === 'OFF_PEACEKEEPING') {
        target.socialStability = clamp(target.socialStability + 10 * effMult, 0, 100);
        target.geopoliticalSecurity = clamp(target.geopoliticalSecurity + 12 * effMult, 0, 100);
        target.officialStanding = clamp(target.officialStanding + 5, 0, 100);
        state.organization.legitimacy = clamp(state.organization.legitimacy + 1.5, 0, 100);
        target.crisisPressure = clamp(
          target.crisisPressure + INTERVENTION_PRESSURE_DROP_OFFICIAL,
          0,
          100,
        );
      } else if (offType === 'OFF_TRADE_FIREWALL') {
        target.economicHealth = clamp(target.economicHealth + 4 * effMult, 0, 100);
        target.officialStanding = clamp(target.officialStanding + 4, 0, 100);
        target.crisisPressure = clamp(
          target.crisisPressure + INTERVENTION_PRESSURE_DROP_OFFICIAL,
          0,
          100,
        );
      } else if (offType === 'OFF_SANCTIONS') {
        target.economicHealth = clamp(target.economicHealth - 18, 0, 100);
        target.geopoliticalSecurity = clamp(target.geopoliticalSecurity - 6, 0, 100);
        target.officialStanding = clamp(target.officialStanding - 12, 0, 100);
        state.organization.legitimacy = clamp(state.organization.legitimacy + 1, 0, 100);
        target.crisisPressure = clamp(
          target.crisisPressure + INTERVENTION_PRESSURE_DROP_OFFICIAL,
          0,
          100,
        );
      }

      const modKind =
        offType === 'OFF_ECONOMIC_LOAN'
          ? 'ECONOMIC_LOAN'
          : offType === 'OFF_PEACEKEEPING'
            ? 'PEACEKEEPING'
            : offType === 'OFF_TRADE_FIREWALL'
              ? 'TRADE_FIREWALL'
              : 'SANCTIONS';

      state.activeModifiers.push({
        id: nextId(state, 'MOD'),
        countryId: target.id,
        kind: modKind,
        remainingDays: spec.duration,
      });

      eventsToday.push(
        {
          id: nextId(state, 'BRF'),
          day: state.day,
          channel: 'public',
          category: 'action',
          countryId: target.id,
          title: `${target.name} 공식 ICTA 집행 완료 (${offType})`,
          detail: `공식 조치 이행으로 위기 압력이 ${INTERVENTION_PRESSURE_DROP_OFFICIAL} 완화되었습니다.`,
        },
        {
          id: nextId(state, 'BRF'),
          day: state.day,
          channel: 'classified',
          category: 'action',
          countryId: target.id,
          title: `공식 작전 완료: ${offType} (${target.id})`,
          detail: `효율 배율 ${effMult.toFixed(2)}x 적용 완료.`,
        },
      );
      continue;
    }

    // Covert action resolution
    const covType = action.actionType as CovertActionType;
    const spec = COVERT_ACTION_SPECS[covType];
    state.organization.lastCovertGlobalDay = state.day;
    target.lastCovertDay = state.day;

    const { combinedMult } = calcCovertMultipliers(target);
    const tier = getExposureTier(state.organization.globalExposure);

    // Deterministic failure roll: higher suspicion & exposure increase risk, intel >= 70 & standing >= 65 reduce it
    let failChance =
      spec.baseFailChance *
      (1 + target.localSuspicion / 100) *
      (tier >= 2 ? 1.5 : 1.0) *
      (target.intelCoverage >= 70 ? 0.7 : 1.0) *
      (target.officialStanding >= OFFICIAL_CONCEALMENT_STANDING_THRESHOLD ? 0.6 : 1.0);
    failChance = clamp(failChance, 0.01, 0.45);

    const roll = nextRandom(state.rngState);
    state.rngState = roll.nextState;

    if (roll.value < failChance) {
      // Operational failure: upfront BF forfeited (0 refund), suspicion +15, exposure +5
      target.localSuspicion = clamp(target.localSuspicion + 15, 0, 100);
      state.organization.globalExposure = clamp(state.organization.globalExposure + 5, 0, 100);
      eventsToday.push({
        id: nextId(state, 'BRF'),
        day: state.day,
        channel: 'classified',
        category: 'action',
        countryId: target.id,
        title: `비밀 작전 발각 실패: ${covType} (${target.id})`,
        detail: `선차감 자금 ${action.costPaid} BF 몰수, localSuspicion +15, Global Exposure +5.`,
      });
      triggerScandalIfThresholdReached(state, target, eventsToday, scandalExposureState);
      continue;
    }

    if (covType === 'OP_COVER_UP') {
      target.localSuspicion = clamp(target.localSuspicion + spec.baseSuspicion, 0, 100);
      state.organization.globalExposure = clamp(
        state.organization.globalExposure + spec.baseExposure,
        0,
        100,
      );
      eventsToday.push({
        id: nextId(state, 'BRF'),
        day: state.day,
        channel: 'classified',
        category: 'action',
        countryId: target.id,
        title: `역정보·커버업 성공 (${target.id})`,
        detail: `localSuspicion -22, Global Exposure -10.`,
      });
      continue;
    }

    // Apply suspicion & exposure gains (combinedMult applies regime * official concealment)
    const dSuspicion = spec.baseSuspicion * combinedMult;
    const dExposure = spec.baseExposure * combinedMult;
    target.localSuspicion = clamp(target.localSuspicion + dSuspicion, 0, 100);
    state.organization.globalExposure = clamp(state.organization.globalExposure + dExposure, 0, 100);

    // Note: REQ-05 APPROVED -> Covert actions NEVER directly subtract crisisPressure (0)
    if (covType === 'OP_INTEL_INFILTRATE') {
      target.intelCoverage = clamp(target.intelCoverage + 35, 0, 100);
    } else if (covType === 'OP_COVERT_PUBLIC') {
      target.socialStability = clamp(target.socialStability + 14, 0, 100);
      target.hiddenControl = clamp(target.hiddenControl + 14, 0, 100);
    } else if (covType === 'OP_ELITE_COOPT') {
      target.hiddenControl = clamp(target.hiddenControl + 20, 0, 100);
      target.politicalStability = clamp(target.politicalStability + 4, 0, 100);
    } else if (covType === 'OP_BLACK_SEAL') {
      target.socialStability = clamp(target.socialStability + 8, 0, 100);
      target.politicalStability = clamp(target.politicalStability + 6, 0, 100);
      target.economicHealth = clamp(target.economicHealth - 6, 0, 100);

      // Terminate active crises in country; Stage 2+ yields +10 BF special reward
      let hadStage2Plus = false;
      state.activeCrises = state.activeCrises.filter((crisis) => {
        if (crisis.countryId === target.id) {
          if (crisis.stage >= 2) hadStage2Plus = true;
          return false;
        }
        return true;
      });
      target.crisisPressure = 0;
      target.triggerBreachDays = 0;
      target.crisisCooldownDays = 21;
      target.isCrisisOrigin = false;

      if (hadStage2Plus) {
        state.organization.blackFunds = clamp(
          state.organization.blackFunds + BF_STAGE2_COVERT_CRISIS_REWARD,
          0,
          MAX_BLACK_FUNDS,
        );
      }
    }

    eventsToday.push(
      {
        id: nextId(state, 'BRF'),
        day: state.day,
        channel: 'public',
        category: 'action',
        countryId: target.id,
        title: `${target.name} 내 정세 급변 보도`,
        detail: `현지 정국 및 사회 동향에 예기치 못한 조율 움직임이 관측되었습니다.`,
      },
      {
        id: nextId(state, 'BRF'),
        day: state.day,
        channel: 'classified',
        category: 'action',
        countryId: target.id,
        title: `비밀 작전 성공: ${covType} (${target.id})`,
        detail: `Suspicion +${dSuspicion.toFixed(1)}, Exposure +${dExposure.toFixed(1)} (직접 압력 감소 0).`,
      },
    );

    triggerScandalIfThresholdReached(state, target, eventsToday, scandalExposureState);
  }

  state.pendingActions = remainingActions;
}

/**
 * Step 3: Weekly settlement (day % 7 === 0).
 * Implements Official Budget, Black Funds BF-1, Exposure decay/Blowback, and localSuspicion decay.
 */
export function applyWeeklySettlement(
  state: CampaignState,
  eventsToday: BriefingEntry[],
): void {
  if (state.day % 7 !== 0) return;

  const org = state.organization;
  const exposureTier = getExposureTier(org.globalExposure);

  // 1. Official Budget weekly income
  const tierBudgetMult = org.globalExposure >= EXPOSURE_TIER2_MIN ? BUDGET_TIER2_PENALTY_MULT : 1.0;
  const rawWeeklyBudget =
    (18 + 0.35 * state.globalStability + 0.25 * org.legitimacy) * tierBudgetMult;
  const weeklyBudget = org.legitimacy > 0 ? Math.max(BUDGET_MIN_FLOOR, rawWeeklyBudget) : 0;
  org.officialBudget = clamp(org.officialBudget + weeklyBudget, 0, MAX_OFFICIAL_BUDGET);

  // 2. Black Funds BF-1 weekly settlement
  const strongholds = countStrongholds(state.countries);
  const grossPerStronghold =
    org.globalExposure >= EXPOSURE_TIER2_MIN ? BF_STRONGHOLD_TIER2_GROSS : BF_STRONGHOLD_GROSS;
  const netBlackIncome =
    BF_WEEKLY_BASE + strongholds * (grossPerStronghold - BF_STRONGHOLD_UPKEEP);
  org.blackFunds = clamp(org.blackFunds + netBlackIncome, 0, MAX_BLACK_FUNDS);

  // 3. Global Exposure weekly natural decay (0 covert ops globally in last 7d & GE < 85)
  const usedCovertLast7Days = state.day - org.lastCovertGlobalDay < 7;
  if (!usedCovertLast7Days && org.globalExposure < EXPOSURE_TIER3_MIN) {
    org.globalExposure = clamp(org.globalExposure - EXPOSURE_WEEKLY_DECAY, 0, 100);
  }

  // 4. LocalSuspicion weekly decay per country (no covert ops or scandal in last 7d)
  for (const country of state.countries) {
    const idle7d =
      state.day - country.lastCovertDay >= 7 && state.day - country.lastScandalDay >= 7;
    if (idle7d && country.localSuspicion > 0) {
      country.localSuspicion = clamp(
        country.localSuspicion - LOCAL_SUSPICION_WEEKLY_DECAY,
        0,
        100,
      );
    }
  }

  // 5. Exposure Blowback Tier weekly penalties
  if (exposureTier === 1) {
    org.legitimacy = clamp(org.legitimacy - EXPOSURE_TIER1_LEGITIMACY_DRAIN, 0, 100);
  } else if (exposureTier === 2) {
    org.legitimacy = clamp(org.legitimacy - EXPOSURE_TIER2_LEGITIMACY_DRAIN, 0, 100);
  } else if (exposureTier >= 3) {
    org.legitimacy = clamp(org.legitimacy - EXPOSURE_TIER3_LEGITIMACY_DRAIN, 0, 100);
    for (const country of state.countries) {
      if (country.hiddenControl >= 50) {
        country.hiddenControl = clamp(
          country.hiddenControl - EXPOSURE_TIER3_STRONGHOLD_DECAY,
          0,
          100,
        );
      }
    }
  }

  // 6. Dynamic capacity adjustments
  org.diplomaticCapacity = org.legitimacy > 75 ? 4 : org.legitimacy < 35 ? 2 : 3;
  org.covertCells = countStrongholds(state.countries) >= 3 ? 3 : 2;

  eventsToday.push({
    id: nextId(state, 'BRF'),
    day: state.day,
    channel: 'classified',
    category: 'action',
    title: `주간 정산 (Day ${state.day})`,
    detail: `공식 예산 +${weeklyBudget.toFixed(1)}, 비밀 자금 ${netBlackIncome >= 0 ? '+' : ''}${netBlackIncome.toFixed(1)} (거점 ${strongholds}개), 노출 Tier ${exposureTier}.`,
  });
}
