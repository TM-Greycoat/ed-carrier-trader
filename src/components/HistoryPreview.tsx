// Temporary design-review tab: candidate layouts for the History statistics report, fed with dummy trades.
import { useState } from 'react';
import type { MarketStation, Trade } from '../lib/types';
import { computeStats, RANGES, type Range, type Split, type Stats } from '../lib/stats';
import { mil, num } from '../lib/format';

const DAY = 864e5;
const station: MarketStation = {
  name: 'Station', system: 'System', x: 0, y: 0, z: 0, type: 'Coriolis Starport', largePads: 6, mediumPads: 4,
  distanceToArrival: 500, updated: new Date().toISOString(), price: 0, supply: 50000, demand: 50000,
};
const DUMMY: [string, number, number, number, number, number][] = [
  // commodity, buy, sell, units, days ago completed, days it took
  ['Silver', 4500, 49000, 18000, 1, 2], ['Gold', 8800, 52000, 25000, 3, 3], ['Tritium', 41900, 60500, 20000, 5, 1],
  ['Silver', 5200, 48000, 25000, 8, 2], ['Palladium', 13000, 60000, 12000, 11, 4], ['Gold', 9100, 51000, 25000, 15, 2],
  ['Agronomic Treatment', 3200, 26000, 25000, 19, 3], ['Silver', 4800, 47000, 22000, 24, 2], ['Tritium', 42500, 61000, 25000, 29, 1],
  ['Gold', 8500, 53000, 25000, 38, 3], ['Silver', 5000, 49500, 25000, 52, 2], ['Palladium', 12500, 59000, 15000, 67, 5],
  ['Agronomic Treatment', 3600, 25500, 20000, 81, 3], ['Gold', 9000, 50000, 25000, 96, 2],
];
const TRADES: Trade[] = DUMMY.map(([commodity, buy, sell, units, ago, took], i) => {
  const done = Date.now() - ago * DAY;
  return {
    id: `h${i}`, commodity, buy: { ...station, price: buy }, sell: { ...station, price: sell }, distanceLy: 62.4, units,
    carrierBuyPrice: buy + 10000, carrierSellPrice: sell - 10000 - Math.round((sell - buy) * 0.02),
    status: 'complete', startedAt: new Date(done - took * DAY).toISOString(), completedAt: new Date(done).toISOString(),
  };
});

