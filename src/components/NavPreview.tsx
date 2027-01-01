// Temporary design-review tab: five candidate navigation styles, each fully clickable with dummy tabs.
import { useState, type ReactNode } from 'react';

const svg = (d: ReactNode) => <svg viewBox="0 0 24 24" aria-hidden="true">{d}</svg>;
const ICONS: Record<string, ReactNode> = {
  Trades: svg(<><path d="M8 3 4 7l4 4" /><path d="M4 7h16" /><path d="m16 21 4-4-4-4" /><path d="M20 17H4" /></>),
  Active: svg(<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2" />),
  History: svg(<><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l4 2" /></>),
  Watchlist: svg(<><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" /><circle cx="12" cy="12" r="3" /></>),
  Settings: svg(<><path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4" /></>),
  About: svg(<><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></>),
};
const TABS = ['Trades', 'Active', 'History', 'Watchlist', 'Settings', 'About'];
const count: Record<string, number> = { Active: 2 };

interface NavProps { tab: string; onTab: (t: string) => void }
const label = (t: string) => <>{t}{count[t] != null && <span className="nav-count">{count[t]}</span>}</>;

const Underline = ({ tab, onTab }: NavProps) => (
  <nav className="nav nav-underline">{TABS.map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => onTab(t)}>{label(t)}</button>)}</nav>
);
const Pills = ({ tab, onTab }: NavProps) => (
  <nav className="nav nav-pills">{TABS.map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => onTab(t)}>{label(t)}</button>)}</nav>
);
const IconRow = ({ tab, onTab }: NavProps) => (
  <nav className="nav nav-icons">{TABS.map((t) => <button key={t} className={tab === t ? 'on' : ''} aria-label={t} onClick={() => onTab(t)}>{ICONS[t]}<span>{label(t)}</span></button>)}</nav>
);
const Segmented = ({ tab, onTab }: NavProps) => (
  <nav className="nav nav-segmented">{TABS.map((t) => <button key={t} className={tab === t ? 'on' : ''} onClick={() => onTab(t)}>{ICONS[t]}{label(t)}</button>)}</nav>
);
function Menu({ tab, onTab }: NavProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className="nav nav-menu">
      <button className="menu-head" aria-expanded={open} onClick={() => setOpen(!open)}>{ICONS[tab]}<span>{label(tab)}</span><b>{open ? '▴' : '▾'}</b></button>
      {open && <div className="menu-list">{TABS.filter((t) => t !== tab).map((t) => <button key={t} onClick={() => { onTab(t); setOpen(false); }}>{ICONS[t]}{label(t)}</button>)}</div>}
    </div>
  );
}

const STYLES: [string, (p: NavProps) => ReactNode, boolean][] = [
  ['A · Underline tabs', Underline, false],
  ['B · Accent pills (current)', Pills, false],
  ['C · Icon bar, bottom of the screen', IconRow, true],
  ['D · Segmented control with icons', Segmented, false],
  ['E · Dropdown menu', Menu, false],
];

function Sample({ Nav, bottom }: { Nav: (p: NavProps) => ReactNode; bottom: boolean }) {
  const [tab, setTab] = useState('Trades');
  const nav = <Nav tab={tab} onTab={setTab} />;
  return (
    <div className="card nav-sample">
      {!bottom && nav}
      <p className="muted">{tab} content appears here.</p>
      {bottom && nav}
    </div>
  );
}

export function NavPreview() {
  return (
    <>
      <p className="muted">Temporary design review: five navigation styles. Tap the tabs to see the selected state.</p>
      {STYLES.map(([name, Nav, bottom]) => <section key={name}><small>{name}</small><Sample Nav={Nav} bottom={bottom} /></section>)}
    </>
  );
}
