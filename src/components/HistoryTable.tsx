import { useEffect, useRef, useState } from 'react';
import type { Settings, Trade } from '../lib/types';
import { sortTrades, type Sort, type SortKey } from '../lib/history';
import { tradeProfit } from '../lib/trades';
import { cr, mil, num } from '../lib/format';
import { UndoIcon, TrashIcon } from './Card';
import { Trades } from './Trades';

const COLUMNS: [SortKey, string][] = [
  ['date', 'Date'], ['commodity', 'Commodity'], ['units', 'Quantity'],
  ['buy', 'Buy price'], ['sell', 'Sell price'], ['profit', 'Total profit'], ['carrier', 'Carrier profit'],
];

interface Props {
  trades: Trade[]; // completed trades
  settings: Settings;
  onChange: (t: Trade) => void;
  onDelete: (id: string) => void;
}

function Details({ trade, settings, onChange, onDelete, onClose }: Omit<Props, 'trades'> & { trade: Trade; onClose: () => void }) {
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

// Row actions live behind a "⋯" button. The menu is fixed-positioned so the table's scroll container cannot clip it.
function RowMenu({ trade, onDetails, onRestore, onDelete }: { trade: Trade; onDetails: () => void; onRestore: () => void; onDelete: () => void }) {
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const close = () => { setPos(null); setConfirm(false); };
  useEffect(() => {
    if (!pos) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', key);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [pos]);
  return (
    <>
      <button className="icon more-btn" aria-label={`Actions for ${trade.commodity} trade`} aria-haspopup="menu" aria-expanded={!!pos} title="Actions"
        onClick={(e) => {
          if (pos) return close();
          const r = e.currentTarget.getBoundingClientRect();
          setPos({ top: r.bottom + 4, right: window.innerWidth - r.right });
        }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" /></svg>
      </button>
      {pos && (
        <>
          <div className="menu-scrim" onClick={close} />
          <div className="row-menu" role="menu" style={{ top: pos.top, right: pos.right }}>
            {confirm ? (
              <>
                <span className="q">Delete trade?</span>
                <div className="btns">
                  <button className="yn y" onClick={() => { close(); onDelete(); }}>Yes</button>
                  <button className="yn n" onClick={close}>No</button>
                </div>
              </>
            ) : (
              <>
                <button role="menuitem" onClick={() => { close(); onDetails(); }}><span className="mi-i">i</span>Details</button>
                <button role="menuitem" onClick={() => { close(); onRestore(); }}><UndoIcon />Restore</button>
                <button role="menuitem" className="del" onClick={() => setConfirm(true)}><TrashIcon />Delete</button>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}

export function HistoryTable({ trades, settings, onChange, onDelete }: Props) {
  const [sort, setSort] = useState<Sort>({ key: 'date', dir: 'desc' });
  const [openId, setOpenId] = useState<string | null>(null);
  const open = trades.find((t) => t.id === openId); // closes by itself once restored or deleted
  const toggle = (key: SortKey) => setSort((s) => (s.key === key
    ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' }
    : { key, dir: key === 'commodity' ? 'asc' : 'desc' }));
  return (
    <>
      <div className="htable-wrap">
        <table className="htable">
          <thead>
            <tr>
              {COLUMNS.map(([key, label]) => (
                <th key={key} className={`c-${key}`} aria-sort={sort.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                  <button onClick={() => toggle(key)}>{label}<span aria-hidden="true">{sort.key !== key ? '↕' : sort.dir === 'asc' ? '▲' : '▼'}</span></button>
                </th>
              ))}
              <th className="c-actions"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {sortTrades(trades, sort).map((t) => {
              const { total, carrier } = tradeProfit(t);
              const done = new Date(t.completedAt ?? t.startedAt);
              return (
                <tr key={t.id}>
                  <td className="c-date">{done.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: '2-digit' })}</td>
                  <td className="c-commodity">{t.commodity}</td>
                  <td className="c-units">{num(t.units)} t</td>
                  <td className="c-buy">{num(t.buy.price)}</td>
                  <td className="c-sell">{num(t.sell.price)}</td>
                  <td className="c-profit" title={cr(total)}>{mil(total)}</td>
                  <td className="c-carrier" title={cr(carrier)}>{mil(carrier)}</td>
                  <td className="c-actions">
                    <RowMenu trade={t} onDetails={() => setOpenId(t.id)} onDelete={() => onDelete(t.id)}
                      onRestore={() => onChange({ ...t, status: 'active', completedAt: undefined })} />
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
