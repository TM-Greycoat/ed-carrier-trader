import { useEffect, useMemo, useState } from 'react';
import { useLocal } from './lib/storage';
import { DEFAULT_SETTINGS, type MarketData, type Settings, type Trade } from './lib/types';
import { findOpportunities } from './lib/trades';
import { Opportunities } from './components/Opportunities';
import { Trades } from './components/Trades';
import { SettingsView } from './components/SettingsView';
import { About } from './components/About';

type Tab = 'opps' | 'active' | 'history' | 'settings' | 'about';

export function App() {
  const [tab, setTab] = useState<Tab>('opps');
  const [settings, setSettings] = useLocal<Settings>('settings', DEFAULT_SETTINGS);
  // migrate renamed settings (registration -> carrierId, minStock -> minSupply/minDemand)
  useEffect(() => {
    const old = settings as Settings & { carrierRegistration?: string; minStock?: number };
    if (old.carrierRegistration !== undefined || old.minStock !== undefined) {
      const { carrierRegistration, minStock, ...rest } = old;
      setSettings({
        ...rest,
        carrierId: rest.carrierId || carrierRegistration || '',
        ...(minStock !== undefined && { minSupply: minStock, minDemand: minStock }),
      });
    }
  }, [settings, setSettings]);
  const [trades, setTrades] = useLocal<Trade[]>('trades', []);
  const [data, setData] = useState<MarketData | null>(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    fetch(`${import.meta.env.BASE_URL}data/market.json?t=${Date.now()}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setData)
      .catch((e) => setError(`Could not load market data (${e.message})`));
  };
  useEffect(load, []);

  const opps = useMemo(() => (data ? findOpportunities(data, settings) : []), [data, settings]);
  const active = trades.filter((t) => t.status === 'active');
  const done = trades.filter((t) => t.status === 'complete');
  const tabs: [Tab, string][] = [
    ['opps', 'Trades'],
    ['active', `Active (${active.length})`],
    ['history', 'History'],
    ['settings', 'Settings'],
    ['about', 'About'],
  ];

  return (
    <>
      <header>
        <h1>{settings.carrierName || 'Carrier Trader'}{settings.carrierId && <small> {settings.carrierId}</small>}</h1>
        <nav>
          {tabs.map(([k, l]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
          ))}
        </nav>
      </header>
      <main>
        {tab === 'opps' && (
          <Opportunities onSettings={setSettings} data={data} error={error} opps={opps} settings={settings} onReload={load}
            onSelect={(t) => { setTrades((p) => [t, ...p]); setTab('active'); }} />
        )}
        {tab === 'active' && <Trades mode="active" settings={settings} trades={active} onChange={(t) => setTrades((p) => p.map((x) => (x.id === t.id ? t : x)))} onDelete={(id) => setTrades((p) => p.filter((x) => x.id !== id))} />}
        {tab === 'history' && <Trades mode="history" settings={settings} trades={done} onChange={(t) => setTrades((p) => p.map((x) => (x.id === t.id ? t : x)))} onDelete={(id) => setTrades((p) => p.filter((x) => x.id !== id))} />}
        {tab === 'settings' && <SettingsView settings={settings} onChange={setSettings} trades={trades} onImport={(s, t) => { setSettings(s); setTrades(t); }} />}
        {tab === 'about' && <About generatedAt={data?.generatedAt} />}
      </main>
    </>
  );
}
