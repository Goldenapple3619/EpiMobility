export type Rng = () => number;

/** Générateur pseudo-aléatoire déterministe (mulberry32) : même seed = même suite */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Tirage selon une loi normale (Box-Muller) */
export function nextNormal(rng: Rng, mean: number, deviation: number): number {
  const u = Math.max(rng(), Number.EPSILON);
  const v = rng();
  return mean + deviation * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Borne une valeur entre min et max */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Arrondi à un pas donné (5 points, 0.5 bande, 0.01...) */
export function roundToStep(value: number, step: number): number {
  const decimals = (step.toString().split('.')[1] ?? '').length;
  return Number((Math.round(value / step) * step).toFixed(decimals));
}

/** Tire un index selon des poids */
export function pickWeighted(rng: Rng, weights: number[]): number {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let target = rng() * total;
  for (let index = 0; index < weights.length; index += 1) {
    target -= weights[index] ?? 0;
    if (target < 0) {
      return index;
    }
  }
  return weights.length - 1;
}

/** Tire `count` index distincts selon des poids */
export function sampleWithoutReplacement(rng: Rng, weights: number[], count: number): number[] {
  const remaining = [...weights];
  const picked: number[] = [];
  while (picked.length < count) {
    const index = pickWeighted(rng, remaining);
    picked.push(index);
    remaining[index] = 0;
  }
  return picked;
}
