// Lucide category icons (licence in ../assets/commodities/lucide).
import type { ReactNode } from 'react';
import { categoryOf } from '../lib/category';

const files = import.meta.glob<string>('../assets/commodities/lucide/*.svg', { eager: true, query: '?url', import: 'default' });

export function CommodityIcon({ commodity }: { commodity: string }) {
  const url = files[`../assets/commodities/lucide/${categoryOf(commodity)}.svg`];
  return <span className="com-icon" aria-hidden="true" style={{ maskImage: `url("${url}")` }} />;
}

// Accent banner shown at the top of commodity cards.
export function Banner({ commodity, children }: { commodity: string; children?: ReactNode }) {
  return (
    <div className="banner">
      <strong><CommodityIcon commodity={commodity} />{commodity}</strong>
      {children && <span className="hd-r">{children}</span>}
    </div>
  );
}
