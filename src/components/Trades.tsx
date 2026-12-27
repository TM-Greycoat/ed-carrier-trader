import { MAX_HAULER_PROFIT, MIN_HAULER_PROFIT, type Settings, type Trade } from '../lib/types';
import { tradeProfit } from '../lib/trades';
import { discordMessage } from '../lib/discord';
import { ageLabel, cr, num } from '../lib/format';
import { tradeState, type LiveStatus } from '../lib/status';
import { Card, ConfirmButton, CopyButton, NumInput, TickIcon, TrashIcon, UndoIcon, WarnIcon } from './Card';
import { useState } from 'react';

interface Props {
  mode: 'active' | 'history';
  collapsible?: boolean; // cards start collapsed to key details (commodity, units, total profit, date)
  trades: Trade[];
  settings: Settings;
  onChange: (t: Trade) => void;
  onDelete: (id: string) => void;
  live?: Record<string, LiveStatus>; // latest station/carrier data per trade id; omitted until available
}

function Progress({ label, pct, units }: { label: string; pct: number | null; units: number }) {
  return (
    <div>
      <div className="row"><span>{label}{pct != null && ` (${num(Math.round(pct * units))} / ${num(units)} t)`}</span><span className="muted">{pct == null ? 'unknown' : `${Math.round(pct * 100)}%`}</span></div>
      <div className={`prog${pct == null ? ' unknown' : ''}`}><div style={{ width: `${(pct ?? 1) * 100}%` }} /></div>
    </div>
  );
}

function Warnings({ items }: { items: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="warn" aria-label="Show warnings" aria-expanded={open} onClick={() => setOpen(!open)}><WarnIcon /></button>
      {open && <div className="tip">{items.map((w) => <div key={w}>{w}</div>)}</div>}
    </>
  );
}

