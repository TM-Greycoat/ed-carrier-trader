import type { MarketData, Opportunity, Settings, Trade } from '../lib/types';
import { newTrade } from '../lib/trades';
import { ageLabel } from '../lib/format';
import { Card, NumInput } from './Card';

interface Props {
  data: MarketData | null;
  error: string;
  opps: Opportunity[];
  settings: Settings;
  activeIds: Set<string>;
  onReload: () => void;
  onSelect: (t: Trade) => void;
  onSettings: (s: Settings) => void;
}

export function Opportunities({ data, error, opps, settings, activeIds, onReload, onSelect, onSettings }: Props) {
  const num_ = (label: string, key: 'radiusLy' | 'minSupply' | 'minDemand' | 'maxAgeDays') => (
    <label>{label}<NumInput value={settings[key]} onChange={(n) => onSettings({ ...settings, [key]: n })} /></label>
  );
  return (
    <>
      <details className="filters">
        <summary>Trade filters</summary>
        <div className="card">
          <div className="grid">
            {num_('Max buy→sell distance (ly)', 'radiusLy')}
            {num_('Max data age (days)', 'maxAgeDays')}
            {num_('Min supply (t)', 'minSupply')}
            {num_('Min demand (t)', 'minDemand')}
          </div>
          <label style={{ marginTop: 8 }}>Landing pads (M includes L)
            <span className="seg">
              {(['L', 'M'] as const).map((p) => (
                <button key={p} className={settings.padSize === p ? 'on' : ''} onClick={() => onSettings({ ...settings, padSize: p })}>{p}</button>
              ))}
            </span>
          </label>
        </div>
      </details>
      <p className="muted">
        {data ? `Data generated ${ageLabel(data.generatedAt)} ago · ` : ''}
        {data ? `${opps.length} routes` : ''} <button onClick={onReload}>Refresh</button>
      </p>
      {error && <p className="err">{error}</p>}
      {!data && !error && <p>Loading…</p>}
      {opps.slice(0, 100).map((o) => {
        const dup = activeIds.has(o.id);
        return (
          <Card key={o.id} className={dup ? 'dup' : undefined} commodity={o.commodity} buy={o.buy} sell={o.sell} total={o.totalProfit} distanceLy={o.distanceLy} units={o.units}
            headerAction={<button className="add" disabled={dup} aria-label={dup ? 'Already active' : `Select ${o.commodity} trade`} title={dup ? 'Already active' : 'Select trade'} onClick={() => onSelect(newTrade(o))}>+</button>} />
        );
      })}
      {data && opps.length === 0 && <p>No routes match your settings. Try lowering the minimum profit/stock or raising the max data age.</p>}
    </>
  );
}
