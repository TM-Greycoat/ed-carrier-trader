export const cr = (n: number) => `${Math.round(n).toLocaleString()} cr`;
export const num = (n: number) => Math.round(n).toLocaleString();
export function ageLabel(iso: string, now = Date.now()) {
  const h = (now - Date.parse(iso)) / 36e5;
  if (h < 1) return `${Math.max(1, Math.round(h * 60))}m`;
  if (h < 48) return `${Math.round(h)}h`;
  return `${Math.round(h / 24)}d`;
}
export const ageClass = (iso: string) => {
  const h = (Date.now() - Date.parse(iso)) / 36e5;
  return h < 12 ? 'fresh' : h < 48 ? 'ok' : 'stale';
};
export const mil = (n: number) => `${(n / 1e6).toFixed(1)}m`;
