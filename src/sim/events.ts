import {
  EVENT_COOLDOWN_PRESSURE_MULT,
  EVENT_FIREWALL_MITIGATION,
  EVENT_LOAN_MITIGATION,
  EVENT_PEACEKEEPING_MITIGATION,
  GLOBAL_EVENT_TYPES,
  GLOBAL_EVENT_WINDOWS,
  clamp,
} from './constants';
import { getIntelTier } from './intelligence';
import { nextRandom } from './rng';
import type {
  ActiveModifier,
  BriefingEntry,
  CampaignState,
  Country,
  CountryId,
  GlobalEventRecord,
  GlobalEventType,
  Link,
  ScheduledGlobalEvent,
} from './types';

interface EventSpec {
  title: string;
  publicSummary: string;
  dPolitical: number;
  dEconomic: number;
  dSocial: number;
  dGeopolitical: number;
  dStress: number;
  dPressure: number;
}

export const GLOBAL_EVENT_SPECS: Record<GlobalEventType, EventSpec> = {
  EVT_TRADE_DISRUPTION: {
    title: '글로벌 공급망·교역 경색',
    publicSummary: '주요 해상 물류 병목과 관세 충돌이 겹치며 핵심 교역 허브의 성장세가 급격히 위축되었습니다.',
    dPolitical: -3,
    dEconomic: -8,
    dSocial: -4,
    dGeopolitical: -2,
    dStress: 6,
    dPressure: 18,
  },
  EVT_DEBT_ENERGY_SHOCK: {
    title: '신흥국 부채·에너지 쇼크',
    publicSummary: '국제 차입 금리 급등과 에너지 조달 비용 상승으로 취약·자원 의존 권역의 재정 압력이 가중되었습니다.',
    dPolitical: -6,
    dEconomic: -9,
    dSocial: -7,
    dGeopolitical: -3,
    dStress: 8,
    dPressure: 22,
  },
  EVT_GEOPOLITICAL_FLASHPOINT: {
    title: '강대국 지정학 대립 격화',
    publicSummary: '전략 회랑과 완충 지대를 둘러싼 군사·외교 대립이 격화되며 안보 불확실성이 급증했습니다.',
    dPolitical: -7,
    dEconomic: -6,
    dSocial: -4,
    dGeopolitical: -10,
    dStress: 5,
    dPressure: 22,
  },
  EVT_RESOURCE_MIGRATION_CRISIS: {
    title: '자원·식량·이주 연쇄 압력',
    publicSummary: '원자재·식량 수급 불안과 국경 이동 급증이 인접 벨트 국가들의 사회 안정망을 압박하고 있습니다.',
    dPolitical: -6,
    dEconomic: -7,
    dSocial: -9,
    dGeopolitical: -5,
    dStress: 7,
    dPressure: 24,
  },
  EVT_FINANCIAL_CONTAGION: {
    title: '글로벌 금융 유동성 경색',
    publicSummary: '단기 자본 경색과 신용 스프레드 확대가 주요 경제권으로 동반 확산되고 있습니다.',
    dPolitical: -5,
    dEconomic: -9,
    dSocial: -6,
    dGeopolitical: -4,
    dStress: 7,
    dPressure: 20,
  },
};

function nextId(state: CampaignState, prefix: string): string {
  const seq = state.nextEntitySeq;
  state.nextEntitySeq += 1;
  return `${prefix}_${seq}`;
}

function hasActiveModifier(
  modifiers: readonly ActiveModifier[],
  countryId: CountryId,
  kind: ActiveModifier['kind'],
): boolean {
  return modifiers.some((m) => m.countryId === countryId && m.kind === kind && m.remainingDays > 0);
}

/**
 * Generates deterministic 5-window Global Event Schedule from initial RNG state.
 * Preserves macro progression across the 5 windows while randomizing exact trigger days per seed.
 */
export function createGlobalEventSchedule(initialRngState: number): {
  schedule: ScheduledGlobalEvent[];
  nextRngState: number;
} {
  let rng = initialRngState >>> 0;

  const schedule: ScheduledGlobalEvent[] = GLOBAL_EVENT_WINDOWS.map((win, idx) => {
    const roll = nextRandom(rng);
    rng = roll.nextState;
    const span = win.maxDay - win.minDay + 1;
    const triggerDay = win.minDay + Math.floor(roll.value * span);
    const type = GLOBAL_EVENT_TYPES[idx];
    const maxTargets = type === 'EVT_FINANCIAL_CONTAGION' ? Math.min(win.maxTargets, 4) : win.maxTargets;
    return {
      id: `GEVT_${win.slotIndex}`,
      slotIndex: win.slotIndex,
      triggerDay,
      type,
      maxTargets,
      executed: false,
    };
  });

  return { schedule, nextRngState: rng };
}

