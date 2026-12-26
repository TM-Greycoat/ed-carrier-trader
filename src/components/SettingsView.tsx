import { normalizeSettings, type Settings, type Trade } from '../lib/types';
import { NumInput } from './Card';

interface Props {
  settings: Settings;
  trades: Trade[];
  onChange: (s: Settings) => void;
  onImport: (s: Settings, t: Trade[]) => void;
}

export function SettingsView({ settings, trades, onChange, onImport }: Props) {
  const text = (label: string, key: 'carrierName' | 'carrierId') => (
    <label>{label}<input value={settings[key]} onChange={(e) => onChange({ ...settings, [key]: e.target.value })} /></label>
  );
  const exportData = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 2, settings: normalizeSettings(settings as unknown as Record<string, unknown>), trades }, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'carrier-trader-backup.json' }).click();
    URL.revokeObjectURL(url);
  };
  const importData = async (f?: File) => {
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      onImport(normalizeSettings({ ...settings, ...j.settings }), Array.isArray(j.trades) ? j.trades : []);
    } catch {
      alert('Invalid backup file');
    }
  };
  return (
    <div className="card form">
      <h2>Carrier</h2>
      {text('Name', 'carrierName')}
      {text('Carrier ID (XXX-XXX)', 'carrierId')}
      <label>Capacity (t)<NumInput value={settings.carrierCapacity} onChange={(n) => onChange({ ...settings, carrierCapacity: n })} /></label>
      <h2>Backup</h2>
      <div className="row">
        <button onClick={exportData}>Export</button>
        <label className="btn">Import<input type="file" accept="application/json" hidden onChange={(e) => importData(e.target.files?.[0])} /></label>
      </div>
    </div>
  );
}
