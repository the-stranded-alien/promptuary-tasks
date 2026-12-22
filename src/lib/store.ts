// One saved value in localStorage. It is read fresh every time, so tabs never overwrite each
// other's changes, and data that can't be read is copied aside before anything replaces it.
import { useSyncExternalStore } from "react";

export interface Saved<T> { get(): T; set(value: T): boolean; update(fn: (value: T) => T): boolean; subscribe(l: () => void): () => void }

let refusedListener = () => {};
/** Runs when the browser refuses to save. The value then lasts until the tab closes. */
export const whenRefused = (l: () => void) => { refusedListener = l; return () => { refusedListener = () => {}; }; };

export function saved<T>(key: string, fallback: T, clean: (v: unknown) => T | null): Saved<T> {
  const listeners = new Set<() => void>();
  let lastRaw: string | null | undefined, last = fallback;
  let refused: { value: T } | null = null;

  const get = (): T => {
    if (refused) return refused.value;
    let raw: string | null = null;
    try { raw = localStorage.getItem(key); } catch { /* storage blocked */ }
    if (raw === lastRaw) return last;
    lastRaw = raw;
    last = fallback;
    if (raw === null) return last;
    let whole = false;
    try {
      const data: unknown = JSON.parse(raw), value = clean(data);
      if (value !== null) { last = value; whole = !Array.isArray(data) || (value as unknown[]).length === data.length; }
    } catch { /* not JSON */ }
    if (!whole) { try { localStorage.setItem(`${key}-unreadable`, raw); } catch { /* storage full */ } }
    return last;
  };
  const tell = () => listeners.forEach((l) => l());
  const set = (value: T): boolean => {
    try { localStorage.setItem(key, JSON.stringify(value)); refused = null; } catch { refused = { value }; }
    tell();
    if (refused) refusedListener();
    return !refused;
  };
  const onStorage = (e: StorageEvent) => { if (e.key === key || e.key === null) tell(); };
  return {
    get, set,
    update: (fn) => set(fn(get())),
    subscribe: (l) => {
      if (!listeners.size) window.addEventListener("storage", onStorage);
      listeners.add(l);
      return () => { listeners.delete(l); if (!listeners.size) window.removeEventListener("storage", onStorage); };
    },
  };
}

export const useSaved = <T,>(store: Saved<T>): T => useSyncExternalStore(store.subscribe, store.get, store.get);
