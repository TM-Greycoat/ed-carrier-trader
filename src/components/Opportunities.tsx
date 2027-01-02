import { useMemo, useState } from 'react';
import type { MarketData, Opportunity, Settings } from '../lib/types';
import { groupOpportunities, PAIRINGS, type Pairing } from '../lib/trades';
import { useLocal } from '../lib/storage';
import { ageLabel } from '../lib/format';
import { NumInput } from './Card';
import { ACTIVE_STYLES, GroupCard, isGrouped, isTiled, RouteCard, VIEW_MODES, type ActiveStyle, type ViewMode } from './TradeViews';

interface ViewPrefs { mode: ViewMode; pairing: Pairing; activeStyle: ActiveStyle }
const DEFAULT_VIEW: ViewPrefs = { mode: 'list', pairing: 'profit', activeStyle: 'outline' };

interface Props {
  data: MarketData | null;
  error: string;
  opps: Opportunity[];
  settings: Settings;
  activeIds: Set<string>;
  onReload: () => void;
  onSelect: (o: Opportunity) => void;
  onSettings: (s: Settings) => void;
}

export function Opportunities({ data, error, opps, settings, activeIds, onReload, onSelect, onSettings }: Props) {
  const num_ = (label: string, key: 'radiusLy' | 'minSupply' | 'minDemand' | 'maxAgeDays') => (
    <label>{label}<NumInput value={settings[key]} onChange={(n) => onSettings({ ...settings, [key]: n })} /></label>
  );
  const [view, setView] = useLocal<ViewPrefs>('tradesView', DEFAULT_VIEW);
  const mode = VIEW_MODES.some((m) => m.key === view.mode) ? view.mode : DEFAULT_VIEW.mode;
  const grouped = isGrouped(mode);
  // per-group sell station the user picked; cleared when the auto-pairing rule changes
  const [picks, setPicks] = useState<Record<string, string>>({});
  const groups = useMemo(() => (grouped ? groupOpportunities(opps, view.pairing) : []), [grouped, opps, view.pairing]);
  const shownCount = grouped ? groups.length : opps.length;
  return (
    <>
      <details className="filters">
        <summary>Trade filters</summary>
        <div className="card">
          <div className="grid">
            {num_('Max buy→sell distance (ly)', 'radiusLy')}
            {num_('Max data age (days)', 'maxAgeDays')}
            {num_('Min supply (t)', 'minSupply')}
            {num_('Min demand (t)', 'minDemand')}
          </div>
          <label style={{ marginTop: 8 }}>Landing pads (M includes L)
            <span className="seg">
              {(['L', 'M'] as const).map((p) => (
                <button key={p} className={settings.padSize === p ? 'on' : ''} onClick={() => onSettings({ ...settings, padSize: p })}>{p}</button>
              ))}
            </span>
          </label>
        </div>
      </details>
      <div className="viewbar">
        <span className="seg view-seg" role="group" aria-label="Trades view">
          {VIEW_MODES.map((m) => (
            <button key={m.key} className={mode === m.key ? 'on' : ''} aria-pressed={mode === m.key} title={m.hint} onClick={() => setView({ ...view, mode: m.key })}>{m.label}</button>
          ))}
        </span>
        <div className="viewopts">
          {grouped && (
            <label>Auto-pair sell station by
              <select value={view.pairing} onChange={(e) => { setPicks({}); setView({ ...view, pairing: e.target.value as Pairing }); }}>
                {PAIRINGS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
              </select>
            </label>
          )}
          <label>Active trades shown as
            <select value={view.activeStyle} onChange={(e) => setView({ ...view, activeStyle: e.target.value as ActiveStyle })}>
              {ACTIVE_STYLES.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
            </select>
          </label>
        </div>
        <p className="hint">{VIEW_MODES.find((m) => m.key === mode)?.hint}.</p>
      </div>
      <p className="muted">
        {data ? `Data generated ${ageLabel(data.generatedAt)} ago · ` : ''}
        {data ? `${shownCount} ${grouped ? `groups (${opps.length} routes)` : 'routes'}` : ''} <button onClick={onReload}>Refresh</button>
      </p>
      {error && <p className="err">{error}</p>}
      {!data && !error && <p>Loading…</p>}
      <div className={isTiled(mode) ? 'grid-view' : undefined}>
        {grouped
          ? groups.slice(0, 100).map((g) => (
            <GroupCard key={g.key} group={g} picked={picks[g.key]} activeIds={activeIds} style={view.activeStyle} onSelect={onSelect}
              variant={mode === 'group' ? 'rows' : mode === 'group-tiles' ? 'compact' : 'select'} onPick={(id) => setPicks((p) => ({ ...p, [g.key]: id }))} />
          ))
          : opps.slice(0, 100).map((o) => <RouteCard key={o.id} o={o} active={activeIds.has(o.id)} style={view.activeStyle} onSelect={onSelect} />)}
      </div>
      {data && opps.length === 0 && <p>No routes match your settings. Try lowering the minimum profit/stock or raising the max data age.</p>}
    </>
  );
}
