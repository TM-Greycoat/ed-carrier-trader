import { useState } from 'react';
import type { Settings, Trade } from '../lib/types';
import { discordMessage } from '../lib/discord';
import { tradeProfit } from '../lib/trades';
import { ageLabel, cr } from '../lib/format';

interface Props {
  mode: 'active' | 'history';
  trades: Trade[];
  settings: Settings;
  onChange: (t: Trade) => void;
  onDelete: (id: string) => void;
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      prompt('Copy this message:', text);
    }
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  };
  return <button onClick={copy}>{done ? 'Copied ✓' : label}</button>;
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
            <input type="number" inputMode="numeric" disabled={!edit} value={t[key]} onChange={(e) => onChange({ ...t, [key]: Number(e.target.value) })} />
          </label>
        );
        return (
          <div className="card" key={t.id}>
            <div className="row">
              <strong>{t.commodity}</strong>
              <span className="profit">{cr(p.total)}</span>
            </div>
            <div className="muted">{t.buy.name} ({t.buy.system}) → {t.sell.name} ({t.sell.system}) · {t.distanceLy.toFixed(1)} ly</div>
            <div className="muted">Station buy {cr(t.buy.price)} · station sell {cr(t.sell.price)}</div>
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
            {edit && (
              <div className="row">
                <CopyButton label="Copy load msg" text={discordMessage('load', t, settings)} />
                <CopyButton label="Copy unload msg" text={discordMessage('unload', t, settings)} />
              </div>
            )}
            <div className="row muted">
              <span>{mode === 'active' ? `started ${ageLabel(t.startedAt)} ago` : `completed ${new Date(t.completedAt!).toLocaleDateString()}`}</span>
              <span>
                {edit && <button onClick={() => onChange({ ...t, status: 'complete', completedAt: new Date().toISOString() })}>Complete</button>}{' '}
                <button onClick={() => confirm('Delete this trade?') && onDelete(t.id)}>Delete</button>
              </span>
            </div>
          </div>
        );
      })}
    </>
  );
}
