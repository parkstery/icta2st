import {
  BF_STRONGHOLD_THRESHOLD,
  CLUSTER_PENALTY_CAP,
  CLUSTER_PENALTY_PER_CLUSTER,
  COLLAPSED_COUNTRY_THRESHOLD,
  COLLAPSED_PENALTY_CAP,
  COLLAPSED_PENALTY_PER_COUNTRY,
  CRISIS_NODE_STABILITY_THRESHOLD,
  EXPOSURE_DISSOLUTION,
  EXPOSURE_TIER1_MIN,
  EXPOSURE_TIER2_MIN,
  EXPOSURE_TIER3_MIN,
  WEAKEST_LINK_PENALTY_COEFF,
  WEAKEST_LINK_THRESHOLD,
  clamp,
} from './constants';
import type { ActiveCrisis, Country, CountryId, ExposureTier, Link } from './types';

export function calcCountryStability(country: Pick<
  Country,
  'politicalStability' | 'economicHealth' | 'socialStability' | 'geopoliticalSecurity'
>): number {
  const base =
    0.28 * country.politicalStability +
    0.28 * country.economicHealth +
    0.26 * country.socialStability +
    0.18 * country.geopoliticalSecurity;

  const minPillar = Math.min(
    country.politicalStability,
    country.economicHealth,
    country.socialStability,
    country.geopoliticalSecurity,
  );

  const penalty = Math.max(0, WEAKEST_LINK_PENALTY_COEFF * (WEAKEST_LINK_THRESHOLD - minPillar));
  return clamp(base - penalty, 0, 100);
}

export function getMaxCrisisStageForCountry(
  countryId: CountryId,
  activeCrises: readonly ActiveCrisis[],
): number {
  let maxStage = 0;
  for (const crisis of activeCrises) {
    if (crisis.countryId === countryId && crisis.stage > maxStage) {
      maxStage = crisis.stage;
    }
  }
  return maxStage;
}

function countConnectedCrisisClustersFromNodes(
  crisisNodes: CountryId[],
  links: readonly Link[],
): number {
  if (crisisNodes.length < 2) {
    return 0;
  }

  const crisisSet = new Set<CountryId>(crisisNodes);
  // Deterministic undirected adjacency over border and trade links between crisis nodes
  const adjacency = new Map<CountryId, CountryId[]>();
  for (const id of crisisNodes) {
    adjacency.set(id, []);
  }

  for (let i = 0; i < links.length; i++) {
    const link = links[i];
    if (link.type !== 'border' && link.type !== 'trade') {
      continue;
    }
    if (crisisSet.has(link.from) && crisisSet.has(link.to)) {
      adjacency.get(link.from)!.push(link.to);
      adjacency.get(link.to)!.push(link.from);
    }
  }

  const visited = new Set<CountryId>();
  let clusterCount = 0;
  crisisNodes.sort();

  for (const startId of crisisNodes) {
    if (visited.has(startId)) continue;
    const queue: CountryId[] = [startId];
    visited.add(startId);
    let size = 0;

    for (let head = 0; head < queue.length; head++) {
      const curr = queue[head];
      size++;
      const neighbors = adjacency.get(curr) ?? [];
      for (let j = 0; j < neighbors.length; j++) {
        const next = neighbors[j];
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }

    if (size >= 2) {
      clusterCount++;
    }
  }

  return clusterCount;
}

export function countConnectedCrisisClusters(
  countries: readonly Country[],
  links: readonly Link[],
  activeCrises: readonly ActiveCrisis[],
): number {
  const crisisNodes: CountryId[] = [];
  for (let i = 0; i < countries.length; i++) {
    const country = countries[i];
    const stab = calcCountryStability(country);
    const maxStage = getMaxCrisisStageForCountry(country.id, activeCrises);
    if (stab < CRISIS_NODE_STABILITY_THRESHOLD || maxStage >= 2) {
      crisisNodes.push(country.id);
    }
  }
  return countConnectedCrisisClustersFromNodes(crisisNodes, links);
}

function compareCountryIdAsc(a: Country, b: Country): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function calcGlobalStability(
  countries: readonly Country[],
  links: readonly Link[],
  activeCrises: readonly ActiveCrisis[],
): number {
  const sorted = [...countries].sort(compareCountryIdAsc);
  let weightedSum = 0;
  let weightTotal = 0;
  let collapsedCount = 0;
  const crisisNodes: CountryId[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const c = sorted[i];
    const stab = calcCountryStability(c);
    weightedSum += stab * c.globalWeight;
    weightTotal += c.globalWeight;
    if (stab < COLLAPSED_COUNTRY_THRESHOLD) {
      collapsedCount++;
    }
    const maxStage = getMaxCrisisStageForCountry(c.id, activeCrises);
    if (stab < CRISIS_NODE_STABILITY_THRESHOLD || maxStage >= 2) {
      crisisNodes.push(c.id);
    }
  }

  const weightedAvg = weightTotal > 0 ? weightedSum / weightTotal : 0;
  const collapsedPenalty = Math.min(
    COLLAPSED_PENALTY_CAP,
    COLLAPSED_PENALTY_PER_COUNTRY * collapsedCount,
  );
  const clusterCount = countConnectedCrisisClustersFromNodes(crisisNodes, links);
  const clusterPenalty = Math.min(CLUSTER_PENALTY_CAP, CLUSTER_PENALTY_PER_CLUSTER * clusterCount);

  return clamp(weightedAvg - collapsedPenalty - clusterPenalty, 0, 100);
}

export function calcGlobalDominance(countries: readonly Country[]): number {
  const sorted = [...countries].sort(compareCountryIdAsc);
  let weightedSum = 0;
  let weightTotal = 0;
  for (let i = 0; i < sorted.length; i++) {
    const c = sorted[i];
    weightedSum += c.hiddenControl * c.globalWeight;
    weightTotal += c.globalWeight;
  }
  return weightTotal > 0 ? clamp(weightedSum / weightTotal, 0, 100) : 0;
}

export function countStrongholds(countries: readonly Country[]): number {
  let count = 0;
  for (const c of countries) {
    if (c.hiddenControl >= BF_STRONGHOLD_THRESHOLD) {
      count++;
    }
  }
  return count;
}

export function getExposureTier(globalExposure: number): ExposureTier {
  if (globalExposure >= EXPOSURE_DISSOLUTION) return 4;
  if (globalExposure >= EXPOSURE_TIER3_MIN) return 3;
  if (globalExposure >= EXPOSURE_TIER2_MIN) return 2;
  if (globalExposure >= EXPOSURE_TIER1_MIN) return 1;
  return 0;
}
