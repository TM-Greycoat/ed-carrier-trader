// TEMPORARY: card style previews for review. Delete once a style is chosen.
import { useState } from 'react';
import type { MarketStation } from '../lib/types';
import { tradeProfit } from '../lib/trades';
import { ageClass, ageLabel, cr, num } from '../lib/format';

const hoursAgo = (h: number) => new Date(Date.now() - h * 36e5).toISOString();
const st = (o: Partial<MarketStation>): MarketStation => ({
  name: 'Jameson Memorial', system: 'Shinrarta Dezhra', x: 0, y: 0, z: 0, type: 'Orbis Starport', largePads: 8, mediumPads: 4,
  distanceToArrival: 412, updated: hoursAgo(3), price: 9_120, supply: 48_200, demand: 0, ...o,
});
const buy = st({});
const sell = st({ name: 'Hutton Orbital', system: 'Alpha Centauri', type: 'Outpost', largePads: 0, mediumPads: 2, distanceToArrival: 4_980, updated: hoursAgo(30), price: 52_400, supply: 0, demand: 61_000 });
const sample = { commodity: 'Gold', buy, sell, distanceLy: 143.2, units: 25_000, carrierBuyPrice: buy.price + 10_000, carrierSellPrice: sell.price - 10_000 };
const p = tradeProfit(sample);
const pads = (s: MarketStation) => (s.largePads > 0 ? 'L' : 'M');
const stock = (s: MarketStation, side: 'buy' | 'sell') => (side === 'buy' ? `${num(s.supply)} supply` : `${num(s.demand)} demand`);

type Kind = 'opp' | 'active' | 'history';
const KINDS: [Kind, string][] = [['opp', 'Trades'], ['active', 'Active'], ['history', 'History']];

function Extras({ kind, cls }: { kind: Kind; cls: string }) {
  if (kind === 'opp') return <div className={cls}><span>{sample.distanceLy.toFixed(1)} ly · {num(sample.units)} t</span><button>Select</button></div>;
  return (
    <>
      <div className="inputs">
        <label>Units (t)<input disabled value={sample.units} readOnly /></label>
        <label>Carrier buys at<input disabled value={sample.carrierBuyPrice} readOnly /></label>
        <label>Carrier sells at<input disabled value={sample.carrierSellPrice} readOnly /></label>
      </div>
      <div className="cols3">
        <div><div className="muted">Loader</div>{cr(p.loader)}</div>
        <div><div className="muted">Carrier</div>{cr(p.carrier)}</div>
        <div><div className="muted">Unloader</div>{cr(p.unloader)}</div>
      </div>
      <div className={cls}>
        <span>{kind === 'active' ? 'started 2h ago' : 'completed 26 Dec 2026'}</span>
        <span>{kind === 'active' && <><button>Copy load msg</button> <button>Copy unload msg</button> <button>Complete</button></>}{kind === 'history' && <button>Delete</button>}</span>
      </div>
    </>
  );
}

const Age = ({ s }: { s: MarketStation }) => <span className={`age ${ageClass(s.updated)}`}>● {ageLabel(s.updated)} ago</span>;

// A: left accent bars, table-like legs, profit pill
function A({ kind }: { kind: Kind }) {
  return (
    <div className="dA">
      <div className="hd"><strong>{sample.commodity}</strong><span className="pill">{cr(sample.sell.price - sample.buy.price)}/t</span></div>
      <div className="leg buy"><b>BUY</b><div><div>{buy.name} <small>{buy.system}</small></div><small>{buy.type} · {pads(buy)} pads · {num(buy.distanceToArrival!)} ls</small></div><div className="r">{cr(buy.price)}<small>{stock(buy, 'buy')}</small><Age s={buy} /></div></div>
      <div className="leg sell"><b>SELL</b><div><div>{sell.name} <small>{sell.system}</small></div><small>{sell.type} · {pads(sell)} pads · {num(sell.distanceToArrival!)} ls</small></div><div className="r">{cr(sell.price)}<small>{stock(sell, 'sell')}</small><Age s={sell} /></div></div>
      <div className="total">Total {cr(p.total)}</div>
      <Extras kind={kind} cls="row muted" />
    </div>
  );
}

