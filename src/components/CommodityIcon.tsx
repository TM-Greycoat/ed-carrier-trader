// Temporary design review: commodity category icons from three candidate sets (licences in ../assets/commodities).
const files = import.meta.glob<string>('../assets/commodities/*/*.svg', { eager: true, query: '?url', import: 'default' });

export const ICON_SETS = [
  { key: 'lucide', label: 'Lucide' },
  { key: 'tabler', label: 'Tabler' },
  { key: 'phosphor', label: 'Phosphor' },
] as const;
export type IconSet = (typeof ICON_SETS)[number]['key'];

export const CATEGORIES: [file: string, label: string][] = [
  ['chemicals', 'Chemicals'], ['consumer', 'Consumer Items'], ['foods', 'Foods'], ['industrial', 'Industrial Materials'],
  ['drugs', 'Legal Drugs'], ['machinery', 'Machinery'], ['medicines', 'Medicines'], ['metals', 'Metals'],
  ['minerals', 'Minerals'], ['salvage', 'Salvage'], ['slavery', 'Slavery'], ['technology', 'Technology'],
  ['textiles', 'Textiles'], ['waste', 'Waste'], ['weapons', 'Weapons'], ['other', 'Other'],
];

export function CommodityIcon({ set, category }: { set: IconSet; category: string }) {
  const url = files[`../assets/commodities/${set}/${category}.svg`];
  return <span className="com-icon" aria-hidden="true" style={{ maskImage: `url("${url}")` }} />;
}
