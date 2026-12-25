import type { MarketData, Opportunity, Settings, Trade } from '../lib/types';
import { newTrade } from '../lib/trades';
import { ageClass, ageLabel, cr, num } from '../lib/format';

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
        <div className="card" key={o.id}>
          <div className="row">
            <strong>{o.commodity}</strong>
            <span className="profit">{cr(o.profitPerTonne)}/t · {cr(o.totalProfit)}</span>
          </div>
          <div className="cols">
            <Leg label="Buy" s={o.buy} stock={`supply ${num(o.buy.supply)}`} price={o.buy.price} />
            <Leg label="Sell" s={o.sell} stock={`demand ${num(o.sell.demand)}`} price={o.sell.price} />
          </div>
          <div className="row muted">
            <span>{o.distanceLy.toFixed(1)} ly · {num(o.units)} t</span>
            <button onClick={() => onSelect(newTrade(o, settings))}>Select</button>
          </div>
        </div>
      ))}
      {data && opps.length === 0 && <p>No routes match your settings. Try lowering the minimum profit/stock or raising the max data age.</p>}
    </>
  );
}

function Leg({ label, s, stock, price }: { label: string; s: Opportunity['buy']; stock: string; price: number }) {
  return (
    <div>
      <div className="muted">{label}</div>
      <div>{s.name}</div>
      <div className="muted">{s.system} · {s.type}{s.distanceToArrival != null && ` · ${num(s.distanceToArrival)} ls`}</div>
      <div>{cr(price)} · {stock}</div>
      <div className={`age ${ageClass(s.updated)}`}>updated {ageLabel(s.updated)} ago</div>
    </div>
  );
}
