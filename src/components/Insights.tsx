import { createContext, useContext } from 'react';
import type { MarketStation } from '../lib/types';
import { BODY_CARRIER_MAX, BODY_CARRIER_WARN, carriersNear, depletion, supplyKey, type SupplyData, type TrafficData } from '../lib/insights';
import { num } from '../lib/format';

interface Insights { traffic: TrafficData | null; supply: SupplyData | null }
export const InsightsContext = createContext<Insights>({ traffic: null, supply: null });

/** Warns when many carriers sit at about the same distance from the star as this station (likely the same orbital body). */
export function CrowdBadge({ s }: { s: Pick<MarketStation, 'system' | 'distanceToArrival'> }) {
  const { traffic } = useContext(InsightsContext);
  const n = carriersNear(traffic, s.system, s.distanceToArrival);
  if (n == null || n < BODY_CARRIER_WARN) return null;
  const full = n >= BODY_CARRIER_MAX;
  return (
    <small className={`crowd${full ? ' full' : ''}`} title="Carriers at a similar distance from the star as this station. An orbital body holds at most 16, so the body may be full.">
      ⚓ ~{n}/{BODY_CARRIER_MAX} carriers nearby{full ? ' · body may be full' : ''}
    </small>
  );
}

/** Estimated time until a buy station's supply runs out (or a sell station's demand fills), from recent market updates. */
export function DepletionHint({ s, commodity, kind, stock }: { s: Pick<MarketStation, 'system' | 'name'>; commodity: string; kind: 'buy' | 'sell'; stock: number }) {
  const { supply } = useContext(InsightsContext);
  const d = depletion(supply?.series[supplyKey(s.system, s.name, commodity, kind)], stock);
  if (!d) return null;
  const h = d.hoursLeft;
  const when = h < 1 ? 'under 1 h' : h < 48 ? `~${Math.round(h)} h` : `~${(h / 24).toFixed(1)} d`;
  return (
    <small className={`deplete${h < 6 ? ' soon' : ''}`} title={`Based on ${d.samples} market updates since the last restock`}>
      ⏳ {kind === 'buy' ? 'empty' : 'full'} in {when} · {num(Math.round(d.perHour))} t/h
    </small>
  );
}
