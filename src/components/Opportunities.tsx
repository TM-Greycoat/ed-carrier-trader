import type { MarketData, Opportunity, Settings, Trade } from '../lib/types';
import { newTrade } from '../lib/trades';
import { ageLabel, num } from '../lib/format';
import { Card } from './Card';

interface Props {
  data: MarketData | null;
  error: string;
  opps: Opportunity[];
  settings: Settings;
  onReload: () => void;
  onSelect: (t: Trade) => void;
}

export function Opportunities({ data, error, opps, settings, onReload, onSelect }: Props) {
  return (
    <>
      <p className="muted">
        {data ? `Data generated ${ageLabel(data.generatedAt)} ago · ` : ''}
        {data ? `${opps.length} routes` : ''} <button onClick={onReload}>Refresh</button>
      </p>
      {error && <p className="err">{error}</p>}
      {!data && !error && <p>Loading…</p>}
      {opps.slice(0, 100).map((o) => (
        <Card key={o.id} commodity={o.commodity} buy={o.buy} sell={o.sell} total={o.totalProfit}>
          <div className="row muted">
            <span>{o.distanceLy.toFixed(1)} ly · {num(o.units)} t</span>
            <button onClick={() => onSelect(newTrade(o, settings))}>Select</button>
          </div>
        </Card>
      ))}
      {data && opps.length === 0 && <p>No routes match your settings. Try lowering the minimum profit/stock or raising the max data age.</p>}
    </>
  );
}
