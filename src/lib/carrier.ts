// Fleet carrier IDs look like "K7J-W9Q": three letters/digits, a dash, three letters/digits.
const CLEAN = /[^A-Z0-9]/g;

// Uppercases, drops stray characters and inserts the dash as the user types.
export function formatCarrierId(input: string): string {
  const s = input.toUpperCase().replace(CLEAN, '').slice(0, 6);
  return s.length > 3 ? `${s.slice(0, 3)}-${s.slice(3)}` : s;
}

export const isValidCarrierId = (id: string) => /^[A-Z0-9]{3}-[A-Z0-9]{3}$/.test(id);

const REGISTRY_URL = (import.meta.env.VITE_REGISTRY_URL as string | undefined)?.replace(/\/$/, '');
const KEY = 'carrierRegistered';
const REFRESH_MS = 20 * 3600 * 1000;

// Tells the scheduler Worker to track this carrier's market. Only the ID is sent; repeated at most about daily.
export async function registerCarrier(rawId: string, now = Date.now()): Promise<void> {
  const id = formatCarrierId(rawId);
  if (!REGISTRY_URL || !isValidCarrierId(id)) return;
  try {
    const last = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { id: string; at: number } | null;
    if (last?.id === id && now - last.at < REFRESH_MS) return;
    const res = await fetch(`${REGISTRY_URL}/carriers`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
    if (res.ok) localStorage.setItem(KEY, JSON.stringify({ id, at: now }));
  } catch {
    // offline or registry unavailable: try again next time the app opens
  }
}
