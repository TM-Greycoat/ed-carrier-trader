import { useState } from 'react';
import { computeStats, type Range, type Split } from '../lib/stats';
import { mil, num } from '../lib/format';
import type { Trade } from '../lib/types';

const row = (label: string, s: Split | null) => (
  <tr>
    <th scope="row">{label}</th>
    {(['total', 'loader', 'carrier', 'unloader'] as const).map((k) => <td key={k}>{s ? mil(s[k]) : '–'}</td>)}
  </tr>
);

const hours = (h: number) => (h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(1)} d`);

export function HistoryStats({ trades, range }: { trades: Trade[]; range: Range }) {
  const [open, setOpen] = useState(false);
  const s = computeStats(trades, range);
  const max = Math.max(1, ...s.buckets.map((b) => b.total));
  const maxC = Math.max(1, ...s.commodities.map((c) => c.total));
  const dateLabel = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  return (
    <div className="card stats">
      <button className="collapse" aria-expanded={open} onClick={() => setOpen(!open)}>
        <strong><span className="chev">{open ? '▾' : '▸'}</span>Statistics</strong>
        <span className="muted">{num(s.count)} trades · {mil(s.sum.total)}</span>
      </button>
      {open && (
        <>
          <p className="unit muted">All profit figures in millions of credits (m).</p>
          <table className="stats-table">
            <thead>
              <tr><th /><th>Combined</th><th>Loader</th><th>Carrier</th><th>Unloader</th></tr>
            </thead>
            <tbody>
              {row('Total profit', s.sum)}
              {row('Avg per trade', s.count ? s.perTrade : null)}
              {row('Avg per day (last 30 days)', s.perDay30)}
              {s.best && row(`Best trade (${s.best.trade.commodity})`, s.best.profit)}
            </tbody>
          </table>
          <div className="tiles">
            <div><div className="muted">Trades</div>{num(s.count)}</div>
            <div><div className="muted">Tonnes moved</div>{num(s.tonnes)} t</div>
            <div><div className="muted">Avg time to complete</div>{s.avgDurationHours == null ? '–' : hours(s.avgDurationHours)}</div>
          </div>
          <h3>Total profit per {range === '7' ? 'day' : 'week'}</h3>
          <div className="bars" role="img" aria-label="Profit per period">
            {s.buckets.map((b) => (
              <div key={b.start} className="bar" title={`${dateLabel(b.start)}: ${mil(b.total)}`}>
                <div style={{ height: `${(b.total / max) * 100}%` }} />
              </div>
            ))}
          </div>
          <div className="row muted"><small>{dateLabel(s.buckets[0].start)}</small><small>now</small></div>
          {!!s.commodities.length && (
            <>
              <h3>Top commodities</h3>
              {s.commodities.map((c) => (
                <div key={c.name} className="hbar">
                  <div className="row"><span>{c.name} <span className="muted">({c.count})</span></span><span>{mil(c.total)}</span></div>
                  <div className="share"><div style={{ width: `${(c.total / maxC) * 100}%` }} /></div>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
