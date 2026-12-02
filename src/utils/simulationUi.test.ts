import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SEED, stepDay } from '../sim';
import {
  advanceCampaignDays,
  computeActionPreview,
  createInitialSnapshot,
  dispatchCommandImmediate,
} from './simulationUi';

test('dispatchCommandImmediate deducts upfront cost immediately and preserves stepDay parity', () => {
  const init = createInitialSnapshot(DEFAULT_SEED);
  const cmd = { actionType: 'OFF_ECONOMIC_LOAN' as const, targetCountryId: 'EEU_BALKAN' as const };

  const immediate = dispatchCommandImmediate(init.state, cmd);
  assert.equal(immediate.rejection, null);
  assert.equal(immediate.state.organization.officialBudget, 80); // 120 - 40 upfront
  assert.equal(immediate.state.pendingActions.length, 1);

  const viaImmediateThenStep = stepDay(immediate.state, []).state;
  const viaSingleStep = stepDay(init.state, [cmd]).state;

  assert.equal(viaImmediateThenStep.day, viaSingleStep.day);
  assert.equal(
    viaImmediateThenStep.organization.officialBudget,
    viaSingleStep.organization.officialBudget,
  );
  assert.equal(viaImmediateThenStep.pendingActions.length, viaSingleStep.pendingActions.length);
  assert.equal(viaImmediateThenStep.globalStability, viaSingleStep.globalStability);
});

test('computeActionPreview computes exact Tier 0/Covert cost and disables OP_BLACK_SEAL without crisis', () => {
  const init = createInitialSnapshot(DEFAULT_SEED);
  const balkanView = init.view.countries.find((c) => c.id === 'EEU_BALKAN')!;
  assert.equal(balkanView.intelTier, 'LOW');
  assert.equal(balkanView.countryStability.kind, 'range');

  const cooptPreview = computeActionPreview(init.state, balkanView, 'OP_ELITE_COOPT');
  assert.equal(cooptPreview.cost, 26);
  assert.equal(cooptPreview.disabledReason, null);

  const blackSealPreview = computeActionPreview(init.state, balkanView, 'OP_BLACK_SEAL');
  assert.ok(blackSealPreview.disabledReason !== null);
});

test('advanceCampaignDays pauses automatically when a global event fires', () => {
  const init = createInitialSnapshot(DEFAULT_SEED);
  const res = advanceCampaignDays(init.state, 80, true);
  assert.ok(res.pausedForEvent !== null);
  assert.ok(res.state.day <= 80);
});
