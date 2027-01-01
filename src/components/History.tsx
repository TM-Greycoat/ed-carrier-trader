import { useState } from 'react';
import type { Settings, Trade } from '../lib/types';
import { inRange, RANGES, type Range } from '../lib/stats';
import { HistoryStats } from './HistoryStats';
import { HistoryTable } from './HistoryTable';

interface Props {
  trades: Trade[]; // completed trades
  settings: Settings;
  onChange: (t: Trade) => void;
  onDelete: (id: string) => void;
}

export function History({ trades, settings, onChange, onDelete }: Props) {
  const [range, setRange] = useState<Range>('30');
  const shown = inRange(trades, range);
  return (
    <>
      <span className="seg range" role="group" aria-label="History range">
        {RANGES.map((r) => <button key={r.key} className={range === r.key ? 'on' : ''} onClick={() => setRange(r.key)}>{r.label}</button>)}
      </span>
      <HistoryStats trades={trades} range={range} />
      {shown.length
        ? <HistoryTable settings={settings} trades={shown} onChange={onChange} onDelete={onDelete} />
        : <p className="muted">{trades.length ? 'No trades completed in this range.' : 'No completed trades yet.'}</p>}
    </>
  );
}
