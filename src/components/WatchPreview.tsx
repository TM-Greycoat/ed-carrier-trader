// Temporary design-review tab: watchlist card header styles and commodity icon sets.
import { useState } from 'react';
import { CATEGORIES, CommodityIcon, ICON_SETS, type IconSet } from './CommodityIcon';

const SAMPLES: [commodity: string, category: string, label: string][] = [
  ['Silver', 'metals', 'Metals'],
  ['Tritium', 'chemicals', 'Chemicals'],
];

const STYLES: [key: string, label: string][] = [
  ['badge', 'A · Icon badge'],
  ['banner', 'B · Accent banner'],
  ['hud', 'C · HUD title bar'],
  ['watermark', 'D · Watermark'],
  ['tab', 'E · Folder tab'],
  ['centre', 'F · Centred with rules'],
];

export function WatchPreview() {
  const [set, setSet] = useState<IconSet>('lucide');
  return (
    <>
      <p className="muted">Temporary design review: pick a header style (A–F) and an icon set. Every style shows the same information.</p>
      <span className="seg range" role="group" aria-label="Icon set">
        {ICON_SETS.map((s) => <button key={s.key} className={set === s.key ? 'on' : ''} aria-pressed={set === s.key} onClick={() => setSet(s.key)}>{s.label}</button>)}
      </span>

      <h2>Header styles</h2>
      {STYLES.map(([style, label]) => (
        <section key={style}>
          <small>{label}</small>
          {SAMPLES.map(([commodity, category, categoryLabel]) => (
            <div className={`card hdr hdr-${style}`} key={commodity}>
              <div className="hdr-title">
                <CommodityIcon set={set} category={category} />
                <span>{commodity}{style === 'badge' && <small>{categoryLabel}</small>}</span>
              </div>
              <div className="cols muted"><span>Buy below 4,500 cr</span><span>Sell above 49,000 cr</span></div>
            </div>
          ))}
        </section>
      ))}

      <h2>Icon sets by category</h2>
      {ICON_SETS.map((s) => (
        <div className="card" key={s.key}>
          <strong>{s.label}</strong>
          <div className="icon-grid">
            {CATEGORIES.map(([category, label]) => <span key={category}><CommodityIcon set={s.key} category={category} /><small>{label}</small></span>)}
          </div>
        </div>
      ))}
    </>
  );
}
