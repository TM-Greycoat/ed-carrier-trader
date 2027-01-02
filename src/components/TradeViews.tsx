import { useState } from 'react';
import type { Opportunity } from '../lib/types';
import type { OpportunityGroup } from '../lib/trades';
import { ageClass, ageLabel, cr, num } from '../lib/format';
import { Banner } from './CommodityIcon';
import { Card, Leg } from './Card';
import { CrowdBadge, DepletionHint } from './Insights';
import { StationName, SystemName } from './Station';

// Experimental trades-view layouts (see the view switcher in Opportunities).
export type ViewMode = 'list' | 'tiles' | 'group' | 'group-tiles' | 'group-select';
export type ActiveStyle = 'outline' | 'badge' | 'dim';

export const VIEW_MODES: { key: ViewMode; label: string; hint: string }[] = [
  { key: 'list', label: 'List', hint: 'One card per route, single column' },
  { key: 'tiles', label: 'Tiles', hint: 'One card per route, tiled on wide screens' },
  { key: 'group', label: 'Grouped', hint: 'One card per buy station; every sell station is a row you can pick' },
  { key: 'group-tiles', label: 'Grouped tiles', hint: 'Grouped cards tiled on wide screens, showing the top sell stations' },
  { key: 'group-select', label: 'Grouped select', hint: 'Grouped cards with a drop-down to pick the sell station' },
];
export const ACTIVE_STYLES: { key: ActiveStyle; label: string }[] = [
  { key: 'outline', label: 'Outline' },
  { key: 'badge', label: 'Badge' },
  { key: 'dim', label: 'Dimmed' },
];
export const isGrouped = (m: ViewMode) => m.startsWith('group');
export const isTiled = (m: ViewMode) => m === 'tiles' || m === 'group-tiles' || m === 'group-select';

const actClass = (style: ActiveStyle, active: boolean) => (active ? `act act-${style}` : '');
const ActivePill = () => <span className="pill act-pill">● Active</span>;

interface AddProps { active: boolean; commodity: string; onAdd: () => void }
function AddButton({ active, commodity, onAdd }: AddProps) {
  return (
    <button className="add" disabled={active} aria-label={active ? 'Already active' : `Select ${commodity} trade`} title={active ? 'Already active' : 'Select trade'} onClick={onAdd}>
      {active ? '✓' : '+'}
    </button>
  );
}

export function RouteCard({ o, active, style, onSelect }: { o: Opportunity; active: boolean; style: ActiveStyle; onSelect: (o: Opportunity) => void }) {
  return (
    <Card className={actClass(style, active)} commodity={o.commodity} buy={o.buy} sell={o.sell} total={o.totalProfit} distanceLy={o.distanceLy} units={o.units}
      headerExtra={active && style === 'badge' ? <ActivePill /> : undefined}
      headerAction={<AddButton active={active} commodity={o.commodity} onAdd={() => onSelect(o)} />} />
  );
}

function SellRow({ o, picked, active, style, onPick }: { o: Opportunity; picked: boolean; active: boolean; style: ActiveStyle; onPick: () => void }) {
  return (
    <div className={`sellrow${picked ? ' picked' : ''} ${actClass(style, active)}`} role="radio" aria-checked={picked} tabIndex={0}
      onClick={onPick} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(); } }}>
      <span className="dot" aria-hidden="true" />
      <div className="who">
        <div><StationName station={o.sell} /></div>
        <small><SystemName name={o.sell.system} /> · {o.distanceLy.toFixed(1)} ly · {o.sell.largePads > 0 ? 'L' : 'M'} pads</small>
        <CrowdBadge s={o.sell} />
      </div>
      <div className="r">
        <span className="profit">{cr(o.totalProfit)}</span>
        <small>{cr(o.sell.price)} · {cr(o.profitPerTonne)}/t</small>
        <small>{num(o.sell.demand)} t demand</small>
        <DepletionHint s={o.sell} commodity={o.commodity} kind="sell" stock={o.sell.demand} />
        <span className={`age ${ageClass(o.sell.updated)}`}>● {ageLabel(o.sell.updated)} ago</span>
      </div>
      {active && style === 'badge' && <ActivePill />}
      {active && style === 'dim' && <span className="tick" aria-label="Active">✓ Active</span>}
    </div>
  );
}

const ROW_LIMIT = 3;

interface GroupProps {
  group: OpportunityGroup;
  picked: string | undefined; // chosen option id; defaults to the first (best for the current pairing)
  variant: 'rows' | 'compact' | 'select';
  activeIds: Set<string>;
  style: ActiveStyle;
  onPick: (id: string) => void;
  onSelect: (o: Opportunity) => void;
}

export function GroupCard({ group, picked, variant, activeIds, style, onPick, onSelect }: GroupProps) {
  const [all, setAll] = useState(false);
  const sel = group.options.find((o) => o.id === picked) ?? group.options[0];
  const selActive = activeIds.has(sel.id);
  const activeCount = group.options.filter((o) => activeIds.has(o.id)).length;
  const limit = variant === 'compact' && !all ? ROW_LIMIT : group.options.length;
  // keep the chosen row visible when the list is collapsed
  const rows = group.options.slice(0, limit);
  if (!rows.includes(sel)) rows.push(sel);
  return (
    <div className={`card group ${actClass(style, selActive)}`}>
      <Banner commodity={group.commodity}>
        {activeCount > 0 && style === 'badge' && <span className="pill act-pill">● {activeCount} active</span>}
        <span className="pill ly">{group.options.length} sell{group.options.length === 1 ? '' : 's'}</span>
        <span className="pill">{cr(sel.profitPerTonne)}/t</span>
        <AddButton active={selActive} commodity={group.commodity} onAdd={() => onSelect(sel)} />
      </Banner>
      <Leg kind="buy" s={group.buy} commodity={group.commodity} />
      {variant === 'select' ? (
        <>
          <label className="pair-select">Sell to
            <select value={sel.id} onChange={(e) => onPick(e.target.value)}>
              {group.options.map((o) => (
                <option key={o.id} value={o.id}>{o.sell.name} ({o.sell.system}) · {cr(o.totalProfit)}{activeIds.has(o.id) ? ' · active' : ''}</option>
              ))}
            </select>
          </label>
          <Leg kind="sell" s={sel.sell} commodity={sel.commodity} />
        </>
      ) : (
        <div role="radiogroup" aria-label={`Sell station for ${group.commodity}`}>
          {rows.map((o) => <SellRow key={o.id} o={o} picked={o.id === sel.id} active={activeIds.has(o.id)} style={style} onPick={() => onPick(o.id)} />)}
          {variant === 'compact' && group.options.length > ROW_LIMIT && (
            <button className="more" aria-expanded={all} onClick={() => setAll(!all)}>
              {all ? 'Show fewer ▴' : `+ ${group.options.length - ROW_LIMIT} more sell station${group.options.length - ROW_LIMIT > 1 ? 's' : ''} ▾`}
            </button>
          )}
        </div>
      )}
      <div className="total"><span className="pill tons">{num(sel.units)} t</span><span>Total profit {cr(sel.totalProfit)}</span></div>
    </div>
  );
}
