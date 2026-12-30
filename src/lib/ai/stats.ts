import type { DistributionStats } from "@/lib/types";

export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

export function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  const variance =
    values.reduce((acc, v) => acc + (v - m) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

export function quantile(values: number[], q: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const next = sorted[base + 1];
  return next !== undefined ? sorted[base] + rest * (next - sorted[base]) : sorted[base];
}

export function median(values: number[]): number {
  return quantile(values, 0.5);
}

export function mad(values: number[]): number {
  if (values.length === 0) return 0;
  const med = median(values);
  const absDevs = values.map((v) => Math.abs(v - med));
  return median(absDevs);
}

/**
 * Iglewicz–Hoaglin modified z-score using MAD.
 * Falls back to scaled IQR (IQR / 1.349) or a safe floor when MAD == 0
 * to avoid division-by-zero on low-variance routines.
 */
export function robustZScore(
  observed: number,
  referenceValues: number[],
  minScale = 1
): number {
  if (referenceValues.length < 3) return 0;
  const med = median(referenceValues);
  const m = mad(referenceValues);
  if (m > 0) {
    return (0.6745 * (observed - med)) / m;
  }
  const q1 = quantile(referenceValues, 0.25);
  const q3 = quantile(referenceValues, 0.75);
  const iqrScale = (q3 - q1) / 1.349;
  const denom = Math.max(iqrScale, minScale);
  return (observed - med) / denom;
}

export function computeDistribution(
  values: number[],
  iqrMultiplier = 1.5
): DistributionStats {
  if (values.length === 0) {
    return {
      count: 0,
      mean: 0,
      median: 0,
      stdDev: 0,
      mad: 0,
      q1: 0,
      q3: 0,
      iqr: 0,
      min: 0,
      max: 0,
      lowerFence: 0,
      upperFence: 0,
    };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  return {
    count: sorted.length,
    mean: round2(mean(sorted)),
    median: round2(median(sorted)),
    stdDev: round2(stdDev(sorted)),
    mad: round2(mad(sorted)),
    q1: round2(q1),
    q3: round2(q3),
    iqr: round2(iqr),
    min: round2(sorted[0]),
    max: round2(sorted[sorted.length - 1]),
    lowerFence: round2(q1 - iqrMultiplier * iqr),
    upperFence: round2(q3 + iqrMultiplier * iqr),
  };
}

/**
 * Ordinary Least Squares linear slope per index step (per day for daily series).
 */
export function linearSlope(values: number[]): number {
  const n = values.length;
  if (n < 2) return 0;
  const xMean = (n - 1) / 2;
  const yMean = mean(values);
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = i - xMean;
    num += dx * (values[i] - yMean);
    den += dx * dx;
  }
  return den === 0 ? 0 : round2(num / den);
}

/**
 * Cohen's d effect size between baseline and recent windows (recent - baseline).
 */
export function cohensD(baseline: number[], recent: number[]): number {
  if (baseline.length < 2 || recent.length < 2) return 0;
  const bMean = mean(baseline);
  const rMean = mean(recent);
  const bVar = stdDev(baseline) ** 2;
  const rVar = stdDev(recent) ** 2;
  const pooledDen = Math.max(1, baseline.length + recent.length - 2);
  const pooled = Math.sqrt(
    ((baseline.length - 1) * bVar + (recent.length - 1) * rVar) / pooledDen
  );
  if (pooled < 1e-6) return rMean === bMean ? 0 : rMean > bMean ? 2 : -2;
  return round2((rMean - bMean) / pooled);
}

/**
 * Cosine similarity between two 24-hour activity profiles, mapped to 0..100%.
 * Rewards matching timing of everyday routines regardless of small volume noise.
 */
export function profileSimilarityPct(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  if (magA === 0 && magB === 0) return 100;
  if (magA === 0 || magB === 0) return 0;
  const sim = dot / (Math.sqrt(magA) * Math.sqrt(magB));
  return Math.max(0, Math.min(100, Math.round(sim * 100)));
}

export function hourlyVectorFromBuckets5Min(buckets5Min: number[]): number[] {
  const hours = new Array<number>(24).fill(0);
  for (let b = 0; b < Math.min(288, buckets5Min.length); b++) {
    const h = Math.floor((b * 5) / 60);
    if (h >= 0 && h < 24) {
      hours[h] += buckets5Min[b];
    }
  }
  return hours;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}
