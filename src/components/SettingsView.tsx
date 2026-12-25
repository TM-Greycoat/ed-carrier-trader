import type { Settings, Trade } from '../lib/types';

interface Props {
  settings: Settings;
  trades: Trade[];
  onChange: (s: Settings) => void;
  onImport: (s: Settings, t: Trade[]) => void;
}

export function SettingsView({ settings, trades, onChange, onImport }: Props) {
  const text = (label: string, key: 'carrierName' | 'carrierRegistration') => (
    <label>{label}<input value={settings[key]} onChange={(e) => onChange({ ...settings, [key]: e.target.value })} /></label>
  );
  const number = (label: string, key: Exclude<keyof Settings, 'carrierName' | 'carrierRegistration' | 'padSize'>) => (
    <label>{label}<input type="number" inputMode="numeric" value={settings[key]} onChange={(e) => onChange({ ...settings, [key]: Number(e.target.value) })} /></label>
  );
  const exportData = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ settings, trades }, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'carrier-trader-backup.json' }).click();
    URL.revokeObjectURL(url);
  };
  const importData = async (f?: File) => {
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      onImport({ ...settings, ...j.settings }, j.trades ?? []);
    } catch {
      alert('Invalid backup file');
    }
  };
  return (
    <div className="card form">
      <h2>Carrier</h2>
      {text('Name', 'carrierName')}
      {text('Registration', 'carrierRegistration')}
      {number('Capacity (t)', 'carrierCapacity')}
      <h2>Trade</h2>
      {number('Max buy→sell distance (ly)', 'radiusLy')}
      {number('Min loader profit (cr/t)', 'minLoaderProfit')}
      {number('Min unloader profit (cr/t)', 'minUnloaderProfit')}
      {number('Min supply / demand (t)', 'minStock')}
      {number('Max data age (days)', 'maxAgeDays')}
      <label>Landing pad
        <select value={settings.padSize} onChange={(e) => onChange({ ...settings, padSize: e.target.value as 'L' | 'M' })}>
          <option value="L">Large only</option>
          <option value="M">Large or medium</option>
        </select>
      </label>
      <h2>Backup</h2>
      <div className="row">
        <button onClick={exportData}>Export</button>
        <label className="btn">Import<input type="file" accept="application/json" hidden onChange={(e) => importData(e.target.files?.[0])} /></label>
      </div>
    </div>
  );
}
