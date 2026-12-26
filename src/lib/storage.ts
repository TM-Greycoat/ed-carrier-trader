import { useEffect, useState } from 'react';

export function useLocal<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return initial;
      const parsed = JSON.parse(raw);
      // (arrays previously saved as {0:..} by an earlier bug are recovered)
      // objects merge over defaults so newly added settings keep their default
      return Array.isArray(initial) ? (Array.isArray(parsed) ? parsed : parsed && typeof parsed === 'object' ? Object.values(parsed) : initial) : { ...initial, ...parsed };
    } catch {
      return initial;
    }
  });
  useEffect(() => localStorage.setItem(key, JSON.stringify(v)), [key, v]);
  return [v, setV] as const;
}
