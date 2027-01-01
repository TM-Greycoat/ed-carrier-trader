// Temporary design-review tab: sample designs for each element of a watchlist card, using dummy data.
import type { ReactNode } from 'react';
import type { MarketStation } from '../lib/types';
import { StationName } from './Station';

const station: MarketStation = {
  name: 'Jameson Memorial', system: 'Shinrarta Dezhra', x: 0, y: 0, z: 0, type: 'Orbis Starport', largePads: 6, mediumPads: 4,
  distanceToArrival: 325, updated: '', price: 4120, supply: 58000, demand: 0,
};
const others: MarketStation[] = [
  { ...station, name: 'Ohm City', type: 'Coriolis Starport', price: 4310 },
  { ...station, name: 'Cleve Hub', type: 'Outpost', price: 4390 },
];

function Element({ title, samples }: { title: string; samples: [string, ReactNode][] }) {
  return (
    <section>
      <h2>{title}</h2>
      {samples.map(([label, sample]) => (
        <div className="card" key={label}>
          <small>{label}</small>
          <div className="wp">{sample}</div>
        </div>
      ))}
    </section>
  );
}

const Light = ({ on }: { on?: boolean }) => <span className={`wp-light${on ? ' on' : ''}`} />;

export function WatchPreview() {
  return (
    <>
      <p className="muted">Temporary design review: pick one option per element (e.g. “Indicator B, market row C”). Buy is blue, sell is green. Dummy data; buttons do nothing.</p>

      <Element title="1. Card header" samples={[
        ['A · Commodity only', <strong>Silver</strong>],
        ['B · Commodity and match count', <div className="row"><strong>Silver</strong><span className="badge hit">5 matches</span></div>],
        ['C · Commodity and current spread', <div className="row"><strong>Silver</strong><span className="muted">Best spread 44,880 cr/t</span></div>],
      ]} />

      <Element title="2. Match indicators (buy matching, sell not)" samples={[
        ['A · Indicator lights (current)', (
          <div className="cols">
            <div className="wp-box buy on"><Light on /><div><strong>Buy below 4,500 cr</strong><small>3 matches</small></div></div>
            <div className="wp-box sell"><Light /><div><strong>Sell above 49,000 cr</strong><small>No match</small></div></div>
          </div>
        )],
        ['B · Filled tiles with large price', (
          <div className="cols">
            <div className="wp-tile buy on"><small>BUY ≤ 4,500</small><b>4,120</b><small>3 matches</small></div>
            <div className="wp-tile sell"><small>SELL ≥ 49,000</small><b>47,800</b><small>1,200 short</small></div>
          </div>
        )],
        ['C · Progress toward threshold', (
          <>
            <div className="buy"><div className="row"><span className="wp-side"><Light on />Buy 4,120 / 4,500</span><span>✓ 380 under</span></div><div className="wp-meter"><div style={{ width: '100%' }} /></div></div>
            <div className="sell"><div className="row"><span className="wp-side"><Light />Sell 47,800 / 49,000</span><span className="muted">1,200 short</span></div><div className="wp-meter"><div style={{ width: '97%' }} /></div></div>
          </>
        )],
        ['D · Compact chips', <div className="row"><span className="wp-chip buy on">● Buy ≤ 4,500 · 3</span><span className="wp-chip sell">○ Sell ≥ 49,000 · 0</span></div>],
      ]} />

      <Element title="3. Market row (information shown)" samples={[
        ['A · Full detail (current)', (
          <div className="leg buy wp-leg">
            <div><StationName station={station} /><small>Shinrarta Dezhra · L pads · 325 ls</small></div>
            <div className="r"><span className="profit">4,120 cr</span><small>58,000 supply</small><span className="age fresh">● 2h ago</span></div>
          </div>
        )],
        ['B · Essentials: station, price, age', <div className="leg buy wp-leg"><div><StationName station={station} /><small className="age fresh">● 2h ago</small></div><div className="r"><strong>4,120 cr</strong></div></div>],
        ['C · One line per market', (
          <table className="wp-table">
            <thead><tr><th>Station</th><th>Price</th><th>Supply</th><th>Age</th></tr></thead>
            <tbody>{[station, ...others].map((s) => <tr key={s.name}><td><StationName station={s} /></td><td>{s.price.toLocaleString()}</td><td>58k</td><td className="age fresh">2h</td></tr>)}</tbody>
          </table>
        )],
        ['D · Margin against your threshold', <div className="leg buy wp-leg"><div><StationName station={station} /><small>Shinrarta Dezhra · 58k supply · 2h ago</small></div><div className="r"><strong>4,120 cr</strong><small className="profit">380 under target</small></div></div>],
      ]} />

      <Element title="4. Expand remaining matches" samples={[
        ['A · Full-width button (current)', <button className="more">Show 2 more matches</button>],
        ['B · Text link', <button className="wp-link">+ 2 more matching markets ▾</button>],
        ['C · Preview of what is hidden', <button className="more">2 more matches · next best 4,420 cr ▾</button>],
      ]} />

      <Element title="5. Buy/sell switch (mobile)" samples={[
        ['A · Segmented control (current)', <span className="seg"><button className="wp-on buy">Buy</button><button>Sell</button></span>],
        ['B · Full-width tabs with counts', <div className="wp-tabs"><button className="on buy">Buy (5)</button><button className="sell">Sell (0)</button></div>],
        ['C · Tap an indicator to switch', <div className="cols"><button className="wp-box buy on sel"><Light on /><strong>Buy ≤ 4,500</strong></button><button className="wp-box sell"><Light /><strong>Sell ≥ 49,000</strong></button></div>],
      ]} />

      <Element title="6. Filters and actions" samples={[
        ['A · Text with edit/delete below (current)', <><small>L pads · min 25,000 t supply · surface excluded</small><div className="row"><span /><span className="actions"><button>✎</button><button>Delete</button></span></div></>],
        ['B · Filter chips with one edit button', <div className="row"><span className="actions"><span className="wp-chip">L pads</span><span className="wp-chip">25k+ supply</span></span><button>✎ Edit</button></div>],
        ['C · Hidden behind a menu', <div className="row"><small>L · 25k+</small><button aria-label="Watch options">⋯</button></div>],
      ]} />

      <Element title="7. Side with no threshold set" samples={[
        ['A · Best market and button (current)', <><p className="hint">Best market</p><div className="leg sell wp-leg"><div><StationName station={others[0]} /></div><div className="r">47,800 cr</div></div><button>Set sell threshold</button></>],
        ['B · Single summary line', <div className="row"><span>Best sell <strong>47,800 cr</strong> at <StationName station={others[0]} /></span><button>+ Alert</button></div>],
        ['C · Suggested threshold', <div className="row"><span>Best sell <strong>47,800 cr</strong></span><button>Alert above 47,000</button></div>],
      ]} />
    </>
  );
}
