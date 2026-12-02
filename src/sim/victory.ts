import {
  EXPOSURE_DISSOLUTION,
  GLOBAL_COLLAPSE_ACUTE_THRESHOLD,
  GLOBAL_COLLAPSE_CHRONIC_DAYS,
  GLOBAL_COLLAPSE_CHRONIC_THRESHOLD,
  MAX_CAMPAIGN_DAYS,
  SURVIVAL_GATE_GLOBAL_STABILITY,
  clamp,
} from './constants';
import { countStrongholds } from './metrics';
import type {
  BriefingEntry,
  CampaignGrade,
  CampaignState,
  MonthlyAuditRecord,
} from './types';

function nextId(state: CampaignState, prefix: string): string {
  const seq = state.nextEntitySeq;
  state.nextEntitySeq += 1;
  return `${prefix}_${seq}`;
}

/**
 * Step 4: Monthly Board Audit (day % 30 === 0).
 * Implements continuous round((GS - 58)/8) evaluation with anti-double-jeopardy capped penalty (-3 max).
 */
export function applyMonthlyAudit(
  state: CampaignState,
  eventsToday: BriefingEntry[],
): void {
  if (state.day % 30 !== 0) return;

  const gs = state.globalStability;
  const ge = state.organization.globalExposure;
  const recentScandalCount = state.organization.scandalHistoryDays.filter(
    (d) => state.day - d < 30 && d <= state.day,
  ).length;

  const baseDelta = clamp(Math.round((gs - 58) / 8), -3, 2);
  let penalty = 0;
  let auditDelta = baseDelta;

  if (ge >= 60 || recentScandalCount >= 1) {
    penalty = Math.min(3, 1 + recentScandalCount + (ge >= 60 ? 1 : 0));
    auditDelta = clamp(Math.min(0, baseDelta) - penalty, -5, 0);
  }

  state.organization.legitimacy = clamp(state.organization.legitimacy + auditDelta, 0, 100);

  const record: MonthlyAuditRecord = {
    day: state.day,
    globalStability: Number(gs.toFixed(2)),
    globalExposure: Number(ge.toFixed(2)),
    recentScandalCount,
    baseDelta,
    penalty,
    auditDelta,
    legitimacyAfter: Number(state.organization.legitimacy.toFixed(2)),
  };
  state.monthlyAudits = [...state.monthlyAudits, record];

  eventsToday.push(
    {
      id: nextId(state, 'BRF'),
      day: state.day,
      channel: 'public',
      category: 'audit',
      title: `이사회 월간 정례 감사 (Day ${state.day})`,
      detail: `세계 안정성 ${gs.toFixed(1)} 기준 정당성 변동 ${auditDelta >= 0 ? '+' : ''}${auditDelta} (현재 정당성 ${state.organization.legitimacy.toFixed(1)}).`,
    },
    {
      id: nextId(state, 'BRF'),
      day: state.day,
      channel: 'classified',
      category: 'audit',
      title: `감사 상세 내역 (Day ${state.day})`,
      detail: `baseDelta=${baseDelta}, recentScandals=${recentScandalCount}, GE=${ge.toFixed(1)}, penalty=${penalty}, auditDelta=${auditDelta}.`,
    },
  );
}

export function calculateCampaignGrade(
  globalDominance: number,
  globalExposure: number,
): CampaignGrade {
  if (globalDominance >= 60 && globalExposure < 40) return 'S';
  if (globalDominance >= 50 && globalExposure < 60) return 'A';
  if (globalDominance >= 35) return 'B';
  return 'C';
}

/**
 * Step 9: Check defeat triggers (acute/chronic stability collapse vs organizational dissolution)
 * and Day 365 survival Gate (>= 55) + performance Grade separation.
 */
