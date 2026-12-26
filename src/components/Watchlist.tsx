import { useState } from 'react';
import type { MarketStation, Settings } from '../lib/types';
import { evaluateWatch, STOCK_TIERS, stockLabel, watchRule, type Watch, type WatchData } from '../lib/watch';
import { ageClass, ageLabel, cr, num } from '../lib/format';
import { ConfirmButton, NumInput, TrashIcon } from './Card';

interface Props {
  watches: Watch[];
  data: WatchData | null;
  settings: Settings;
  onChange: (w: Watch[]) => void;
}

function Match({ s, side }: { s: MarketStation; side: 'buy' | 'sell' }) {
  return (
    <div className={`leg ${side}`} style={{ gridTemplateColumns: '1fr auto' }}>
      <div>
        {s.name}
        <small>{s.system} · {s.largePads > 0 ? 'L' : 'M'} pads{s.distanceToArrival != null && ` · ${num(s.distanceToArrival)} ls`}</small>
      </div>
      <div className="r">
        <span className="profit">{cr(s.price)}</span>
        <small>{num(side === 'buy' ? s.supply : s.demand)} {side === 'buy' ? 'supply' : 'demand'}</small>
        <span className={`age ${ageClass(s.updated)}`}>● {ageLabel(s.updated)} ago</span>
      </div>
    </div>
  );
}

function WatchForm({ commodities, data, initial, onSave, onCancel }: { commodities: string[]; data: WatchData | null; initial?: Watch; onSave: (w: Watch) => void; onCancel: () => void }) {
  const [commodity, setCommodity] = useState(initial?.commodity ?? (commodities.includes('Silver') ? 'Silver' : commodities[0] ?? ''));
  const [side, setSide] = useState<'buy' | 'sell'>(initial?.side ?? 'buy');
  const [threshold, setThreshold] = useState(initial?.threshold ?? 0);
  const [pad, setPad] = useState<'L' | 'M'>(initial?.pad ?? 'L');
  const [minStock, setMinStock] = useState(initial?.minStock ?? STOCK_TIERS[0]);
  const best = evaluateWatch({ id: '', commodity, side, threshold, pad, minStock }, data, { maxAgeDays: 3 } as Settings).best;
  return (
    <div className="card form">
      <strong>{initial ? `Edit watch` : 'New watch'}</strong>
      <label>Commodity
        <select value={commodity} onChange={(e) => setCommodity(e.target.value)} disabled={!commodities.length}>
          {[...new Set([...commodities, commodity])].sort().map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <label>Alert when
        <span className="seg">
          <button className={side === 'buy' ? 'on' : ''} onClick={() => setSide('buy')}>Buy price drops below</button>
          <button className={side === 'sell' ? 'on' : ''} onClick={() => setSide('sell')}>Sell price rises above</button>
        </span>
      </label>
      <label>Price threshold (cr)<NumInput value={threshold} onChange={setThreshold} /></label>
      {best && <p className="hint">Current best: {cr(best.price)} at {best.name}</p>}
      <label>Min station pad size (M includes L)
        <span className="seg">{(['M', 'L'] as const).map((p) => <button key={p} className={pad === p ? 'on' : ''} onClick={() => setPad(p)}>{p}</button>)}</span>
      </label>
      <label>{side === 'buy' ? 'Min supply (t)' : 'Min demand (t)'}
        <select value={minStock} onChange={(e) => setMinStock(Number(e.target.value))}>
          {STOCK_TIERS.map((t) => <option key={t} value={t}>{stockLabel(t)}</option>)}
        </select>
      </label>
      <p className="hint">Surface stations, rare goods and mined-only minerals are excluded.</p>
      <div className="row">
        <button onClick={onCancel}>Cancel</button>
        <button style={{ background: 'var(--acc)', color: '#000' }} disabled={!commodity || !threshold}
          onClick={() => onSave({ id: initial?.id ?? `${Date.now()}`, commodity, side, threshold, pad, minStock })}>{initial ? 'Save' : 'Add watch'}</button>
      </div>
    </div>
  );
}

export function Watchlist({ watches, data, settings, onChange }: Props) {
  const commodities = Object.keys(data?.commodities ?? {}).sort();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <>
      <div className="row">
        <p className="muted">{data ? `Watch data generated ${ageLabel(data.generatedAt)} ago (rebuilt about hourly).` : 'Watch data is not available yet.'}</p>
        <button className="icon" aria-label="Add watch" title="Add watch" onClick={() => { setAdding(!adding); setEditing(null); }}>+</button>
      </div>
      {adding && <WatchForm commodities={commodities} data={data} onCancel={() => setAdding(false)} onSave={(w) => { onChange([...watches, w]); setAdding(false); }} />}
      {watches.map((w) => {
        const r = evaluateWatch(w, data, settings);
        if (editing === w.id) {
          return <WatchForm key={w.id} commodities={commodities} data={data} initial={w} onCancel={() => setEditing(null)}
            onSave={(n) => { onChange(watches.map((x) => (x.id === w.id ? n : x))); setEditing(null); }} />;
        }
        return (
          <div className="card" key={w.id}>
            <div className="watch">
              <div>
                <strong>{w.commodity}</strong>
                <small>{watchRule(w)}</small>
                <small>{w.pad} pads · {w.minStock === 0 ? 'any' : `min ${num(w.minStock)} t`} {w.side === 'buy' ? 'supply' : 'demand'} · surface excluded</small>
              </div>
              <span className={`badge ${r.matches.length ? 'hit' : r.known ? 'none' : 'unk'}`}>
                {r.matches.length ? `${r.matches.length} match${r.matches.length > 1 ? 'es' : ''}` : r.known ? 'No match' : 'No data'}
              </span>
            </div>
            {r.matches.map((s) => <Match key={s.system + s.name} s={s} side={w.side} />)}
            {!r.matches.length && r.best && <p className="muted">Best now: {cr(r.best.price)} at {r.best.name}, {r.best.system}</p>}
            <div className="row">
              <span />
              <span className="actions">
                <button className="icon" aria-label="Edit watch" title="Edit" onClick={() => { setEditing(w.id); setAdding(false); }}>✎</button>
              <ConfirmButton question="Delete watch?" className="del" label="Delete watch" icon={<TrashIcon />} onConfirm={() => onChange(watches.filter((x) => x.id !== w.id))} />
              </span>
            </div>
          </div>
        );
      })}
      {!watches.length && <p>No watches yet. Tap + to add one.</p>}
    </>
  );
}
