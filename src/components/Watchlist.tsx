import { useEffect, useRef, useState } from 'react';
import type { MarketStation, Settings } from '../lib/types';
import { evaluateWatch, STOCK_TIERS, stockLabel, watchRule, type Watch, type WatchData, type WatchResult } from '../lib/watch';
import { ageClass, ageLabel, cr, num } from '../lib/format';
import { ConfirmButton, NumInput, TrashIcon } from './Card';
import { StationName } from './Station';
import { Banner } from './CommodityIcon';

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
        <StationName station={s} />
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

const MATCH_LIMIT = 3;

function Matches({ stations, side }: { stations: MarketStation[]; side: 'buy' | 'sell' }) {
  const [all, setAll] = useState(false);
  const extra = stations.length - MATCH_LIMIT;
  return (
    <>
      {(all ? stations : stations.slice(0, MATCH_LIMIT)).map((s) => <Match key={s.system + s.name} s={s} side={side} />)}
      {extra > 0 && (
        <button className="more" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Show fewer ▴' : `+ ${extra} more matching market${extra > 1 ? 's' : ''} ▾`}
        </button>
      )}
    </>
  );
}

function WatchForm({ commodities, data, initial, onSave, onCancel, onDelete }: { commodities: string[]; data: WatchData | null; initial?: Watch; onSave: (w: Watch) => void; onCancel: () => void; onDelete?: () => void }) {
  const isEdit = !!initial?.id;
  const ref = useRef<HTMLDivElement>(null);
  // the form opens above the cards, which may be off screen
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  const [commodity, setCommodity] = useState(initial?.commodity ?? (commodities.includes('Silver') ? 'Silver' : commodities[0] ?? ''));
  const [side, setSide] = useState<'buy' | 'sell'>(initial?.side ?? 'buy');
  const [threshold, setThreshold] = useState(initial?.threshold ?? 0);
  const [pad, setPad] = useState<'L' | 'M'>(initial?.pad ?? 'L');
  const [minStock, setMinStock] = useState(initial?.minStock ?? STOCK_TIERS[0]);
  const best = evaluateWatch({ id: '', commodity, side, threshold, pad, minStock }, data, { maxAgeDays: 3 } as Settings).best;
  return (
    <div className="card form" ref={ref}>
      <strong>{isEdit ? 'Edit watch' : 'New watch'}</strong>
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
      {best && <p className="hint">Current best: {cr(best.price)} at <StationName station={best} /></p>}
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
        {onDelete && <ConfirmButton question="Delete watch?" className="del" label="Delete watch" icon={<TrashIcon />} onConfirm={onDelete} />}
        <button style={{ background: 'var(--acc)', color: '#000' }} disabled={!commodity || !threshold}
          onClick={() => onSave({ id: initial?.id || crypto.randomUUID(), commodity, side, threshold, pad, minStock })}>{isEdit ? 'Save' : 'Add watch'}</button>
      </div>
    </div>
  );
}