export function Trades({ mode, trades, settings, onChange, onDelete, live, collapsible }: Props) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  if (!trades.length) return <p>{mode === 'active' ? 'No active trades. Select one from the Trades tab.' : 'No completed trades yet.'}</p>;
  return (
    <>
      {trades.map((t) => {
        const p = tradeProfit(t);
        const edit = mode === 'active';
        if (collapsible && !expanded.has(t.id)) {
          return (
            <button key={t.id} className="card summary" aria-expanded={false} onClick={() => setExpanded(new Set(expanded).add(t.id))}>
              <div className="row"><strong><span className="chev">▸</span>{t.commodity}</strong><span className="pill">{cr(p.total)}</span></div>
              <div className="row muted indent"><span>{num(t.units)} t</span><span>{new Date(t.completedAt ?? t.startedAt).toLocaleDateString()}</span></div>
            </button>
          );
        }
        const state = edit && live ? tradeState(t, live[t.id]) : null;
        const lv = live?.[t.id];
        const clamp = (n: number) => Math.min(MAX_HAULER_PROFIT, Math.max(MIN_HAULER_PROFIT, n));
        const loadProfit = clamp(t.loadProfit ?? MIN_HAULER_PROFIT);
        const unloadProfit = clamp(t.unloadProfit ?? MIN_HAULER_PROFIT);
        const field = (label: string, key: 'units' | 'carrierBuyPrice' | 'carrierSellPrice') => (
          <label>
            {label}
            <NumInput disabled={!edit} value={t[key]} onChange={(n) => onChange({ ...t, [key]: n })} />
          </label>
        );
        return (
          <Card
            key={t.id}
            commodity={t.commodity}
            buy={t.buy}
            sell={t.sell}
            total={p.total}
            distanceLy={t.distanceLy}
            headerExtra={state?.warnings.length ? <Warnings items={state.warnings} /> : undefined}
            onToggle={collapsible ? () => setExpanded((e) => { const n = new Set(e); n.delete(t.id); return n; }) : undefined}
            legs={state && lv ? {
              buy: lv.buy ? { price: lv.buy.price, stock: lv.buy.supply, updated: lv.buy.updated, badPrice: state.bad.buyPrice, badStock: state.bad.supply }
                : state.unknown.buy ? { price: t.buy.price, stock: t.buy.supply, updated: t.buy.updated, badPrice: true, badStock: true, unknown: true } : undefined,
              sell: lv.sell ? { price: lv.sell.price, stock: lv.sell.demand, updated: lv.sell.updated, badPrice: state.bad.sellPrice, badStock: state.bad.demand }
                : state.unknown.sell ? { price: t.sell.price, stock: t.sell.demand, updated: t.sell.updated, badPrice: true, badStock: true, unknown: true } : undefined,
            } : undefined}
          >
            {state?.carrierMatched && (
              <div className="status">
                {state.loadPct == null || state.unloadPct == null
                  ? <p className="muted">Unable to confirm the status of the carrier's market.</p>
                  : state.loadPct < 1
                    ? <Progress label="Loading" pct={state.loadPct} units={t.units} />
                    : <Progress label="Unloading" pct={state.unloadPct} units={t.units} />}
                <small>{state.loadPct != null && state.carrierUpdated ? `Carrier market updated ${ageLabel(state.carrierUpdated)} ago` : (state.carrierNote ?? 'No recent carrier market update (needs a pilot docked with EDMC/EDDN)')}</small>
              </div>
            )}
            {edit && (
              <div className="rec">
                <h3>Recommended prices</h3>
                <div>Load: {cr(t.buy.price + loadProfit)} ({cr(loadProfit)} profit)</div>
                <div className="slider">
                  <input type="range" min={MIN_HAULER_PROFIT} max={MAX_HAULER_PROFIT} step={1000} value={loadProfit} aria-label="Loader profit per tonne"
                    onChange={(e) => onChange({ ...t, loadProfit: Number(e.target.value), carrierBuyPrice: t.buy.price + Number(e.target.value) })} />
                </div>
                <div>Unload: {cr(t.sell.price - unloadProfit)} ({cr(unloadProfit)} profit)</div>
                <div className="slider">
                  <input type="range" min={MIN_HAULER_PROFIT} max={MAX_HAULER_PROFIT} step={1000} value={unloadProfit} aria-label="Unloader profit per tonne"
                    onChange={(e) => onChange({ ...t, unloadProfit: Number(e.target.value), carrierSellPrice: t.sell.price - Number(e.target.value) })} />
                </div>
              </div>
            )}
            <div className="inputs">
              {field('Units (t)', 'units')}
              {field('Carrier buys at', 'carrierBuyPrice')}
              {field('Carrier sells at', 'carrierSellPrice')}
            </div>
            <div className="split">
              <div className="cols3">
                {([['Loader', p.loader], ['Carrier', p.carrier], ['Unloader', p.unloader]] as const).map(([label, value]) => (
                  <div key={label}><div className="muted">{label}</div><div className="val">{cr(value)}</div></div>
                ))}
              </div>
              <div className="share" role="img" aria-label="Profit split">
                {([['hauler', p.loader], ['carrier', p.carrier], ['hauler', p.unloader]] as const).map(([kind, value], i) => (
                  <div key={i} className={kind} style={{ width: `${p.total > 0 ? Math.min(1, Math.max(0, value / p.total)) * 100 : 0}%` }} />
                ))}
              </div>
              <div className="cols3">
                {[p.loader, p.carrier, p.unloader].map((value, i) => <div key={i} className="val">{p.total > 0 ? `${Math.round((Math.max(0, value) / p.total) * 100)}%` : '–'}</div>)}
              </div>
            </div>
            <div className="row muted">
              <span>{edit ? `started ${ageLabel(t.startedAt)} ago` : `completed ${new Date(t.completedAt!).toLocaleDateString()}`}</span>
              <span className="actions">
                {edit && <CopyButton label="Load" text={discordMessage('load', t, settings)} />}
                {edit && <CopyButton label="Unload" text={discordMessage('unload', t, settings)} />}
                {edit && (
                  <ConfirmButton question="Complete trade?" className="ok" label="Complete trade" icon={<TickIcon />}
                    onConfirm={() => onChange({ ...t, status: 'complete', completedAt: new Date().toISOString() })} />
                )}
                {!edit && (
                  <button className="icon" aria-label="Restore to active trades" title="Restore" onClick={() => onChange({ ...t, status: 'active', completedAt: undefined })}>
                    <UndoIcon />
                  </button>
                )}
                <ConfirmButton question="Delete trade?" className="del" label="Delete trade" icon={<TrashIcon />} onConfirm={() => onDelete(t.id)} />
              </span>
            </div>
          </Card>
        );
      })}
    </>
  );
}
