// Temporary design-review tab: static mock-ups only, nothing here touches real data.
import { useState, type ReactNode } from 'react';
import { NumInput, TickIcon, TrashIcon } from './Card';

type Variant = 'a' | 'b' | 'c';
type Kind = 'complete' | 'delete';

const CrossIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>;
const WarnTriangle = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3L2 21h20L12 3z" /><path d="M12 10v5M12 18v.01" stroke="#0b0d12" /></svg>;

function ConfirmBubble({ variant, kind, onYes, onNo }: { variant: Variant; kind: Kind; onYes: () => void; onNo: () => void }) {
  const q = kind === 'complete' ? 'Complete trade?' : 'Delete trade?';
  return (
    <div className={`bubble ${variant} ${kind}`} role="alertdialog" aria-label={q}>
      <span className="q">{q}</span>
      <div className="btns">
        {variant === 'b' ? (
          <>
            <button className="round y" aria-label="Yes" onClick={onYes}><TickIcon /></button>
            <button className="round n" aria-label="No" onClick={onNo}><CrossIcon /></button>
          </>
        ) : (
          <>
            <button className="yn y" onClick={onYes}>Yes</button>
            <button className="yn n" onClick={onNo}>No</button>
          </>
        )}
      </div>
    </div>
  );
}

function ConfirmDemo({ variant, title, note }: { variant: Variant; title: string; note: string }) {
  const [open, setOpen] = useState<Kind | null>(null);
  const [msg, setMsg] = useState('');
  const act = (kind: Kind, yes: boolean) => { setOpen(null); setMsg(yes ? `${kind === 'complete' ? 'Completed' : 'Deleted'} (demo)` : 'Cancelled'); };
  const btn = (kind: Kind, icon: ReactNode, cls: string) => (
    <span className="anchor">
      {open === kind && <ConfirmBubble variant={variant} kind={kind} onYes={() => act(kind, true)} onNo={() => act(kind, false)} />}
      <button className={`icon ${cls}`} aria-label={kind} onClick={() => { setMsg(''); setOpen(open === kind ? null : kind); }}>{icon}</button>
    </span>
  );
  return (
    <div className={`card${variant === 'c' && open ? ' dimmed' : ''}`}>
      <div className="hd"><strong>{title}</strong></div>
      <p className="hint">{note}</p>
      <div className="row keep">
        <span className="muted">{msg || 'Tap ✔ or 🗑'}</span>
        <span className="actions">{btn('complete', <TickIcon />, 'ok')}{btn('delete', <TrashIcon />, 'del')}</span>
      </div>
    </div>
  );
}

const WATCHES = [
  { c: 'Silver', rule: 'Buy price below 5,000 cr', opts: 'L pads · min supply 10,000 t', hit: [['Bhadaba – Kinesis Hub', '4,310 cr', '58,200 t', '12m'], ['Lave – Lave Station', '4,780 cr', '21,400 t', '1h']] },
  { c: 'Painite', rule: 'Sell price above 600,000 cr', opts: 'Any pad · min demand 500 t', hit: [] as string[][], best: 'Best now: 552,000 cr' },
  { c: 'Tritium', rule: 'Buy price below 45,000 cr', opts: 'M pads · min supply 5,000 t', hit: [['Wolf 359 – Powell Hub', '41,900 cr', '9,800 t', '3h']] },
];

function WatchCards() {
  return (
    <>
      {WATCHES.map((w) => (
        <div className="card" key={w.c}>
          <div className="watch">
            <div><strong>{w.c}</strong><small>{w.rule}</small><small>{w.opts} · surface excluded</small></div>
            <span className={`badge ${w.hit.length ? 'hit' : 'none'}`}>{w.hit.length ? `${w.hit.length} match${w.hit.length > 1 ? 'es' : ''}` : 'No match'}</span>
          </div>
          {w.hit.map(([s, p, q, a]) => (
            <div className="leg buy" key={s} style={{ gridTemplateColumns: '1fr auto' }}>
              <div>{s}<small>{q} supply/demand · {a} ago</small></div>
              <div className="r profit">{p}</div>
            </div>
          ))}
          {!w.hit.length && <p className="muted">{w.best}</p>}
          <div className="row"><span className="muted">Checked every refresh</span>
            <span className="actions"><button>Pause</button><button className="icon del" aria-label="Delete watch"><TrashIcon /></button></span></div>
        </div>
      ))}
    </>
  );
}

function WatchRows() {
  return (
    <div className="card">
      {WATCHES.map((w) => (
        <div className="row" key={w.c} style={{ borderBottom: '1px solid #222836', paddingBottom: 6 }}>
          <div><strong>{w.c}</strong> <span className="muted">{w.rule.replace(' price', '')}</span></div>
          <span className={`badge ${w.hit.length ? 'hit' : 'none'}`}>{w.hit.length ? `${w.hit[0][1]}` : '—'}</span>
        </div>
      ))}
      <p className="hint">Tap a row to expand matching stations.</p>
    </div>
  );
}