function WatchCard({ commodity, watches, data, settings, onEdit }: {
  commodity: string; watches: Watch[]; data: WatchData | null; settings: Settings;
  onEdit: (w: Watch) => void;
}) {
  const [visibleSide, setVisibleSide] = useState<'buy' | 'sell'>('buy');
  const sides = (['buy', 'sell'] as const).map((side) => {
    const rules = watches.filter((w) => w.side === side);
    const fallback: Watch = { ...watches[0], id: '', commodity, side, threshold: 0 };
    return { side, results: (rules.length ? rules : [fallback]).map((w) => ({ watch: w, result: evaluateWatch(w, data, settings) })), fallback };
  });
  const status = (w: Watch, r: WatchResult) => !w.id
    ? r.best ? 'Best market' : 'No data'
    : r.matches.length ? `${r.matches.length} match${r.matches.length > 1 ? 'es' : ''}` : r.known ? 'No match' : 'No data';
  return (
    <div className="card watch-card">
      <Banner commodity={commodity} />
      <div className="watch-thresholds">
        {sides.map(({ side, results }) => (
          <div key={side} className={`watch-summary ${side}`}>
            {results.map(({ watch: w, result: r }) => (
              // on mobile the indicators also choose which side's markets are shown
              <button key={w.id} className={`watch-indicator${w.id && r.matches.length ? ' hit' : ''}${visibleSide === side ? ' sel' : ''}`}
                aria-pressed={visibleSide === side} onClick={() => setVisibleSide(side)}>
                <span className="watch-light" aria-hidden="true" />
                <span>
                  <strong>{w.id ? `${side === 'buy' ? 'Buy below' : 'Sell above'} ${cr(w.threshold)}` : `${side === 'buy' ? 'Buy' : 'Sell'} best: ${r.best ? cr(r.best.price) : 'unavailable'}`}</strong>
                  <small>{status(w, r)}{!w.id && ' · threshold not set'}</small>
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className="watch-markets">
        {sides.map(({ side, results, fallback }) => (
          <section key={side} className={`watch-side ${visibleSide === side ? 'visible' : ''}`} aria-label={`${commodity} ${side} markets`}>
            <h2 className={side}>{side === 'buy' ? 'Buy markets' : 'Sell markets'}</h2>
            {results.map(({ watch: w, result: r }) => {
              const none = <p className="muted">{r.known ? 'No fresh markets available.' : 'No market data available.'}</p>;
              if (!w.id) {
                return (
                  <div className="row" key={side}>
                    {r.best ? <span>Best {side} <strong>{cr(r.best.price)}</strong> at <StationName station={r.best} /></span> : none}
                    <button aria-label={`Set ${side} threshold`} onClick={() => onEdit(fallback)}>+ Alert</button>
                  </div>
                );
              }
              return (
                <div key={w.id}>
                  {results.length > 1 && <small>{watchRule(w)}</small>}
                  <div className="row">
                    <span className="actions">
                      <span className="chip">{w.pad} pads</span>
                      <span className="chip">{w.minStock === 0 ? 'Any' : stockLabel(w.minStock)} {side === 'buy' ? 'supply' : 'demand'}</span>
                    </span>
                    <button aria-label={`Edit ${commodity} ${side} watch`} onClick={() => onEdit(w)}>✎ Edit</button>
                  </div>
                  {r.matches.length ? <Matches stations={r.matches} side={side} />
                    : r.best ? <><p className="hint">Best market · threshold not met</p><Match s={r.best} side={side} /></> : none}
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}

export function Watchlist({ watches, data, settings, onChange }: Props) {
  const commodities = Object.keys(data?.commodities ?? {}).sort();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Watch | null>(null);
  const groups = new Map<string, Watch[]>();
  for (const w of watches) groups.set(w.commodity, [...(groups.get(w.commodity) ?? []), w]);
  return (
    <>
      <div className="row">
        <p className="muted">{data ? `Watch data generated ${ageLabel(data.generatedAt)} ago (rebuilt about hourly).` : 'Watch data is not available yet.'}</p>
        <button className="icon" aria-label="Add watch" title="Add watch" onClick={() => { setAdding(!adding); setEditing(null); }}>+</button>
      </div>
      {adding && <WatchForm commodities={commodities} data={data} onCancel={() => setAdding(false)} onSave={(w) => { onChange([...watches, w]); setAdding(false); }} />}
      {editing && <WatchForm key={editing.id || `${editing.commodity}-${editing.side}`} commodities={commodities} data={data} initial={editing} onCancel={() => setEditing(null)}
        onSave={(n) => { onChange(editing.id ? watches.map((x) => x.id === editing.id ? n : x) : [...watches, n]); setEditing(null); }}
        onDelete={editing.id ? () => { onChange(watches.filter((w) => w.id !== editing.id)); setEditing(null); } : undefined} />}
      {[...groups].map(([commodity, rules]) => <WatchCard key={commodity} commodity={commodity} watches={rules} data={data} settings={settings}
        onEdit={(w) => { setEditing(w); setAdding(false); }} />)}
      {!watches.length && <p>No watches yet. Tap + to add one.</p>}
    </>
  );
}
