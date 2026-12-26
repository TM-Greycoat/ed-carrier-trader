import { MAX_HAULER_PROFIT, MIN_HAULER_PROFIT, type Settings, type Trade } from '../lib/types';
import { tradeProfit } from '../lib/trades';
import { discordMessage } from '../lib/discord';
import { ageLabel, cr } from '../lib/format';
import { Card, CopyButton, NumInput, TickIcon, TrashIcon, UndoIcon } from './Card';

interface Props {
  mode: 'active' | 'history';
  trades: Trade[];
  settings: Settings;
  onChange: (t: Trade) => void;
  onDelete: (id: string) => void;
}

export function Trades({ mode, trades, settings, onChange, onDelete }: Props) {
  if (!trades.length) return <p>{mode === 'active' ? 'No active trades. Select one from the Trades tab.' : 'No completed trades yet.'}</p>;
  return (
    <>
      {trades.map((t) => {
        const p = tradeProfit(t);
        const edit = mode === 'active';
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
          <Card key={t.id} commodity={t.commodity} buy={t.buy} sell={t.sell} total={p.total} distanceLy={t.distanceLy}>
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
            <div className="cols3">
              <div><div className="muted">Loader</div>{cr(p.loader)}</div>
              <div><div className="muted">Carrier</div>{cr(p.carrier)}</div>
              <div><div className="muted">Unloader</div>{cr(p.unloader)}</div>
            </div>
            <div className="row muted">
              <span>{edit ? `started ${ageLabel(t.startedAt)} ago` : `completed ${new Date(t.completedAt!).toLocaleDateString()}`}</span>
              <span className="actions">
                {edit && <CopyButton label="Load" text={discordMessage('load', t, settings)} />}
                {edit && <CopyButton label="Unload" text={discordMessage('unload', t, settings)} />}
                {edit && (
                  <button className="icon ok" aria-label="Complete trade" title="Complete" onClick={() => confirm('Mark this trade as complete?') && onChange({ ...t, status: 'complete', completedAt: new Date().toISOString() })}>
                    <TickIcon />
                  </button>
                )}
                {!edit && (
                  <button className="icon" aria-label="Restore to active trades" title="Restore" onClick={() => onChange({ ...t, status: 'active', completedAt: undefined })}>
                    <UndoIcon />
                  </button>
                )}
                <button className="icon del" aria-label="Delete trade" title="Delete" onClick={() => confirm('Delete this trade?') && onDelete(t.id)}>
                  <TrashIcon />
                </button>
              </span>
            </div>
          </Card>
        );
      })}
    </>
  );
}
