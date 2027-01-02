// Derived hints from the pipeline's traffic.json and supply.json.

// An orbital body holds at most 16 fleet carriers; warn before it is full.
export const BODY_CARRIER_MAX = 16;
export const BODY_CARRIER_WARN = 12;
export const BODY_CARRIER_FULL_WARN = 15; // "may be full"
// Spansh gives no body for carriers, so "same body" is approximated by a similar distance from the arrival star.
export const BODY_TOLERANCE_LS = 5;

export interface TrafficData {
  generatedAt: string;
  systems: Record<string, number[]>; // system -> distance to arrival (ls) of each recently active carrier
}

export function carriersNear(traffic: TrafficData | null, system: string, distanceLs: number | null | undefined): number | null {
  const list = traffic?.systems[system];
  if (!list || distanceLs == null) return null;
  return list.filter((d) => Math.abs(d - distanceLs) <= BODY_TOLERANCE_LS).length;
}

export type Sample = [minutes: number, tonnes: number];
export interface SupplyData {
  generatedAt: string;
  series: Record<string, Sample[]>; // supplyKey -> samples, oldest first
}

export const supplyKey = (system: string, station: string, commodity: string) => `${system}|${station}|${commodity}`;

export const MIN_SAMPLES = 3;
export const MIN_SPAN_H = 2;
export const MAX_HOURS = 72;

export interface Depletion { hoursLeft: number; perHour: number; samples: number }

/** Least-squares trend over the samples since the last upward jump. Returns null unless the stock is clearly falling. */
export function depletion(samples: Sample[] | undefined, stock: number): Depletion | null {
  if (!samples || stock <= 0) return null;
  let start = 0;
  for (let i = 1; i < samples.length; i++) if (samples[i][1] > samples[i - 1][1]) start = i;
  const w = samples.slice(start);
  if (w.length < MIN_SAMPLES || (w[w.length - 1][0] - w[0][0]) / 60 < MIN_SPAN_H) return null;
  const t = w.map(([m]) => m / 60);
  const mt = t.reduce((a, b) => a + b, 0) / w.length;
  const mv = w.reduce((a, [, v]) => a + v, 0) / w.length;
  let num = 0;
  let den = 0;
  w.forEach(([, v], i) => { num += (t[i] - mt) * (v - mv); den += (t[i] - mt) ** 2; });
  const slope = num / den;
  if (!(slope < 0)) return null;
  const hoursLeft = stock / -slope;
  return hoursLeft > MAX_HOURS ? null : { hoursLeft, perHour: -slope, samples: w.length };
}