const ROLES = [['loader', 'Loader', '#38bdf8'], ['carrier', 'Carrier', '#ff7100'], ['unloader', 'Unloader', '#4ade80']] as const;
const pct = (value: number, total: number) => (total > 0 ? (Math.max(0, value) / total) * 100 : 0);
const hours = (h: number | null) => (h == null ? '–' : h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(1)} d`);
const date = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

const facts = (s: Stats): [string, string][] => [
  ['Trades', num(s.count)], ['Tonnes moved', `${num(s.tonnes)} t`], ['Avg per trade', mil(s.perTrade.total)],
  ['Avg per day (30d)', mil(s.perDay30.total)], ['Best trade', s.best ? `${mil(s.best.profit.total)} ${s.best.trade.commodity}` : '–'], ['Avg time', hours(s.avgDurationHours)],
];

function Bars({ s }: { s: Stats }) {
  const max = Math.max(1, ...s.buckets.map((b) => b.total));
  return (
    <>
      <div className="bars" role="img" aria-label="Profit per period">
        {s.buckets.map((b) => <div key={b.start} className="bar" title={`${date(b.start)}: ${mil(b.total)}`}><div style={{ height: `${(b.total / max) * 100}%` }} /></div>)}
      </div>
      <div className="row muted"><small>{date(s.buckets[0].start)}</small><small>now</small></div>
    </>
  );
}

function SplitBar({ split }: { split: Split }) {
  return (
    <>
      <div className="rp-split">{ROLES.map(([k, , colour]) => <div key={k} style={{ width: `${pct(split[k], split.total)}%`, background: colour }} />)}</div>
      <div className="cols3">{ROLES.map(([k, label, colour]) => <div key={k}><small><span className="rp-dot" style={{ background: colour }} />{label}</small>{mil(split[k])}</div>)}</div>
    </>
  );
}

function Headline({ s }: { s: Stats }) {
  return (
    <>
      <div className="card rp-hero"><small>Total profit</small><b>{mil(s.sum.total)}</b><SplitBar split={s.sum} /></div>
      <div className="tiles">{facts(s).map(([label, value]) => <div className="card" key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
      <div className="card"><small>Profit over time</small><Bars s={s} /></div>
    </>
  );
}

const TABS = ['Overview', 'Trend', 'Commodities'] as const;

function Tabbed({ s }: { s: Stats }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Overview');
  return (
    <div className="card">
      <div className="rp-tabs" role="group" aria-label="Report section">
        {TABS.map((t) => <button key={t} className={tab === t ? 'on' : ''} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      {tab === 'Overview' && (
        <>
          <table className="rp-table">
            <tbody>
              <tr><th>Total profit</th><td className="profit">{mil(s.sum.total)}</td></tr>
              {facts(s).map(([label, value]) => <tr key={label}><th>{label}</th><td>{value}</td></tr>)}
            </tbody>
          </table>
          <SplitBar split={s.sum} />
        </>
      )}
      {tab === 'Trend' && <Bars s={s} />}
      {tab === 'Commodities' && (
        <table className="rp-table">
          <thead><tr><th>Commodity</th><th>Trades</th><th>Profit</th><th>Share</th></tr></thead>
          <tbody>{s.commodities.map((c) => <tr key={c.name}><th>{c.name}</th><td>{c.count}</td><td>{mil(c.total)}</td><td>{Math.round(pct(c.total, s.sum.total))}%</td></tr>)}</tbody>
        </table>
      )}
    </div>
  );
}

function Visual({ s }: { s: Stats }) {
  const loader = pct(s.sum.loader, s.sum.total);
  const carrier = loader + pct(s.sum.carrier, s.sum.total);
  const [blue, orange, green] = ROLES.map((r) => r[2]);
  const top = Math.max(1, ...s.commodities.map((c) => c.total));
  return (
    <>
      <div className="card rp-visual">
        <div className="rp-donut" style={{ background: s.sum.total > 0 ? `conic-gradient(${blue} 0 ${loader}%, ${orange} 0 ${carrier}%, ${green} 0)` : '#222836' }}>
          <div><b>{mil(s.sum.total)}</b><small>{num(s.count)} trades</small></div>
        </div>
        <div>{ROLES.map(([k, label, colour]) => <div key={k}><span className="rp-dot" style={{ background: colour }} />{label} <strong>{mil(s.sum[k])}</strong> <span className="muted">{Math.round(pct(s.sum[k], s.sum.total))}%</span></div>)}</div>
      </div>
      <div className="card">
        <small>Commodity leaderboard</small>
        {s.commodities.map((c, i) => (
          <div className="rp-rank" key={c.name} style={{ '--share': `${(c.total / top) * 100}%` } as React.CSSProperties}>
            <span>{i + 1}. {c.name}</span><strong>{mil(c.total)}</strong>
          </div>
        ))}
      </div>
      <div className="card"><small>Profit over time</small><Bars s={s} /></div>
      <p className="muted">{num(s.tonnes)} t moved · {mil(s.perTrade.total)} per trade · {mil(s.perDay30.total)} per day · avg {hours(s.avgDurationHours)}</p>
    </>
  );
}

const LAYOUTS = [
  { key: 'headline', label: '1 · Headline', View: Headline },
  { key: 'tabs', label: '2 · Tabbed tables', View: Tabbed },
  { key: 'visual', label: '3 · Visual', View: Visual },
];

export function HistoryPreview() {
  const [layout, setLayout] = useState(LAYOUTS[0]);
  const [range, setRange] = useState<Range>('30');
  const s = computeStats(TRADES, range);
  return (
    <>
      <p className="muted">Temporary design review: 3 layouts for the statistics report, with dummy trades. Figures are in millions of credits (m).</p>
      <span className="seg range" role="group" aria-label="Report layout">
        {LAYOUTS.map((l) => <button key={l.key} className={layout === l ? 'on' : ''} aria-pressed={layout === l} onClick={() => setLayout(l)}>{l.label}</button>)}
      </span>
      <span className="seg range" role="group" aria-label="History range">
        {RANGES.map((r) => <button key={r.key} className={range === r.key ? 'on' : ''} onClick={() => setRange(r.key)}>{r.label}</button>)}
      </span>
      <layout.View s={s} />
    </>
  );
}