// B: route timeline
function B({ kind }: { kind: Kind }) {
  return (
    <div className="dB">
      <div className="big">{cr(p.total)}<small> · {cr(sample.sell.price - sample.buy.price)}/t</small></div>
      <div className="title">{sample.commodity} · {sample.distanceLy.toFixed(1)} ly</div>
      <div className="line">
        <div className="node"><i /><div><b>{buy.name}</b> · {buy.system}<small>{cr(buy.price)} · {stock(buy, 'buy')} · {pads(buy)} pads · <Age s={buy} /></small></div></div>
        <div className="node"><i className="end" /><div><b>{sell.name}</b> · {sell.system}<small>{cr(sell.price)} · {stock(sell, 'sell')} · {pads(sell)} pads · <Age s={sell} /></small></div></div>
      </div>
      <Extras kind={kind} cls="row muted" />
    </div>
  );
}

// C: chips and gradient header
function C({ kind }: { kind: Kind }) {
  const chips = (s: MarketStation, side: 'buy' | 'sell') => (
    <div className="chips"><span>{pads(s)} pads</span><span>{s.type}</span><span>{num(s.distanceToArrival!)} ls</span><span>{stock(s, side)}</span><span className={ageClass(s.updated)}>{ageLabel(s.updated)} old</span></div>
  );
  return (
    <div className="dC">
      <div className="hd"><strong>{sample.commodity}</strong><span>{cr(p.total)}</span></div>
      <div className="body">
        <div className="half"><label>BUY AT {cr(buy.price)}</label><b>{buy.name}</b><small>{buy.system}</small>{chips(buy, 'buy')}</div>
        <div className="arrow">➜<small>{sample.distanceLy.toFixed(0)} ly</small></div>
        <div className="half"><label>SELL AT {cr(sell.price)}</label><b>{sell.name}</b><small>{sell.system}</small>{chips(sell, 'sell')}</div>
        <Extras kind={kind} cls="row muted" />
      </div>
    </div>
  );
}

// D: HUD style
function D({ kind }: { kind: Kind }) {
  return (
    <div className="dD">
      <div className="hd"><span>{sample.commodity.toUpperCase()}</span><span>{cr(sample.sell.price - sample.buy.price)}/T</span></div>
      <table>
        <tbody>
          <tr><th>BUY</th><td>{buy.name}<small>{buy.system} · {pads(buy)}</small></td><td>{cr(buy.price)}<small>{stock(buy, 'buy')}</small></td><td><Age s={buy} /></td></tr>
          <tr><th>SELL</th><td>{sell.name}<small>{sell.system} · {pads(sell)}</small></td><td>{cr(sell.price)}<small>{stock(sell, 'sell')}</small></td><td><Age s={sell} /></td></tr>
        </tbody>
      </table>
      <div className="ft"><span>{sample.distanceLy.toFixed(1)} LY</span><span>PROFIT {cr(p.total)}</span></div>
      <Extras kind={kind} cls="row muted" />
    </div>
  );
}

const VARIANTS = { A, B, C, D };

export function Designs() {
  const [kind, setKind] = useState<Kind>('opp');
  return (
    <>
      <p className="muted">Temporary: sample cards in four styles. Pick a screen type, then tell me which letter (or mix) you prefer.</p>
      <nav>{KINDS.map(([k, l]) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{l}</button>)}</nav>
      {Object.entries(VARIANTS).map(([k, V]) => (
        <section key={k}>
          <h2>Style {k}</h2>
          <V kind={kind} />
        </section>
      ))}
    </>
  );
}
