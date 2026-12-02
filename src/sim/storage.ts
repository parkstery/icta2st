import { SAVE_SCHEMA_VERSION } from './constants';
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
  if (record.schemaVersion !== SAVE_SCHEMA_VERSION) {
    throw new SaveFormatError(
      `Unsupported schemaVersion: ${String(record.schemaVersion)} (expected ${SAVE_SCHEMA_VERSION}).`,
    );
  }

  const state = record.state;
  if (
    !state ||
    typeof state !== 'object' ||
    typeof state.day !== 'number' ||
    typeof state.seed !== 'number' ||
    typeof state.rngState !== 'number' ||
    !Array.isArray(state.countries) ||
    state.countries.length !== 14 ||
    !Array.isArray(state.links) ||
    !Array.isArray(state.activeCrises) ||
    !Array.isArray(state.pendingActions) ||
    !Array.isArray(state.activeModifiers) ||
    typeof state.organization !== 'object' ||
    state.organization === null ||
    typeof state.intelProjections !== 'object' ||
    state.intelProjections === null
  ) {
    throw new SaveFormatError('Corrupted CampaignState structure in save payload.');
  }

  // Deep clone via validated JSON object to ensure zero shared references
  return structuredClone(state);
}
