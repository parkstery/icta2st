import {
  COLLAPSED_COUNTRY_THRESHOLD,
  CRISIS_COOLDOWN_DAYS,
  CRISIS_DAILY_DAMAGE_S1,
  CRISIS_DAILY_DAMAGE_S2,
  CRISIS_DAILY_DAMAGE_S3,
  CRISIS_ESCALATE_S1_TO_S2_DAYS,
  CRISIS_ESCALATE_S2_TO_S3_DAYS,
  CRISIS_PRESSURE_DECAY_SAFE,
  CRISIS_PRESSURE_GAIN_PILLAR,
  CRISIS_PRESSURE_GAIN_STRESS,
  CRISIS_RESOLVE_HOLD_DAYS,
  CRISIS_RESOLVE_MIN_PILLAR,
  CRISIS_S1_HOLD_DAYS,
  CRISIS_THRESHOLD_S0,
  CRISIS_THRESHOLD_S1,
  CRISIS_TIER3_PRESSURE_MULT,
  EXPOSURE_TIER3_MIN,
  REGIME_PRESSURE_MULT,
  STRONGHOLD_COLLAPSE_HIDDEN_LOSS,
  clamp,
} from './constants';
import { calcCountryStability } from './metrics';
import type {
  ActiveCrisis,
  BriefingEntry,
  CampaignState,
  Country,
  CountryId,
  CrisisType,
  PillarKey,
} from './types';

function nextId(state: CampaignState, prefix: string): string {
  const seq = state.nextEntitySeq;
  state.nextEntitySeq += 1;
  return `${prefix}_${seq}`;
}