function getLinkWeightSum(
  countryId: CountryId,
  links: readonly Link[],
  linkType: Link['type'],
): number {
  let sum = 0;
  for (const l of links) {
    if (l.type !== linkType) continue;
    if (l.from === countryId || (l.bidirectional && l.to === countryId) || l.to === countryId) {
      sum += l.weight;
    }
  }
  return sum;
}

const THEMATIC_PRIORITY_POOLS: Record<GlobalEventType, readonly CountryId[]> = {
  EVT_TRADE_DISRUPTION: ['NA_CORE', 'WEU_CORE', 'EAS_CORE', 'CEU_HUB', 'SEA_MARITIME'],
  EVT_DEBT_ENERGY_SHOCK: ['WEU_CORE', 'EEU_BALKAN', 'MENA_LEVANT', 'SAS_UNION', 'LATAM_SOUTH'],
  EVT_GEOPOLITICAL_FLASHPOINT: ['NA_CORE', 'EURA_NORTH', 'MENA_GULF', 'EAS_CORE', 'CAS_STEPPE'],
  EVT_RESOURCE_MIGRATION_CRISIS: ['AFR_NORTH', 'AFR_SUB', 'MENA_LEVANT', 'WEU_CORE', 'SAS_UNION'],
  EVT_FINANCIAL_CONTAGION: ['NA_CORE', 'WEU_CORE', 'EAS_CORE', 'CEU_HUB', 'LATAM_SOUTH'],
};

