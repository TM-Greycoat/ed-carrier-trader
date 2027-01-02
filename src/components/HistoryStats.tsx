import { computeStats, type Split, type Stats } from '../lib/stats';
import type { Range } from '../lib/stats';
import { mil, num } from '../lib/format';
import type { Trade } from '../lib/types';

const ROLES = [['loader', 'Loader', 'var(--buy)'], ['carrier', 'Carrier', 'var(--acc)'], ['unloader', 'Unloader', 'var(--good)']] as const;
const pct = (value: number, total: number) => (total > 0 ? (Math.max(0, value) / total) * 100 : 0);
const hours = (h: number | null) => (h == null ? '–' : h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(1)} d`);
const date = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

const facts = (s: Stats): [string, string][] => [
  ['Trades', num(s.count)], ['Tonnes moved', `${num(s.tonnes)} t`], ['Avg per trade', mil(s.perTrade.total)],
  ['Avg per day (30d)', mil(s.perDay30.total)], ['Best trade', s.best ? `${mil(s.best.profit.total)} ${s.best.trade.commodity}` : '–'], ['Avg time', hours(s.avgDurationHours)],
];

function SplitBar({ split }: { split: Split }) {
  return (
    <>
      <div className="rp-split">{ROLES.map(([k, , colour]) => <div key={k} style={{ width: `${pct(split[k], split.total)}%`, background: colour }} />)}</div>
      <div className="cols3">{ROLES.map(([k, label, colour]) => <div key={k}><small><span className="rp-dot" style={{ background: colour }} />{label}</small>{mil(split[k])}</div>)}</div>
    </>
  );
}

function Leaderboard({ s }: { s: Stats }) {
  const top = Math.max(1, ...s.commodities.map((c) => c.total));
  return (
    <div className="card">
      <small>Commodity leaderboard</small>
      {s.commodities.map((c, i) => (
        <div className="rp-rank" key={c.name} style={{ '--share': `${(c.total / top) * 100}%` } as React.CSSProperties}>
          <span>{i + 1}. {c.name} <span className="muted">({c.count})</span></span><strong>{mil(c.total)}</strong>
        </div>
      ))}
    </div>
  );
}

function ProfitChart({ s }: { s: Stats }) {
  const max = Math.max(1, ...s.buckets.map((b) => b.total));
  const step = Math.ceil(s.buckets.length / 6); // keep the date labels from crowding
  return (
    <div className="card">
      <small>Profit over time</small>
      <div className="chart" role="img" aria-label="Profit per period">
        <div className="y-axis"><span>{mil(max)}</span><span>{mil(max / 2)}</span><span>0</span></div>
        <div className="plot">
          {s.buckets.map((b) => <div key={b.start} className="bar" title={`${date(b.start)}: ${mil(b.total)}`}><div style={{ height: `${(b.total / max) * 100}%` }} /></div>)}
        </div>
        <div className="x-axis">
          {s.buckets.map((b, i) => <span key={b.start}>{i % step === 0 ? date(b.start) : ''}</span>)}
        </div>
      </div>
    </div>
  );
}

export function HistoryStats({ trades, range }: { trades: Trade[]; range: Range }) {
  const s = computeStats(trades, range);
  return (
    <>
      <div className="card rp-hero"><small>Total profit</small><b>{mil(s.sum.total)}</b><SplitBar split={s.sum} /></div>
      <div className="tiles">{facts(s).map(([label, value]) => <div className="card" key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
      {!!s.commodities.length && <Leaderboard s={s} />}
      <ProfitChart s={s} />
      <p className="hint">All profit figures are in millions of credits (m).</p>
    </>
  );
}
