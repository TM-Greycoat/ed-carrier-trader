import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocal } from './lib/storage';
import { DEFAULT_SETTINGS, normalizeSettings, type MarketData, type Settings, type Trade } from './lib/types';
import { findOpportunities, newTrade, opportunityId } from './lib/trades';
import { Opportunities } from './components/Opportunities';
import { Trades } from './components/Trades';
import { SettingsView } from './components/SettingsView';
import { About } from './components/About';
import { Nav, NAV_ICONS, type NavItem } from './components/Nav';
import { History } from './components/History';
import { Watchlist } from './components/Watchlist';
import { BellIcon } from './components/Card';
import { registerCarrier } from './lib/carrier';
import { computeLive, type CarrierData } from './lib/live';
import { InsightsContext } from './components/Insights';
import type { SupplyData, TrafficData } from './lib/insights';
import { evaluateWatch, type Watch, type WatchData } from './lib/watch';

type Tab = 'opps' | 'active' | 'watch' | 'history' | 'settings' | 'about';

export function App() {
  const [tab, setTab] = useState<Tab>('opps');
  const [settings, setSettings] = useLocal<Settings>('settings', DEFAULT_SETTINGS);
  // drop/rename settings keys from older versions
  useEffect(() => {
    const keys = Object.keys(settings);
    const clean = normalizeSettings(settings as unknown as Record<string, unknown>);
    if (keys.some((k) => !(k in clean))) setSettings(clean);
  }, [settings, setSettings]);
  const [trades, setTrades] = useLocal<Trade[]>('trades', []);
  const [data, setData] = useState<MarketData | null>(null);
  const [error, setError] = useState('');
  const [watches, setWatches] = useLocal<Watch[]>('watches', []);
  const [watchData, setWatchData] = useState<WatchData | null>(null);
  const [carriers, setCarriers] = useState<CarrierData | null>(null);
  const [traffic, setTraffic] = useState<TrafficData | null>(null);
  const [supply, setSupply] = useState<SupplyData | null>(null);

  const load = () => {
    setError('');
    fetch(`${import.meta.env.BASE_URL}data/market.json?t=${Date.now()}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setData)
      .catch((e) => setError(`Could not load market data (${e.message})`));
  };
  useEffect(load, []);
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}data/watch.json?t=${Date.now()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setWatchData)
      .catch(() => setWatchData(null));
    fetch(`${import.meta.env.BASE_URL}data/carriers.json?t=${Date.now()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setCarriers)
      .catch(() => setCarriers(null));
    fetch(`${import.meta.env.BASE_URL}data/traffic.json?t=${Date.now()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setTraffic)
      .catch(() => setTraffic(null));
    fetch(`${import.meta.env.BASE_URL}data/supply.json?t=${Date.now()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setSupply)
      .catch(() => setSupply(null));
  }, []);

  useEffect(() => { void registerCarrier(settings.carrierId); }, [settings.carrierId]);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    const colour = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    if (colour) document.querySelector('meta[name=theme-color]')?.setAttribute('content', colour);
  }, [settings.theme]);

  const opps = useMemo(() => (data ? findOpportunities(data, settings) : []), [data, settings]);
  const active = trades.filter((t) => t.status === 'active');
  const activeIds = new Set(active.map(opportunityId));
  const live = useMemo(() => computeLive(active, data, watchData, carriers, settings.carrierId), [active, data, watchData, carriers, settings.carrierId]);
  const done = trades.filter((t) => t.status === 'complete');
  const hasWatchHits = watches.some((w) => evaluateWatch(w, watchData, settings, Date.now(), data).matches.length > 0);
  const tabs: NavItem[] = [
    { key: 'opps', label: 'Trades', icon: NAV_ICONS.opps },
    { key: 'active', label: 'Active', icon: NAV_ICONS.active, badge: active.length > 0 && <span className="nav-count">{active.length}</span> },
    { key: 'history', label: 'History', icon: NAV_ICONS.history },
    { key: 'watch', label: 'Watchlist', icon: NAV_ICONS.watch, badge: hasWatchHits && <span className="bell" aria-label="Watchlist has matches"><BellIcon /></span> },
    { key: 'settings', label: 'Settings', icon: NAV_ICONS.settings },
    { key: 'about', label: 'About', icon: NAV_ICONS.about },
  ];

  const nav = <Nav items={tabs} tab={tab} onTab={(k) => setTab(k as Tab)} position={settings.tabsPosition} />;

  return (
    <InsightsContext.Provider value={{ traffic, supply }}>
      <header>
        <h1>{settings.carrierName || 'Carrier Trader'}{settings.carrierId && <small> {settings.carrierId}</small>}</h1>
        {settings.tabsPosition === 'top' && nav}
      </header>
      <main className={settings.tabsPosition === 'bottom' ? 'pad-bottom' : undefined}>
        {tab === 'opps' && (
          <Opportunities onSettings={setSettings} data={data} error={error} opps={opps} settings={settings} activeIds={activeIds} onReload={load}
            onSelect={(o) => { setTrades((p) => [newTrade(o, new Date(), settings.carrierMargin), ...p]); setTab('active'); }} />
        )}
        {tab === 'active' && <Trades mode="active" live={live} settings={settings} trades={active} onChange={(t) => setTrades((p) => p.map((x) => (x.id === t.id ? t : x)))} onDelete={(id) => setTrades((p) => p.filter((x) => x.id !== id))} />}
        {tab === 'watch' && <Watchlist watches={watches} data={watchData} market={data} settings={settings} onChange={setWatches} />}
        {tab === 'history' && <History settings={settings} trades={done} onChange={(t) => setTrades((p) => p.map((x) => (x.id === t.id ? t : x)))} onDelete={(id) => setTrades((p) => p.filter((x) => x.id !== id))} />}
        {tab === 'settings' && <SettingsView settings={settings} onChange={setSettings} trades={trades} watches={watches} onImport={(s, t, w) => { setSettings(s); setTrades(t); setWatches(w); }} />}
        {tab === 'about' && <About generatedAt={data?.generatedAt} />}
      </main>
      {settings.tabsPosition === 'bottom' && nav}
    </InsightsContext.Provider>
  );
}
