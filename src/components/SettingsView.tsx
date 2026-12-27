import { formatCarrierId, isValidCarrierId } from '../lib/carrier';
import { normalizeSettings, type Settings, type Trade } from '../lib/types';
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
      <label>Capacity (t)<NumInput value={settings.carrierCapacity} onChange={(n) => onChange({ ...settings, carrierCapacity: n })} /></label>
      <h2>Backup</h2>
      <div className="row">
        <button onClick={exportData}>Export</button>
        <label className="btn">Import<input type="file" accept="application/json" hidden onChange={(e) => importData(e.target.files?.[0])} /></label>
      </div>
    </div>
  );
}
