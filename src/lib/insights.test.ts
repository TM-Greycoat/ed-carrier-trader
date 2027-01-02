import { describe, expect, it } from 'vitest';
import { BODY_CARRIER_WARN, carriersNear, depletion, type Sample } from './insights';

const hourly = (values: number[], startMin = 600_000): Sample[] => values.map((v, i) => [startMin + i * 60, v]);

describe('carriersNear', () => {
  const traffic = { generatedAt: '', systems: { Sol: [0, 3, 5, 6, 400, 401] } };
  it('counts carriers within the distance tolerance', () => {
    expect(carriersNear(traffic, 'Sol', 2)).toBe(4);
    expect(carriersNear(traffic, 'Sol', 400)).toBe(2);
  });
  it('is unknown without data or a station distance', () => {
    expect(carriersNear(traffic, 'Nowhere', 2)).toBeNull();
    expect(carriersNear(traffic, 'Sol', null)).toBeNull();
    expect(carriersNear(null, 'Sol', 2)).toBeNull();
  });
  it('warns from 12 of 16', () => expect(BODY_CARRIER_WARN).toBe(12));
});

describe('depletion', () => {
  it('projects when a falling supply runs out', () => {
    const d = depletion(hourly([10000, 9000, 8000, 7000]), 7000)!;
    expect(d.perHour).toBeCloseTo(1000);
    expect(d.hoursLeft).toBeCloseTo(7);
  });
  it('restarts the window after a restock', () => {
    const d = depletion(hourly([1000, 900, 50000, 49000, 48000]), 48000)!;
    expect(d.samples).toBe(3);
    expect(d.perHour).toBeCloseTo(1000);
  });
  it('needs enough samples over enough time, and a falling trend', () => {
    expect(depletion(hourly([9000, 8000]), 8000)).toBeNull();
    expect(depletion([[0, 9000], [10, 8000], [20, 7000]], 7000)).toBeNull();
    expect(depletion(hourly([5000, 5000, 5000]), 5000)).toBeNull();
    expect(depletion(undefined, 5000)).toBeNull();
  });
  it('ignores estimates beyond three days', () => expect(depletion(hourly([100000, 99990, 99980]), 99980)).toBeNull());
});
