/** 确定性随机数：同种子同序列 */
export interface Rng {
  next(): number;
  nextInt(min: number, maxExclusive: number): number;
}

export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    nextInt(min, maxExclusive) {
      return min + Math.floor(next() * (maxExclusive - min));
    },
  };
}
