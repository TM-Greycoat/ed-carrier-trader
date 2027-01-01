import asteroid from '../assets/stations/asteroid.svg';
import coriolis from '../assets/stations/coriolis.svg';
import dodec from '../assets/stations/dodec.svg';
import ocellus from '../assets/stations/ocellus.svg';
import orbis from '../assets/stations/orbis.svg';
import outpost from '../assets/stations/outpost.svg';
import type { MarketStation } from '../lib/types';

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
