import { formatCarrierId, isValidCarrierId } from '../lib/carrier';
import { availableCapacity, CARRIER_SERVICES, normalizeSettings, THEMES, type Settings, type Trade } from '../lib/types';
import { num } from '../lib/format';
import { SERVICE_ICONS } from './ServiceIcons';
import type { Watch } from '../lib/watch';
import { NumInput } from './Card';

interface Props {
  settings: Settings;
  trades: Trade[];
  watches: Watch[];
  onChange: (s: Settings) => void;
  onImport: (s: Settings, t: Trade[], w: Watch[]) => void;
}

export function SettingsView({ settings, trades, watches, onChange, onImport }: Props) {
  const text = (label: string, key: 'carrierName') => (
    <label>{label}<input value={settings[key]} onChange={(e) => onChange({ ...settings, [key]: e.target.value })} /></label>
  );
  const exportData = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 3, settings: normalizeSettings(settings as unknown as Record<string, unknown>), trades, watches }, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'carrier-trader-backup.json' }).click();
    URL.revokeObjectURL(url);
  };
  const importData = async (f?: File) => {
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      onImport(normalizeSettings({ ...settings, ...j.settings }), Array.isArray(j.trades) ? j.trades : [], Array.isArray(j.watches) ? j.watches : []);
    } catch {
      alert('Invalid backup file');
    }
  };
  return (
    <div className="card form">
      <h2>Carrier</h2>
      {text('Name', 'carrierName')}
      <label>Carrier ID (XXX-XXX)
        <input value={settings.carrierId} placeholder="ABC-123" autoCapitalize="characters" autoComplete="off" spellCheck={false}
          onChange={(e) => onChange({ ...settings, carrierId: formatCarrierId(e.target.value) })} />
        {settings.carrierId && !isValidCarrierId(settings.carrierId)
          ? <small className="red">Expected 3 letters/digits, a dash, then 3 more (e.g. ABC-123).</small>
          : <small className="muted">Enables load/unload progress on active trades by tracking your carrier's market (see About).</small>}
      </label>
      <label>Total capacity (t)<NumInput value={settings.carrierCapacity} onChange={(n) => onChange({ ...settings, carrierCapacity: n })} /></label>
      <label>Default carrier margin (cr/t)
        <NumInput value={settings.carrierMargin} onChange={(n) => onChange({ ...settings, carrierMargin: n })} />
        <small>What the carrier keeps per tonne on a new trade. The rest of the spread starts split evenly between loader and unloader (in 1k steps, 10k–30k each).</small>
      </label>
      <h2>Carrier services</h2>
      <p className="hint">Installed services use up cargo space, even when suspended. Switch on the ones you have to see the space left for trading.</p>
      <div className="svc-grid">
        {CARRIER_SERVICES.map((svc) => {
          const on = settings.carrierServices.includes(svc.key);
          return (
            <button key={svc.key} role="switch" aria-checked={on} className={`svc${on ? ' on' : ''}`}
              onClick={() => onChange({ ...settings, carrierServices: on ? settings.carrierServices.filter((k) => k !== svc.key) : [...settings.carrierServices, svc.key] })}>
              <span className="svc-icon">{SERVICE_ICONS[svc.key]}</span>
              <span>{svc.label}<small>{num(svc.tonnes)} t</small></span>
            </button>
          );
        })}
      </div>
      <p className="capacity">Available cargo capacity: <strong>{num(availableCapacity(settings))} t</strong> <span className="muted">of {num(settings.carrierCapacity)} t</span></p>
      <h2>Appearance</h2>
      <label>Tabs
        <span className="seg">
          {(['top', 'bottom'] as const).map((p) => (
            <button key={p} className={settings.tabsPosition === p ? 'on' : ''} aria-pressed={settings.tabsPosition === p} onClick={() => onChange({ ...settings, tabsPosition: p })}>{p === 'top' ? 'Top' : 'Bottom'}</button>
          ))}
        </span>
      </label>
      <div className="theme-grid" role="radiogroup" aria-label="Theme">
        {THEMES.map((t) => (
          <button key={t.key} data-theme={t.key} role="radio" aria-checked={settings.theme === t.key} className={`theme-tile${settings.theme === t.key ? ' on' : ''}`} onClick={() => onChange({ ...settings, theme: t.key })}>
            <span className="swatches" aria-hidden="true"><i style={{ background: 'var(--acc)' }} /><i style={{ background: 'var(--buy)' }} /><i style={{ background: 'var(--good)' }} /><i style={{ background: 'var(--bad)' }} /></span>
            <strong>{t.label}</strong>
            <small>{t.blurb}</small>
          </button>
        ))}
      </div>
      <h2>Backup</h2>
      <div className="row">
        <button onClick={exportData}>Export</button>
        <label className="btn">Import<input type="file" accept="application/json" hidden onChange={(e) => importData(e.target.files?.[0])} /></label>
      </div>
    </div>
  );
}
