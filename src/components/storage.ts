// localStorage that never throws and never loses what it can't read: data that
// doesn't parse is copied aside before anything new is saved over it.
export function readJSON<T>(key: string, fallback: T, valid: (v: unknown) => boolean): T {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const value: unknown = JSON.parse(raw);
    if (valid(value)) return value as T;
  } catch { /* fall through */ }
  if (raw !== null) { try { localStorage.setItem(`${key}-unreadable`, raw); } catch { /* storage full or blocked */ } }
  return fallback;
}

export function writeJSON(key: string, value: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
