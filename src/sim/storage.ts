import { LEGACY_SAVE_SCHEMA_VERSION_1, SAVE_SCHEMA_VERSION } from './constants';
import { createGlobalEventSchedule } from './events';
import type { CampaignState, SavePayload } from './types';

export class SaveFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SaveFormatError';
  }
}

export function serializeState(state: CampaignState, savedAt = new Date().toISOString()): string {
  const payload: SavePayload = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt,
    meta: {
      day: state.day,
      globalStability: state.globalStability,
      globalDominance: state.globalDominance,
      status: state.status,
    },
    state,
  };
  return JSON.stringify(payload);
}

function hasValidBaseState(state: Partial<CampaignState> | undefined): state is CampaignState {
  return Boolean(
    state &&
      typeof state === 'object' &&
      typeof state.day === 'number' &&
      typeof state.seed === 'number' &&
      typeof state.rngState === 'number' &&
      Array.isArray(state.countries) &&
      state.countries.length === 14 &&
      Array.isArray(state.links) &&
      Array.isArray(state.activeCrises) &&
      Array.isArray(state.pendingActions) &&
      Array.isArray(state.activeModifiers) &&
      typeof state.organization === 'object' &&
      state.organization !== null &&
      typeof state.intelProjections === 'object' &&
      state.intelProjections !== null,
  );
}

export function deserializeState(json: string): CampaignState {
  if (typeof json !== 'string' || json.trim().length === 0) {
    throw new SaveFormatError('Save payload is empty.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new SaveFormatError('Save payload is not valid JSON.');
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new SaveFormatError('Save payload root must be an object.');
  }

  const record = parsed as Partial<SavePayload>;
  const isV2 = record.schemaVersion === SAVE_SCHEMA_VERSION;
  const isV1 = record.schemaVersion === LEGACY_SAVE_SCHEMA_VERSION_1;

  if (!isV2 && !isV1) {
    throw new SaveFormatError(
      `Unsupported schemaVersion: ${String(record.schemaVersion)} (expected ${SAVE_SCHEMA_VERSION}).`,
    );
  }

  const state = record.state;
  if (!hasValidBaseState(state)) {
    throw new SaveFormatError('Corrupted CampaignState structure in save payload.');
  }

  if (isV2) {
    if (!Array.isArray(state.globalEventSchedule) || !Array.isArray(state.globalEventHistory)) {
      throw new SaveFormatError('Corrupted v2 global event state in save payload.');
    }
    return structuredClone(state);
  }

  // Automatic v1 -> v2 migration adapter
  const migrated = structuredClone(state) as CampaignState;
  const { schedule } = createGlobalEventSchedule(migrated.seed >>> 0);
  for (const slot of schedule) {
    if (slot.triggerDay < migrated.day) {
      slot.executed = true;
    }
  }
  migrated.schemaVersion = SAVE_SCHEMA_VERSION;
  migrated.globalEventSchedule = schedule;
  migrated.globalEventHistory = [];
  return migrated;
}
