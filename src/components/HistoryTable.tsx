import { useEffect, useRef, useState } from 'react';
import type { Settings, Trade } from '../lib/types';
import { sortTrades, type Sort, type SortKey } from '../lib/history';
import { tradeProfit } from '../lib/trades';
import { cr, mil, num } from '../lib/format';
import { ConfirmButton, TrashIcon, UndoIcon } from './Card';
import { Trades } from './Trades';

export type TableVariant = 'ledger' | 'cards' | 'ruled';

const COLUMNS: [SortKey, string][] = [
  ['date', 'Date'], ['commodity', 'Commodity'], ['units', 'Quantity'],
  ['buy', 'Buy price'], ['sell', 'Sell price'], ['profit', 'Total profit'],
];

interface Props {
  variant: TableVariant;
  trades: Trade[]; // completed trades
  settings: Settings;
  onChange: (t: Trade) => void;
  onDelete: (id: string) => void;
}

function Details({ trade, settings, onChange, onDelete, onClose }: Omit<Props, 'variant' | 'trades'> & { trade: Trade; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className="details" aria-label={`${trade.commodity} trade details`} onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div>
        <button className="close" aria-label="Close details" onClick={onClose}>✕</button>
        <Trades mode="history" trades={[trade]} settings={settings} onChange={onChange} onDelete={onDelete} />
      </div>
    </dialog>
  );
}

export function HistoryTable({ variant, trades, settings, onChange, onDelete }: Props) {
  const [sort, setSort] = useState<Sort>({ key: 'date', dir: 'desc' });
  const [openId, setOpenId] = useState<string | null>(null);
  const open = trades.find((t) => t.id === openId); // closes by itself once restored or deleted
  const maxProfit = Math.max(1, ...trades.map((t) => tradeProfit(t).total));
  const toggle = (key: SortKey) => setSort((s) => (s.key === key
    ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' }
    : { key, dir: key === 'commodity' ? 'asc' : 'desc' }));
  if (!trades.length) return <p>No completed trades yet.</p>;
  return (
    <>
      <div className="htable-wrap">
        <table className={`htable ${variant}`}>
          <thead>
            <tr>
              {COLUMNS.map(([key, label]) => (
                <th key={key} className={`c-${key}`} aria-sort={sort.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button onClick={() => toggle(key)}>{label}<span aria-hidden="true">{sort.key !== key ? '↕' : sort.dir === 'asc' ? '▲' : '▼'}</span></button>
                </th>
              ))}
              <th className="c-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {sortTrades(trades, sort).map((t) => {
              const total = tradeProfit(t).total;
              const done = new Date(t.completedAt ?? t.startedAt);
              return (
                <tr key={t.id}>
                  <td className="c-date">{done.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: '2-digit' })}</td>
                  <td className="c-commodity">{t.commodity}</td>
                  <td className="c-units" data-label="Qty">{num(t.units)} t</td>
                  <td className="c-buy" data-label="Buy">{num(t.buy.price)}</td>
                  <td className="c-sell" data-label="Sell">{num(t.sell.price)}</td>
                  <td className="c-profit" title={cr(total)} style={variant === 'ruled' ? { '--share': `${Math.max(0, total / maxProfit) * 100}%` } as React.CSSProperties : undefined}>{mil(total)}</td>
                  <td className="c-actions">
                    <span className="actions">
                      <button className="icon info" aria-label={`Details of ${t.commodity} trade`} title="Details" onClick={() => setOpenId(t.id)}>i</button>
                      <button className="icon" aria-label={`Restore ${t.commodity} trade to active`} title="Restore" onClick={() => onChange({ ...t, status: 'active', completedAt: undefined })}><UndoIcon /></button>
                      <ConfirmButton question="Delete trade?" className="del" label={`Delete ${t.commodity} trade`} icon={<TrashIcon />} onConfirm={() => onDelete(t.id)} />
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {open && <Details key={open.id} trade={open} settings={settings} onChange={onChange} onDelete={onDelete} onClose={() => setOpenId(null)} />}
    </>
  );
}
