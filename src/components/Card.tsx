import { useState, type ReactNode } from 'react';
import type { MarketStation } from '../lib/types';
import { ageClass, ageLabel, cr, num } from '../lib/format';
import { copyText } from '../lib/clipboard';
import { StationName, SystemName } from './Station';
import { Banner } from './CommodityIcon';
import { CrowdBadge, DepletionHint } from './Insights';

const pads = (s: MarketStation) => (s.largePads > 0 ? 'L' : 'M');

// Latest figures for a station, when newer than the snapshot stored on the trade.
export interface LegView { price: number; stock: number; updated: string; badPrice: boolean; badStock: boolean; unknown?: boolean }

export function Leg({ kind, s, view, commodity }: { kind: 'buy' | 'sell'; s: MarketStation; view?: LegView; commodity?: string }) {
  const price = view?.price ?? s.price;
  const stock = view?.stock ?? (kind === 'buy' ? s.supply : s.demand);
  const updated = view?.updated ?? s.updated;
  return (
    <div className={`leg ${kind}`}>
      <b>{kind === 'buy' ? 'BUY' : 'SELL'}</b>
      <div>
        <div><StationName station={s} /></div>
        <small><SystemName name={s.system} /></small>
        <small>{s.type} · {pads(s)} pads{s.distanceToArrival != null && ` · ${num(s.distanceToArrival)} ls`}</small>
        <CrowdBadge s={s} />
      </div>
      <div className="r">
        <span className={view?.badPrice ? 'red' : undefined}>{view?.unknown ? `~${cr(price)}?` : cr(price)}</span>
        <small className={view?.badStock ? 'red' : undefined}>{view?.unknown ? `~${num(stock)}?` : num(stock)} {kind === 'buy' ? 'supply' : 'demand'}</small>
        {commodity && kind === 'buy' && <DepletionHint s={s} commodity={commodity} stock={stock} />}
        <span className={`age ${ageClass(updated)}`}>● {view?.unknown ? 'last seen ' : ''}{ageLabel(updated)} ago</span>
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
  units: number;
  className?: string;
  legs?: { buy?: LegView; sell?: LegView };
  headerExtra?: ReactNode;
  headerAction?: ReactNode;
  children?: ReactNode;
}

export function Card({ commodity, buy, sell, total, distanceLy, units, className, legs, headerExtra, headerAction, children }: CardProps) {
  return (
    <div className={`card${className ? ` ${className}` : ''}`}>
      <Banner commodity={commodity}>
        {headerExtra}
        <span className="pill ly">{distanceLy.toFixed(1)} ly</span>
        <span className="pill">{cr(sell.price - buy.price)}/t</span>
        {headerAction}
      </Banner>
      <Leg kind="buy" s={buy} view={legs?.buy} commodity={commodity} />
      <Leg kind="sell" s={sell} view={legs?.sell} commodity={commodity} />
      <div className="total"><span className="pill tons">{num(units)} t</span><span>Total profit {cr(total)}</span></div>
      {children}
    </div>
  );
}

const svg = (d: ReactNode) => <svg viewBox="0 0 24 24" aria-hidden="true">{d}</svg>;
export const ClipboardIcon = () => svg(<><rect x="8" y="3" width="8" height="4" rx="1" /><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2" /></>);
export const TickIcon = () => svg(<path d="M4 12l5 5L20 6" />);
export const UndoIcon = () => svg(<><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></>);
export const TrashIcon = () => svg(<><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /></>);

export const WarnIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3L2 21h20L12 3z" /><path d="M12 10v5M12 18v.01" stroke="#0b0d12" /></svg>;
export const BellIcon = () => svg(<><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2z" /><path d="M10 21h4" /></>);

// Icon button that asks "Complete trade?" / "Delete trade?" in a bubble above it before acting.
export function ConfirmButton({ question, className, label, icon, onConfirm }: { question: string; className: string; label: string; icon: ReactNode; onConfirm: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="anchor">
      {open && (
        <div className="bubble" role="alertdialog" aria-label={question}>
          <span className="q">{question}</span>
          <div className="btns">
            <button className="yn y" onClick={() => { setOpen(false); onConfirm(); }}>Yes</button>
            <button className="yn n" onClick={() => setOpen(false)}>No</button>
          </div>
        </div>
      )}
      <button className={`icon ${className}`} aria-label={label} title={label} onClick={() => setOpen(!open)}>{icon}</button>
    </span>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    await copyText(text);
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