export function evaluateCampaignEndConditions(
  state: CampaignState,
  eventsToday: BriefingEntry[],
): void {
  if (state.status !== 'running') return;

  const gs = state.globalStability;
  const org = state.organization;

  if (gs <= GLOBAL_COLLAPSE_CHRONIC_THRESHOLD) {
    org.lowStabilityStreakDays += 1;
  } else {
    org.lowStabilityStreakDays = 0;
  }

  const finalizeDefeat = (
    reason: NonNullable<CampaignState['defeatReason']>,
    title: string,
    detail: string,
  ): void => {
    state.status = 'defeat';
    state.defeatReason = reason;
    state.gatePassed = false;
    state.grade = null;
    state.endReport = {
      endDay: state.day,
      status: 'defeat',
      defeatReason: reason,
      gatePassed: false,
      grade: null,
      finalGlobalStability: Number(state.globalStability.toFixed(2)),
      finalGlobalDominance: Number(state.globalDominance.toFixed(2)),
      finalLegitimacy: Number(org.legitimacy.toFixed(2)),
      finalGlobalExposure: Number(org.globalExposure.toFixed(2)),
      strongholdCount: countStrongholds(state.countries),
    };
    eventsToday.push({
      id: nextId(state, 'BRF'),
      day: state.day,
      channel: 'public',
      category: 'campaign',
      title,
      detail,
    });
  };

  if (gs <= GLOBAL_COLLAPSE_ACUTE_THRESHOLD) {
    finalizeDefeat(
      'GLOBAL_COLLAPSE_ACUTE',
      '세계 질서 급성 붕괴 패배',
      `GlobalStability가 ${gs.toFixed(2)}로 하락하여 즉시 붕괴 임계(${GLOBAL_COLLAPSE_ACUTE_THRESHOLD})에 도달했습니다.`,
    );
    return;
  }

  if (org.lowStabilityStreakDays >= GLOBAL_COLLAPSE_CHRONIC_DAYS) {
    finalizeDefeat(
      'GLOBAL_COLLAPSE_CHRONIC',
      '만성 무질서 세계 붕괴 패배',
      `GlobalStability <= ${GLOBAL_COLLAPSE_CHRONIC_THRESHOLD} 상태가 ${GLOBAL_COLLAPSE_CHRONIC_DAYS}일 연속 지속되었습니다.`,
    );
    return;
  }

  if (org.legitimacy <= 0) {
    finalizeDefeat(
      'ICTA_DISSOLVED_LEGITIMACY',
      'ICTA 이사회 공식 해체 패배',
      '국제 정당성이 0으로 하락하여 ICTA 기구가 해체되었습니다.',
    );
    return;
  }

  // Note: Exposure >= 100 triggers organizational dissolution ONLY — does NOT alter GlobalStability
  if (org.globalExposure >= EXPOSURE_DISSOLUTION) {
    finalizeDefeat(
      'ICTA_DISSOLVED_EXPOSURE',
      'ICTA 전면 폭로 조직 해체 패배',
      `Global Exposure가 ${org.globalExposure.toFixed(1)}에 도달해 비밀 기구가 폭로·해체되었습니다. (세계 안정성 ${gs.toFixed(2)} 유지)`,
    );
    return;
  }

  if (state.day >= MAX_CAMPAIGN_DAYS) {
    const gatePassed = gs >= SURVIVAL_GATE_GLOBAL_STABILITY;
    if (!gatePassed) {
      finalizeDefeat(
        'GATE_FAILED_STABILITY',
        '365일 안정성 관문(Gate) 미달 실패',
        `Day 365에 도달했으나 GlobalStability(${gs.toFixed(2)})가 생존 관문(${SURVIVAL_GATE_GLOBAL_STABILITY}) 미만입니다.`,
      );
      return;
    }

    const grade = calculateCampaignGrade(state.globalDominance, org.globalExposure);
    state.status = 'victory';
    state.defeatReason = null;
    state.gatePassed = true;
    state.grade = grade;
    state.endReport = {
      endDay: state.day,
      status: 'victory',
      defeatReason: null,
      gatePassed: true,
      grade,
      finalGlobalStability: Number(state.globalStability.toFixed(2)),
      finalGlobalDominance: Number(state.globalDominance.toFixed(2)),
      finalLegitimacy: Number(org.legitimacy.toFixed(2)),
      finalGlobalExposure: Number(org.globalExposure.toFixed(2)),
      strongholdCount: countStrongholds(state.countries),
    };
    eventsToday.push({
      id: nextId(state, 'BRF'),
      day: state.day,
      channel: 'public',
      category: 'campaign',
      title: `365일 캠페인 완주 — 등급 ${grade}`,
      detail: `안정성 Gate 통과(GS ${gs.toFixed(2)}), 지배력 ${state.globalDominance.toFixed(2)}, 노출 ${org.globalExposure.toFixed(1)}.`,
    });
  }
}
