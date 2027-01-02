import asteroid from '../assets/stations/asteroid.svg';
import coriolis from '../assets/stations/coriolis.svg';
import dodec from '../assets/stations/dodec.svg';
import ocellus from '../assets/stations/ocellus.svg';
import orbis from '../assets/stations/orbis.svg';
import outpost from '../assets/stations/outpost.svg';
import { useState } from 'react';
import type { MarketStation } from '../lib/types';
import { copyText } from '../lib/clipboard';

// Keys are Spansh station types. Icons: EDAssets (MIT, see ../assets/stations/LICENSE).
const ICONS: Record<string, string> = {
  'Asteroid base': asteroid,
  'Coriolis Starport': coriolis,
  'Dodec Starport': dodec,
  'Ocellus Starport': ocellus,
  'Orbis Starport': orbis,
  Outpost: outpost,
};

/** Station name preceded by the icon for its type. Use this wherever a station is named. */
export function StationName({ station }: { station: Pick<MarketStation, 'name' | 'type'> }) {
  const icon = ICONS[station.type];
  return (
    <span className="stn">
      {icon && <span className="stn-icon" role="img" aria-label={station.type} title={station.type} style={{ maskImage: `url("${icon}")` }} />}
      {station.name}
    </span>
  );
}

/** System name that copies itself to the clipboard when clicked (handy for the in-game galaxy map search). */
export function SystemName({ name }: { name: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="sys" title="Click to copy system name" onClick={async (e) => {
      e.stopPropagation();
      await copyText(name);
      setDone(true);
      setTimeout(() => setDone(false), 1200);
    }}>
      {name}{done && <span className="sys-done" role="status"> ✓ copied</span>}
    </button>
  );
}
