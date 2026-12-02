import { createInitialCountries, createInitialLinks } from '../data/countries';
import {
  BASE_COVERT_CELLS,
  BASE_DIPLOMATIC_CAPACITY,
  DEFAULT_SEED,
  INITIAL_BLACK_FUNDS,
  INITIAL_GLOBAL_EXPOSURE,
  INITIAL_LEGITIMACY,
  INITIAL_OFFICIAL_BUDGET,
  SAVE_SCHEMA_VERSION,
} from './constants';
import { updateCrises } from './crisis';
import { applyWeeklySettlement, registerPlayerCommands, resolvePendingActions } from './influence';
import { calcGlobalDominance, calcGlobalStability } from './metrics';
import { applyCrossBorderContagion, applyInternalDrift } from './politicsEconomy';
import { applyMonthlyAudit, evaluateCampaignEndConditions } from './victory';
import type {
  BriefingEntry,
  CampaignState,
  DayResult,
  PlayerCommand,
} from './types';

function cloneStateForTick(prev: CampaignState): CampaignState {
  const countries = new Array(prev.countries.length);
  for (let i = 0; i < prev.countries.length; i++) {
    countries[i] = { ...prev.countries[i] };
  }
  return {
    ...prev,
    countries,
    links: prev.links, // immutable topological graph
    activeCrises: prev.activeCrises.map((c) => ({ ...c })),
    pendingActions: prev.pendingActions.map((a) => ({ ...a })),
    activeModifiers: prev.activeModifiers.map((m) => ({ ...m })),
    organization: {
      ...prev.organization,
      scandalHistoryDays: [...prev.organization.scandalHistoryDays],
    },
    intelProjections: prev.intelProjections, // only updated in buildCountryView projection
    monthlyAudits: prev.monthlyAudits, // copy-on-write on Day % 30
    briefings: prev.briefings,
    endReport: prev.endReport ? { ...prev.endReport } : null,
  };
}

export function createInitialState(seed = DEFAULT_SEED): CampaignState {
  const countries = createInitialCountries();
  const links = createInitialLinks();
  const globalStability = calcGlobalStability(countries, links, []);
  const globalDominance = calcGlobalDominance(countries);

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    day: 1,
    seed: seed >>> 0,
    rngState: seed >>> 0,
    status: 'running',
    defeatReason: null,
    gatePassed: null,
    grade: null,
    globalStability,
    globalDominance,
    countries,
    links,
    activeCrises: [],
    pendingActions: [],
    activeModifiers: [],
    organization: {
      officialBudget: INITIAL_OFFICIAL_BUDGET,
      blackFunds: INITIAL_BLACK_FUNDS,
      legitimacy: INITIAL_LEGITIMACY,
      globalExposure: INITIAL_GLOBAL_EXPOSURE,
      diplomaticCapacity: BASE_DIPLOMATIC_CAPACITY,
      covertCells: BASE_COVERT_CELLS,
      lowStabilityStreakDays: 0,
      lastCovertGlobalDay: -999,
      scandalHistoryDays: [],
      lastBurstBonusDay: -999,
    },
    intelProjections: {},
    monthlyAudits: [],
    briefings: [],
    nextEntitySeq: 1,
    endReport: null,
  };
}

/**
 * Deterministic 9-stage daily simulation tick:
 * 1. [Input]   Validate & register player commands (atomic)
 * 2. [Resolve] Resolve due official/covert actions & localSuspicion/scandals
 * 3. [Weekly]  (day % 7 === 0) Budget, BF-1, Exposure decay/Blowback, localSuspicion decay
 * 4. [Monthly] (day % 30 === 0) Monthly board audit
 * 5. [Drift]   Internal causal drift & natural recovery from prevCountries snapshot
 * 6. [Cascade] Double-buffered 5-link cross-border contagion with Daily Cap
 * 7. [Crisis]  Pressure update, Stage 0-3 outbreak/escalation/resolution, collapse stronghold loss
 * 8. [Metrics] Recompute GlobalStability & GlobalDominance
 * 9. [EndCheck] Defeat conditions & Day 365 Gate/Grade check, then advance day if still running
 */
