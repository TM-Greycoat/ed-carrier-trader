import type { Settings, Trade } from '../lib/types';
import { tradeProfit } from '../lib/trades';
import { discordMessage } from '../lib/discord';
import { ageLabel, cr } from '../lib/format';
import { Card, CopyButton, NumInput, TickIcon, TrashIcon } from './Card';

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
        const field = (label: string, key: 'units' | 'carrierBuyPrice' | 'carrierSellPrice') => (
          <label>
            {label}
            <NumInput disabled={!edit} value={t[key]} onChange={(n) => onChange({ ...t, [key]: n })} />
          </label>
        );
        return (
          <Card key={t.id} commodity={t.commodity} buy={t.buy} sell={t.sell} total={p.total}>
            {edit && (
              <div className="rec">
                <h3>Recommended prices</h3>
                <div>Load: {cr(t.buy.price + settings.minLoaderProfit)} ({cr(settings.minLoaderProfit)} profit)</div>
                <div>Unload: {cr(t.sell.price - settings.minUnloaderProfit)} ({cr(settings.minUnloaderProfit)} profit)</div>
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
              <span>{edit ? `started ${ageLabel(t.startedAt)} ago · ${t.distanceLy.toFixed(1)} ly` : `completed ${new Date(t.completedAt!).toLocaleDateString()} · ${t.distanceLy.toFixed(1)} ly`}</span>
              <span className="actions">
                {edit && <CopyButton label="Load" text={discordMessage('load', t, settings)} />}
                {edit && <CopyButton label="Unload" text={discordMessage('unload', t, settings)} />}
                {edit && (
                  <button className="icon ok" aria-label="Complete trade" title="Complete" onClick={() => onChange({ ...t, status: 'complete', completedAt: new Date().toISOString() })}>
                    <TickIcon />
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
