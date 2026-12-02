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
import { applyScheduledGlobalEvents, createGlobalEventSchedule } from './events';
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
    globalEventSchedule: prev.globalEventSchedule, // copy-on-write when an event triggers
    globalEventHistory: prev.globalEventHistory,
    endReport: prev.endReport ? { ...prev.endReport } : null,
  };
}

export function createInitialState(seed = DEFAULT_SEED): CampaignState {
  const countries = createInitialCountries();
  const links = createInitialLinks();
  const globalStability = calcGlobalStability(countries, links, []);
  const globalDominance = calcGlobalDominance(countries);
  const normalizedSeed = seed >>> 0;
  const { schedule, nextRngState } = createGlobalEventSchedule(normalizedSeed);

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    day: 1,
    seed: normalizedSeed,
    rngState: nextRngState,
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
    globalEventSchedule: schedule,
    globalEventHistory: [],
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
  if (next.activeModifiers.length > 0) {
    const keptModifiers = [];
    for (let i = 0; i < next.activeModifiers.length; i++) {
      const m = next.activeModifiers[i];
      if (m.remainingDays > 1) {
        m.remainingDays -= 1;
        keptModifiers.push(m);
      }
    }
    next.activeModifiers = keptModifiers;
  }

  for (let i = 0; i < next.countries.length; i++) {
    const country = next.countries[i];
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

  // 4.5 [GlobalEvent] (after Monthly Audit so day-matched audits are not ambushed; before preDriftSnapshot)
  applyScheduledGlobalEvents(next, eventsToday);

  // next.countries is an isolated clone for this tick and is not mutated by Drift/Cascade,
  // so it directly serves as preDriftSnapshot before reassignment below.
  const preDriftSnapshot = next.countries;

  // 5. [Drift]
  const driftedCountries = applyInternalDrift(preDriftSnapshot, next.activeCrises);

  // 6. [Cascade]
  const contagionResult = applyCrossBorderContagion(
    preDriftSnapshot,
    driftedCountries,
    next.links,
    next.activeCrises,
    next.activeModifiers,
    true,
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

const CAPTURE_DAYS = new Set([1, 30, 35, 60, 65, 90, 180, 270, 360, 365]);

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

  for (let i = 0; i < maxDays; i++) {
    const currentDay = state.day;
    if (CAPTURE_DAYS.has(currentDay) && !snapshots.has(currentDay)) {
      snapshots.set(currentDay, cloneStateForTick(state));
    }

    const commands = policy(state);
    const result = stepDay(state, commands);
    state = result.state;
    if (result.rejectedCommands.length > 0) {
      allRejections.push({ day: currentDay, rejections: result.rejectedCommands });
    }

    if (state.status !== 'running') {
      if (CAPTURE_DAYS.has(state.day)) {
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