export function stepDay(
  prevState: CampaignState,
  playerCommands: readonly PlayerCommand[] = [],
): DayResult {
  const next = cloneStateForTick(prevState);
  const eventsToday: BriefingEntry[] = [];

  if (next.status !== 'running') {
    const { rejected } = registerPlayerCommands(next, playerCommands);
    return {
      state: next,
      rejectedCommands: rejected,
      eventsToday,
    };
  }

  // Tick down active modifiers and country cooldowns at start of day
  next.activeModifiers = next.activeModifiers
    .map((m) => ({ ...m, remainingDays: m.remainingDays - 1 }))
    .filter((m) => m.remainingDays > 0);

  for (const country of next.countries) {
    if (country.crisisCooldownDays > 0) {
      country.crisisCooldownDays -= 1;
    }
    if (country.scandalCooldownDays > 0) {
      country.scandalCooldownDays -= 1;
    }
  }

  // 1. [Input]
  const { rejected: rejectedCommands } = registerPlayerCommands(next, playerCommands);

  // 2. [Resolve]
  resolvePendingActions(next, eventsToday);

  // 3. [Weekly]
  applyWeeklySettlement(next, eventsToday);

  // 4. [Monthly]
  applyMonthlyAudit(next, eventsToday);

  // Snapshot countries after actions/settlements so Step 5 & Step 6 are order-independent
  const preDriftSnapshot = next.countries.map((c) => ({ ...c }));

  // 5. [Drift]
  const driftedCountries = applyInternalDrift(preDriftSnapshot, next.activeCrises);

  // 6. [Cascade]
  const contagionResult = applyCrossBorderContagion(
    preDriftSnapshot,
    driftedCountries,
    next.links,
    next.activeCrises,
    next.activeModifiers,
  );
  next.countries = contagionResult.countries;

  // 7. [Crisis]
  updateCrises(next, contagionResult.tensionExposedCountries, eventsToday);

  // 8. [Metrics]
  next.globalStability = calcGlobalStability(next.countries, next.links, next.activeCrises);
  next.globalDominance = calcGlobalDominance(next.countries);

  // 9. [EndCheck]
  evaluateCampaignEndConditions(next, eventsToday);

  // Keep bounded briefing log while appending today's events
  if (eventsToday.length > 0) {
    const combined = [...next.briefings, ...eventsToday];
    next.briefings = combined.length > 400 ? combined.slice(-400) : combined;
  }

  if (next.status === 'running') {
    next.day += 1;
  }

  return {
    state: next,
    rejectedCommands,
    eventsToday,
  };
}

export type BotPolicy = (state: CampaignState) => PlayerCommand[];

export function runCampaign(
  seed = DEFAULT_SEED,
  policy: BotPolicy = () => [],
  maxDays = 365,
): {
  finalState: CampaignState;
  snapshots: Map<number, CampaignState>;
  allRejections: Array<{ day: number; rejections: DayResult['rejectedCommands'] }>;
} {
  let state = createInitialState(seed);
  const snapshots = new Map<number, CampaignState>();
  const allRejections: Array<{ day: number; rejections: DayResult['rejectedCommands'] }> = [];
  const captureDays = new Set([1, 30, 35, 60, 65, 90, 180, 270, 360, 365]);

  for (let i = 0; i < maxDays; i++) {
    const currentDay = state.day;
    if (captureDays.has(currentDay) && !snapshots.has(currentDay)) {
      snapshots.set(currentDay, cloneStateForTick(state));
    }

    const commands = policy(state);
    const result = stepDay(state, commands);
    state = result.state;
    if (result.rejectedCommands.length > 0) {
      allRejections.push({ day: currentDay, rejections: result.rejectedCommands });
    }

    if (state.status !== 'running') {
      if (captureDays.has(state.day)) {
        snapshots.set(state.day, cloneStateForTick(state));
      }
      break;
    }
  }

  return {
    finalState: state,
    snapshots,
    allRejections,
  };
}
