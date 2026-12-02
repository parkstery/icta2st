/**
 * Deterministic 32-bit Mulberry32 PRNG + pure string/seed hash utilities.
 */
export function nextRandom(rngState: number): { value: number; nextState: number } {
  const nextState = (rngState + 0x6d2b79f5) >>> 0;
  let t = Math.imul(nextState ^ (nextState >>> 15), 1 | nextState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

/**
 * Deterministic 32-bit FNV-1a hash returning a signed unit float in [-1, +1].
 */
export function hashToUnitSigned(key: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const unit = (h >>> 0) / 4294967295; // [0, 1]
  return unit * 2 - 1; // [-1, +1]
}