function CreateForm() {
  const [dir, setDir] = useState<'buy' | 'sell'>('buy');
  const [price, setPrice] = useState(5000);
  const [stock, setStock] = useState(10000);
  const [pad, setPad] = useState<'Any' | 'M' | 'L'>('L');
  return (
    <div className="card form">
      <strong>New watch</strong>
      <label>Commodity<select defaultValue="Silver"><option>Silver</option><option>Gold</option><option>Painite</option><option>Tritium</option></select></label>
      <label>Alert when
        <span className="seg">
          <button className={dir === 'buy' ? 'on' : ''} onClick={() => setDir('buy')}>Buy price drops below</button>
          <button className={dir === 'sell' ? 'on' : ''} onClick={() => setDir('sell')}>Sell price rises above</button>
        </span>
      </label>
      <label>Price threshold (cr)<NumInput value={price} onChange={setPrice} /></label>
      <label>Min station pad size (optional)
        <span className="seg">{(['Any', 'M', 'L'] as const).map((p) => <button key={p} className={pad === p ? 'on' : ''} onClick={() => setPad(p)}>{p}</button>)}</span>
      </label>
      <label>{dir === 'buy' ? 'Min supply (t, optional)' : 'Min demand (t, optional)'}<NumInput value={stock} onChange={setStock} /></label>
      <p className="hint">Surface stations are always excluded.</p>
      <div className="row"><span /><span className="actions"><button>Cancel</button><button style={{ background: 'var(--acc)', color: '#000' }}>Add watch</button></span></div>
    </div>
  );
}

function CreateSentence() {
  const [more, setMore] = useState(true);
  return (
    <div className="card">
      <strong>Quick add</strong>
      <div className="sentence" style={{ margin: '8px 0' }}>
        Tell me when <select defaultValue="Silver"><option>Silver</option><option>Gold</option></select>
        <select defaultValue="buy"><option value="buy">can be bought</option><option value="sell">can be sold</option></select>
        <select defaultValue="below"><option>below</option><option>above</option></select>
        <input defaultValue="5,000" inputMode="numeric" style={{ width: 90 }} /> cr
      </div>
      <button onClick={() => setMore(!more)}>{more ? '▾' : '▸'} Options</button>
      {more && (
        <div style={{ marginTop: 8 }}>
          <label className="chk"><input type="checkbox" defaultChecked /> Only L pads</label>
          <label className="chk"><input type="checkbox" defaultChecked /> Min supply 10,000 t</label>
        </div>
      )}
      <div className="row"><span /><button style={{ background: 'var(--acc)', color: '#000' }}>Add watch</button></div>
    </div>
  );
}

function StatusDemo() {
  const [tip, setTip] = useState(true);
  const bar = (pct: number, label: string, sub: string, unknown = false) => (
    <div>
      <div className="row"><span>{label}</span><span className="muted">{unknown ? '?' : `${pct}%`}</span></div>
      <div className={`prog${unknown ? ' unknown' : ''}`}><div style={{ width: `${pct}%` }} /></div>
      <small>{sub}</small>
    </div>
  );
  return (
    <>
      <div className="card">
        <div className="hd"><strong>Silver</strong>
          <button className="warn" aria-label="Warnings" onClick={() => setTip(!tip)}><WarnTriangle /></button></div>
        {tip && <div className="tip">Buy price rose from 4,500 to 4,850 cr (loader profit −350 cr/t). Sell demand 9,200 t is below the 12,000 t still to deliver.</div>}
        <div className="cols">
          <div><div className="muted">Buy price</div><span className="red">4,850 cr ▲</span></div>
          <div><div className="muted">Sell demand</div><span className="red">9,200 t</span></div>
        </div>
        {bar(44, 'Loaded 8,000 / 18,000 t', 'Carrier data updated 35m ago')}
      </div>
      <div className="card">
        <div className="hd"><strong>Gold</strong></div>
        {bar(0, 'Progress unknown', 'No recent carrier market update (needs a pilot using EDMC/EDDN)', true)}
      </div>
      <div className="card">
        <div className="hd"><strong>Tritium</strong></div>
        {bar(100, 'Unloaded 25,000 / 25,000 t', 'Carrier data updated 4h ago · ready to complete')}
      </div>
    </>
  );
}

export function Previews() {
  return (
    <>
      <p className="muted">Temporary design review. Everything here is mock data.</p>
      <h2>Confirmation bubbles</h2>
      <ConfirmDemo variant="a" title="Option A — text Yes / No pills" note="Bubble above the button, stem pointing at it." />
      <ConfirmDemo variant="b" title="Option B — round ✔ / ✘ buttons" note="Same bubble, icon-only buttons centred." />
      <ConfirmDemo variant="c" title="Option C — colour-coded border, card dims" note="Green border for complete, red for delete; rest of the card dims." />
      <h2>Watchlist tab — list styles</h2>
      <p className="hint">Style 1: cards that list the matching stations.</p>
      <WatchCards />
      <p className="hint">Style 2: compact rows.</p>
      <WatchRows />
      <h2>Watchlist — create alert</h2>
      <p className="hint">Form A: labelled fields.</p>
      <CreateForm />
      <p className="hint">Form B: sentence builder with collapsible options.</p>
      <CreateSentence />
      <h2>Active trades — progress and warnings</h2>
      <p className="hint">Tap the red triangle to show or hide the explanation.</p>
      <StatusDemo />
    </>
  );
}