function compareAsciiId(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

const neighborMapCache = new WeakMap<readonly CampaignState['links'][number][], Map<CountryId, CountryId[]>>();

function buildNeighborMap(links: readonly CampaignState['links'][number][]): Map<CountryId, CountryId[]> {
  const cached = neighborMapCache.get(links);
  if (cached) return cached;
  const map = new Map<CountryId, CountryId[]>();
  for (let i = 0; i < links.length; i++) {
    const link = links[i];
    let fromList = map.get(link.from);
    if (!fromList) {
      fromList = [];
      map.set(link.from, fromList);
    }
    fromList.push(link.to);
    if (link.bidirectional) {
      let toList = map.get(link.to);
      if (!toList) {
        toList = [];
        map.set(link.to, toList);
      }
      toList.push(link.from);
    }
  }
  neighborMapCache.set(links, map);
  return map;
}

function determineCrisisTypeAndCause(
  country: Country,
  tensionExposed: boolean,
): { type: CrisisType; causePillar: PillarKey } {
  if (country.economicHealth < 42 || country.economicStress > 65) {
    return { type: 'ECONOMIC', causePillar: 'economicHealth' };
  }

  const pillars: Array<{ key: PillarKey; val: number; type: CrisisType }> = [
    { key: 'socialStability', val: country.socialStability, type: 'SOCIAL' },
    { key: 'politicalStability', val: country.politicalStability, type: 'POLITICAL' },
    { key: 'geopoliticalSecurity', val: country.geopoliticalSecurity, type: 'GEOPOLITICAL' },
    { key: 'economicHealth', val: country.economicHealth, type: 'ECONOMIC' },
  ];

  pillars.sort((a, b) => a.val - b.val);
  if (tensionExposed && country.geopoliticalSecurity <= pillars[0].val + 4) {
    return { type: 'GEOPOLITICAL', causePillar: 'geopoliticalSecurity' };
  }
  return { type: pillars[0].type, causePillar: pillars[0].key };
}

function getSecondaryPillarForStage2(type: CrisisType): PillarKey {
  switch (type) {
    case 'ECONOMIC':
      return 'socialStability';
    case 'POLITICAL':
      return 'geopoliticalSecurity';
    case 'SOCIAL':
      return 'politicalStability';
    case 'GEOPOLITICAL':
      return 'economicHealth';
  }
}

/**
 * Step 7: Update crisisPressure, handle Stage 0->1->2->3 transitions, daily crisis damages,
 * resolution hold counters, cooldowns, and collapse stronghold losses.
 */
export function updateCrises(
  state: CampaignState,
  tensionExposedCountries: Set<CountryId>,
  eventsToday: BriefingEntry[],
): void {
  const sortedCountries = [...state.countries].sort((a, b) => compareAsciiId(a.id, b.id));
  const countryMap = new Map<CountryId, Country>();
  for (let i = 0; i < sortedCountries.length; i++) {
    countryMap.set(sortedCountries[i].id, sortedCountries[i]);
  }

  // Snapshot active crisis stages at start of Step 7 for deterministic neighbor escalation checks
  const initialStageByCountry = new Map<CountryId, number>();
  for (const crisis of state.activeCrises) {
    const prev = initialStageByCountry.get(crisis.countryId) ?? 0;
    if (crisis.stage > prev) {
      initialStageByCountry.set(crisis.countryId, crisis.stage);
    }
  }

  const isTier3 = state.organization.globalExposure >= EXPOSURE_TIER3_MIN;

  // 1. Update crisisPressure per country
  for (const country of sortedCountries) {

    const hasActiveCrisis = initialStageByCountry.has(country.id);
    const minPillar = Math.min(
      country.politicalStability,
      country.economicHealth,
      country.socialStability,
      country.geopoliticalSecurity,
    );
    const hasTension = tensionExposedCountries.has(country.id);

    if (!hasActiveCrisis) {
      const prevPressure = country.crisisPressure;
      if (minPillar < 45 || country.economicStress > 60) {
        const rawGain =
          CRISIS_PRESSURE_GAIN_PILLAR * Math.max(0, 45 - minPillar) +
          CRISIS_PRESSURE_GAIN_STRESS * Math.max(0, country.economicStress - 60);
        const regimeMult = REGIME_PRESSURE_MULT[country.regimeType];
        const tier3Mult = isTier3 ? CRISIS_TIER3_PRESSURE_MULT : 1.0;
        const tensionMult = hasTension ? 1.35 : 1.0;
        country.crisisPressure = clamp(
          country.crisisPressure + rawGain * regimeMult * tier3Mult * tensionMult,
          0,
          100,
        );
      } else if (minPillar >= 55 && country.economicStress < 45) {
        country.crisisPressure = Math.max(0, country.crisisPressure + CRISIS_PRESSURE_DECAY_SAFE);
      }

      if (prevPressure < CRISIS_THRESHOLD_S0 && country.crisisPressure >= CRISIS_THRESHOLD_S0) {
        eventsToday.push({
          id: nextId(state, 'BRF'),
          day: state.day,
          channel: 'classified',
          category: 'crisis',
          countryId: country.id,
          title: `잠복 위기 징후 포착 (Stage 0): ${country.id}`,
          detail: `${country.name} 내부 위기 압력이 ${country.crisisPressure.toFixed(1)}에 도달했습니다.`,
        });
      }

      if (country.crisisPressure >= CRISIS_THRESHOLD_S1 && country.crisisCooldownDays === 0) {
        country.triggerBreachDays += 1;
      } else {
        country.triggerBreachDays = 0;
      }

      // Outbreak when pressure >= 100 sustained for 4 days
      if (country.triggerBreachDays >= CRISIS_S1_HOLD_DAYS) {
        const { type, causePillar } = determineCrisisTypeAndCause(country, hasTension);
        const isAuthoritarianExplosion =
          country.regimeType === 'Authoritarian' && country.economicStress >= 75;
        const startStage = isAuthoritarianExplosion ? 2 : 1;

        if (isAuthoritarianExplosion) {
          country.socialStability = clamp(country.socialStability - 18, 0, 100);
          country.politicalStability = clamp(country.politicalStability - 12, 0, 100);
        }

        const newCrisis: ActiveCrisis = {
          id: nextId(state, 'CRS'),
          countryId: country.id,
          type,
          stage: startStage,
          causePillar,
          activeDays: 0,
          stageDays: 0,
          resolveHoldDays: 0,
          originatedByContagion: hasTension && minPillar >= 42,
        };

        state.activeCrises.push(newCrisis);
        country.crisisPressure = 0;
        country.triggerBreachDays = 0;
        country.isCrisisOrigin = true;

        eventsToday.push(
          {
            id: nextId(state, 'BRF'),
            day: state.day,
            channel: 'public',
            category: 'crisis',
            countryId: country.id,
            title: `[위기 발발 Stage ${startStage}] ${country.name} (${type})`,
            detail: `${country.name}에서 ${type} 위기가 공식 발발했습니다.`,
          },
          {
            id: nextId(state, 'BRF'),
            day: state.day,
            channel: 'classified',
            category: 'crisis',
            countryId: country.id,
            title: `위기 객체 생성 ${newCrisis.id} (${country.id}, Stage ${startStage})`,
            detail: `원인 지표: ${causePillar}${isAuthoritarianExplosion ? ' (권위주의 억압 폭발 직행)' : ''}.`,
          },
        );
      }
    }
  }

  // 2. Process existing active crises (sorted deterministically by id)
  const sortedCrises = [...state.activeCrises].sort((a, b) => compareAsciiId(a.id, b.id));
  const neighborMap = sortedCrises.length > 0 ? buildNeighborMap(state.links) : null;
  const survivingCrises: ActiveCrisis[] = [];

  for (const crisis of sortedCrises) {
    const country = countryMap.get(crisis.countryId);
    if (!country) continue;

    crisis.activeDays += 1;
    crisis.stageDays += 1;

    // Daily damage based on stage
    if (crisis.stage === 1) {
      country[crisis.causePillar] = clamp(
        country[crisis.causePillar] + CRISIS_DAILY_DAMAGE_S1,
        0,
        100,
      );
    } else if (crisis.stage === 2) {
      const secondary = getSecondaryPillarForStage2(crisis.type);
      country[crisis.causePillar] = clamp(
        country[crisis.causePillar] + CRISIS_DAILY_DAMAGE_S2,
        0,
        100,
      );
      country[secondary] = clamp(country[secondary] + CRISIS_DAILY_DAMAGE_S2, 0, 100);
    } else {
      country.politicalStability = clamp(
        country.politicalStability + CRISIS_DAILY_DAMAGE_S3,
        0,
        100,
      );
      country.economicHealth = clamp(country.economicHealth + CRISIS_DAILY_DAMAGE_S3, 0, 100);
      country.socialStability = clamp(country.socialStability + CRISIS_DAILY_DAMAGE_S3, 0, 100);
      country.geopoliticalSecurity = clamp(
        country.geopoliticalSecurity + CRISIS_DAILY_DAMAGE_S3,
        0,
        100,
      );
    }

    // Check resolution condition
    const minPillarNow = Math.min(
      country.politicalStability,
      country.economicHealth,
      country.socialStability,
      country.geopoliticalSecurity,
    );
    if (country[crisis.causePillar] >= CRISIS_RESOLVE_MIN_PILLAR && minPillarNow >= 45) {
      crisis.resolveHoldDays += 1;
    } else {
      crisis.resolveHoldDays = 0;
    }

    if (crisis.resolveHoldDays >= CRISIS_RESOLVE_HOLD_DAYS) {
      country.crisisCooldownDays = CRISIS_COOLDOWN_DAYS;
      country.isCrisisOrigin = false;
      const hadOfficialSupport = state.activeModifiers.some(
        (m) => m.countryId === country.id && m.remainingDays > 0,
      );
      if (hadOfficialSupport) {
        state.organization.legitimacy = clamp(state.organization.legitimacy + 1.5, 0, 100);
      }

      eventsToday.push({
        id: nextId(state, 'BRF'),
        day: state.day,
        channel: 'public',
        category: 'crisis',
        countryId: country.id,
        title: `[위기 종결] ${country.name} (${crisis.type})`,
        detail: `${country.name}의 ${crisis.type} 위기가 안정화 기준을 회복해 종결되었습니다.`,
      });
      continue;
    }

    // Check escalation
    const neighbors = neighborMap?.get(country.id) ?? [];
    let hasAnyNeighborCrisis = false;
    let hasNeighborStage2Plus = false;
    for (let j = 0; j < neighbors.length; j++) {
      const nStage = initialStageByCountry.get(neighbors[j]) ?? 0;
      if (nStage >= 1) hasAnyNeighborCrisis = true;
      if (nStage >= 2) hasNeighborStage2Plus = true;
    }

    const stabNow = calcCountryStability(country);

    if (
      crisis.stage === 1 &&
      crisis.stageDays >= CRISIS_ESCALATE_S1_TO_S2_DAYS &&
      (stabNow < 45 || hasAnyNeighborCrisis)
    ) {
      crisis.stage = 2;
      crisis.stageDays = 0;
      country.isCrisisOrigin = true;
      eventsToday.push({
        id: nextId(state, 'BRF'),
        day: state.day,
        channel: 'public',
        category: 'crisis',
        countryId: country.id,
        title: `[위기 격상 Stage 2] ${country.name} (${crisis.type})`,
        detail: `${country.name} 위기가 국가적 위기로 격상되어 인접국 전염이 활성화되었습니다.`,
      });
    } else if (
      crisis.stage === 2 &&
      crisis.stageDays >= CRISIS_ESCALATE_S2_TO_S3_DAYS &&
      hasNeighborStage2Plus
    ) {
      crisis.stage = 3;
      crisis.stageDays = 0;
      eventsToday.push({
        id: nextId(state, 'BRF'),
        day: state.day,
        channel: 'public',
        category: 'crisis',
        countryId: country.id,
        title: `[지역 연쇄 재앙 Stage 3] ${country.name}`,
        detail: `${country.name} 위기가 Stage 3 지역 연쇄 재앙으로 확대되었습니다.`,
      });
    }

    survivingCrises.push(crisis);
  }

  state.activeCrises = survivingCrises;

  // 3. Stronghold collapse loss condition (BF-1 §4.2 #3):
  // One-time -15 hiddenControl when CountryStability < 25 or Stage 3 prolonged (>= 10d)
  for (const country of sortedCountries) {
    const stabNow = calcCountryStability(country);
    const prolongedStage3 = state.activeCrises.some(
      (c) => c.countryId === country.id && c.stage === 3 && c.stageDays >= 10,
    );
    if ((stabNow < COLLAPSED_COUNTRY_THRESHOLD || prolongedStage3) && !country.collapsePenaltyApplied) {
      country.hiddenControl = clamp(country.hiddenControl - STRONGHOLD_COLLAPSE_HIDDEN_LOSS, 0, 100);
      country.collapsePenaltyApplied = true;
      eventsToday.push({
        id: nextId(state, 'BRF'),
        day: state.day,
        channel: 'classified',
        category: 'crisis',
        countryId: country.id,
        title: `거점 네트워크 손실 (${country.id})`,
        detail: `체제 붕괴/장기 Stage 3 여파로 hiddenControl -${STRONGHOLD_COLLAPSE_HIDDEN_LOSS} 이탈.`,
      });
    } else if (stabNow >= 30 && !prolongedStage3 && country.collapsePenaltyApplied) {
      country.collapsePenaltyApplied = false;
    }
  }
}
