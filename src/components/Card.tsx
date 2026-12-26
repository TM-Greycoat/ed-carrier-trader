import { useState, type ReactNode } from 'react';
import type { MarketStation } from '../lib/types';
import { ageClass, ageLabel, cr, num } from '../lib/format';

const pads = (s: MarketStation) => (s.largePads > 0 ? 'L' : 'M');

function Leg({ kind, s }: { kind: 'buy' | 'sell'; s: MarketStation }) {
  return (
    <div className={`leg ${kind}`}>
      <b>{kind === 'buy' ? 'BUY' : 'SELL'}</b>
      <div>
        <div>{s.name}</div>
        <small>{s.system}</small>
        <small>{s.type} · {pads(s)} pads{s.distanceToArrival != null && ` · ${num(s.distanceToArrival)} ls`}</small>
      </div>
      <div className="r">
        {cr(s.price)}
        <small>{num(kind === 'buy' ? s.supply : s.demand)} {kind === 'buy' ? 'supply' : 'demand'}</small>
        <span className={`age ${ageClass(s.updated)}`}>● {ageLabel(s.updated)} ago</span>
      </div>
    </div>
  );
}

interface CardProps {
  commodity: string;
  buy: MarketStation;
  sell: MarketStation;
  total: number;
  distanceLy: number;
  className?: string;
  children?: ReactNode;
}

export function Card({ commodity, buy, sell, total, distanceLy, className, children }: CardProps) {
  return (
    <div className={`card${className ? ` ${className}` : ''}`}>
      <div className="hd">
        <strong>{commodity}</strong>
        <span className="pill">{cr(sell.price - buy.price)}/t</span>
      </div>
      <Leg kind="buy" s={buy} />
      <div className="link">
        <svg viewBox="0 0 12 28" aria-hidden="true"><path d="M6 0V20" strokeDasharray="3 3" /><path d="M1 17l5 8 5-8" /></svg>
        <b>{distanceLy.toFixed(1)} ly</b>
      </div>
      <Leg kind="sell" s={sell} />
      <div className="total">Total {cr(total)}</div>
      {children}
    </div>
  );
}

const svg = (d: ReactNode) => <svg viewBox="0 0 24 24" aria-hidden="true">{d}</svg>;
export const ClipboardIcon = () => svg(<><rect x="8" y="3" width="8" height="4" rx="1" /><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2" /></>);
export const TickIcon = () => svg(<path d="M4 12l5 5L20 6" />);
export const UndoIcon = () => svg(<><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></>);
export const TrashIcon = () => svg(<><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /></>);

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
  return (
    <button className="icon" onClick={copy} title={`Copy ${label.toLowerCase()} message`}>
      <ClipboardIcon />{done ? 'Copied' : label}
    </button>
  );
}

// Thousands separators are display-only; the stored value stays a plain number.
export function NumInput({ value, disabled, onChange }: { value: number; disabled?: boolean; onChange: (n: number) => void }) {
  return (
    <input
      type="text"
      inputMode="numeric"
      disabled={disabled}
      value={value.toLocaleString('en-US')}
      onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '')))}
    />
  );
}