function compareIdAsc(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Deterministically selects target countries regardless of input array order.
 */
export function selectGlobalEventTargets(
  type: GlobalEventType,
  maxTargets: number,
  countries: readonly Country[],
  links: readonly Link[],
  lastAffectedIds: readonly CountryId[] = [],
): Country[] {
  const sorted = [...countries].sort((a, b) => compareIdAsc(a.id, b.id));
  const cap = type === 'EVT_FINANCIAL_CONTAGION' ? Math.min(maxTargets, 4) : maxTargets;
  const preferredPool = THEMATIC_PRIORITY_POOLS[type];
  const lastSet = new Set<CountryId>(lastAffectedIds);

  if (type === 'EVT_FINANCIAL_CONTAGION') {
    return sorted
      .map((c) => {
        const noCooldownBonus = c.crisisCooldownDays === 0 ? 1000 : 0;
        const repeatPenalty = lastSet.has(c.id) ? -80 : 0;
        const poolBonus = preferredPool.includes(c.id) ? 50 : 0;
        const score = noCooldownBonus + poolBonus + repeatPenalty + c.globalWeight * 12 + c.economicStress * 0.4;
        return { c, score };
      })
      .sort((a, b) => b.score - a.score || compareIdAsc(a.c.id, b.c.id))
      .slice(0, cap)
      .map((x) => x.c);
  }

  return sorted
    .map((c) => {
      const poolIndex = preferredPool.indexOf(c.id);
      const poolScore = poolIndex >= 0 ? 1000 - poolIndex * 10 : 0;
      const tieScore =
        type === 'EVT_TRADE_DISRUPTION'
          ? getLinkWeightSum(c.id, links, 'trade') * 5 + c.globalWeight
          : type === 'EVT_DEBT_ENERGY_SHOCK'
            ? c.economicStress * 0.5 + (100 - c.economicHealth) * 0.3
            : type === 'EVT_GEOPOLITICAL_FLASHPOINT'
              ? getLinkWeightSum(c.id, links, 'tension') * 5 + (100 - c.geopoliticalSecurity) * 0.3
              : getLinkWeightSum(c.id, links, 'border') * 5 + (100 - c.socialStability) * 0.3;
      const repeatPenalty = poolIndex >= 0 ? 0 : lastSet.has(c.id) ? -50 : 0;
      return { c, score: poolScore + tieScore + repeatPenalty };
    })
    .sort((a, b) => b.score - a.score || compareIdAsc(a.c.id, b.c.id))
    .slice(0, cap)
    .map((x) => x.c);
}

/**
 * Step 4.5: Trigger scheduled global events after Monthly Audit and before Drift snapshot.
 * Never mutates Black Funds, hiddenControl, localSuspicion, globalExposure, officialBudget, or legitimacy.
 */
export function applyScheduledGlobalEvents(
  state: CampaignState,
  eventsToday: BriefingEntry[],
): void {
  let hasDue = false;
  for (let i = 0; i < state.globalEventSchedule.length; i++) {
    const ev = state.globalEventSchedule[i];
    if (!ev.executed && ev.triggerDay === state.day) {
      hasDue = true;
      break;
    }
  }
  if (!hasDue) return;

  // Copy-on-write clone of globalEventSchedule only on days an event fires
  state.globalEventSchedule = state.globalEventSchedule.map((e) => ({ ...e }));

  const dueEvents = state.globalEventSchedule
    .filter((e) => !e.executed && e.triggerDay === state.day)
    .sort((a, b) => a.slotIndex - b.slotIndex);

  for (const scheduled of dueEvents) {
    scheduled.executed = true;
    const spec = GLOBAL_EVENT_SPECS[scheduled.type];
    const lastEvent = state.globalEventHistory[state.globalEventHistory.length - 1];
    const targets = selectGlobalEventTargets(
      scheduled.type,
      scheduled.maxTargets,
      state.countries,
      state.links,
      lastEvent?.affectedCountryIds ?? [],
    );

    const affectedIds: CountryId[] = [];
    const affectedNames: string[] = [];
    const classifiedSummaries: string[] = [];

    for (const target of targets) {
      affectedIds.push(target.id);
      affectedNames.push(target.name);

      const hasFirewall = hasActiveModifier(state.activeModifiers, target.id, 'TRADE_FIREWALL');
      const hasPeace = hasActiveModifier(state.activeModifiers, target.id, 'PEACEKEEPING');
      const hasLoan = hasActiveModifier(state.activeModifiers, target.id, 'ECONOMIC_LOAN');

      let econMult = 1.0;
      let geoSocMult = 1.0;
      let pressureMult = 1.0;

      if (
        hasFirewall &&
        (scheduled.type === 'EVT_TRADE_DISRUPTION' || scheduled.type === 'EVT_FINANCIAL_CONTAGION')
      ) {
        econMult *= EVENT_FIREWALL_MITIGATION;
      }
      if (
        hasPeace &&
        (scheduled.type === 'EVT_GEOPOLITICAL_FLASHPOINT' ||
          scheduled.type === 'EVT_RESOURCE_MIGRATION_CRISIS')
      ) {
        geoSocMult *= EVENT_PEACEKEEPING_MITIGATION;
      }
      if (hasLoan && scheduled.type === 'EVT_DEBT_ENERGY_SHOCK') {
        econMult *= EVENT_LOAN_MITIGATION;
        pressureMult *= EVENT_LOAN_MITIGATION;
      }
      if (target.crisisCooldownDays > 0) {
        pressureMult *= EVENT_COOLDOWN_PRESSURE_MULT;
      }

      const dP = spec.dPolitical;
      const dE = spec.dEconomic * econMult;
      const dS = spec.dSocial * geoSocMult;
      const dG = spec.dGeopolitical * geoSocMult;
      const dStress = spec.dStress * econMult;
      const dPressure = spec.dPressure * pressureMult;

      target.politicalStability = clamp(target.politicalStability + dP, 0, 100);
      target.economicHealth = clamp(target.economicHealth + dE, 0, 100);
      target.socialStability = clamp(target.socialStability + dS, 0, 100);
      target.geopoliticalSecurity = clamp(target.geopoliticalSecurity + dG, 0, 100);
      target.economicStress = clamp(target.economicStress + dStress, 0, 100);
      target.crisisPressure = clamp(target.crisisPressure + dPressure, 0, 100);

      // REQ-02: Only reveal exact impact metrics in classified briefing if intelCoverage >= 70 (HIGH)
      if (getIntelTier(target.intelCoverage) === 'HIGH') {
        classifiedSummaries.push(
          `${target.id}: E${dE.toFixed(1)}/S${dS.toFixed(1)}/G${dG.toFixed(1)}, 압력+${dPressure.toFixed(1)}`,
        );
      } else {
        classifiedSummaries.push(`${target.id}: 충격 관측 (정보 부족 — 정밀 수치 미확인)`);
      }
    }

    const record: GlobalEventRecord = {
      id: scheduled.id,
      day: state.day,
      type: scheduled.type,
      title: spec.title,
      affectedCountryIds: affectedIds,
    };
    state.globalEventHistory = [...state.globalEventHistory, record];

    eventsToday.push(
      {
        id: nextId(state, 'BRF'),
        day: state.day,
        channel: 'public',
        category: 'event',
        title: `[글로벌 이벤트] ${spec.title}`,
        detail: `${spec.publicSummary} 영향권: ${affectedNames.join(', ')}.`,
      },
      {
        id: nextId(state, 'BRF'),
        day: state.day,
        channel: 'classified',
        category: 'event',
        title: `[글로벌 이벤트 분석] ${scheduled.type} (${affectedIds.length}개국)`,
        detail: classifiedSummaries.join(' | '),
      },
    );
  }
}
