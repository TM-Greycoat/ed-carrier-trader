import type { ReactNode } from 'react';

const svg = (d: ReactNode) => <svg viewBox="0 0 24 24" aria-hidden="true">{d}</svg>;
export const NAV_ICONS = {
  opps: svg(<><path d="M8 3 4 7l4 4" /><path d="M4 7h16" /><path d="m16 21 4-4-4-4" /><path d="M20 17H4" /></>),
  active: svg(<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2" />),
  history: svg(<><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l4 2" /></>),
  watch: svg(<><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" /><circle cx="12" cy="12" r="3" /></>),
  settings: svg(<path d="M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4" />),
  about: svg(<><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></>),
};

export interface NavItem { key: string; label: string; icon: ReactNode; badge?: ReactNode }

export function Nav({ items, tab, onTab, position }: { items: NavItem[]; tab: string; onTab: (k: string) => void; position: 'top' | 'bottom' }) {
  return (
    <nav className={`nav ${position}`} aria-label="Sections">
      {items.map((i) => (
        <button key={i.key} className={tab === i.key ? 'on' : ''} aria-current={tab === i.key ? 'page' : undefined} onClick={() => onTab(i.key)}>
          <span className="nav-icon">{i.icon}{i.badge}</span>
          {i.label}
        </button>
      ))}
    </nav>
  );
}
