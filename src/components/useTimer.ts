"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { advance, settings, timer } from "@/lib/data";
import { useSaved } from "@/lib/store";
import { modeDuration, pause as paused, play as playing, secondsLeft, view } from "@/lib/timer";
import type { Session, TimerMode } from "./types";

interface Options {
  /** A phase ended. `late` means Tasks was closed or asleep when it did. */
  onDone: (mode: TimerMode, session: Session, late: boolean) => void;
  onTick: () => void;
}
const LATE = 60_000;

/** Browsers slow down timers in hidden tabs to one a minute, but not in workers. */
function steady(run: () => void): () => void {
  const id = setInterval(run, 250);
  let worker: Worker | null = null;
  try {
    const url = URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 500)"], { type: "text/javascript" }));
    worker = new Worker(url);
    worker.onmessage = run;
    URL.revokeObjectURL(url);
  } catch { /* the interval alone still works */ }
  return () => { clearInterval(id); worker?.terminate(); };
}

export function useTimer(options: Options) {
  const state = useSaved(timer), prefs = useSaved(settings);
  const [now, setNow] = useState(Date.now);
  const opts = useRef(options);
  useEffect(() => { opts.current = options; });
  // One tab ends sessions and ticks, so nothing is counted or heard twice. When it closes, another takes over.
  const leader = useRef(false);
  const shown = useRef(-1);

  const check = useCallback(() => {
    const t = timer.get(), time = Date.now();
    if (t.status !== "running") return;
    const left = secondsLeft(t.endAt, time);
    if (left === 0 && leader.current) {
      const late = time - t.endAt > LATE;
      const { mode, session } = advance(t.total, t.endAt, late);
      if (session) opts.current.onDone(mode, session, late);
    } else if (left !== shown.current) {
      if (leader.current && shown.current > left) opts.current.onTick();
      shown.current = left;
      setNow(time);
    }
  }, []);

  useEffect(() => {
    if (!navigator.locks) { leader.current = true; check(); return; }
    const stop = new AbortController();
    let release = () => {};
    navigator.locks.request("tasks-timer", { signal: stop.signal }, () => {
      leader.current = true;
      check();
      return new Promise<void>((r) => { release = r; });
    }).catch(() => {});
    return () => { leader.current = false; stop.abort(); release(); };
  }, [check]);

  useLayoutEffect(() => {
    if (state.status !== "running") return;
    shown.current = -1;
    check();
    const stop = steady(check);
    document.addEventListener("visibilitychange", check);
    return () => { stop(); document.removeEventListener("visibilitychange", check); };
  }, [state.status, state.endAt, check]);

  const play = useCallback(() => { timer.update((t) => playing(t, settings.get(), Date.now())); }, []);
  const pause = useCallback(() => { timer.update((t) => paused(t, Date.now())); }, []);
  const changeMode = useCallback((mode: TimerMode) => {
    const total = modeDuration(mode, settings.get());
    timer.update((t) => ({ ...t, mode, status: "idle", total, left: total, at: Date.now() }));
  }, []);
  const reset = useCallback(() => changeMode(timer.get().mode), [changeMode]);
  const skip = useCallback(() => {
    const { total, left } = view(timer.get(), settings.get(), Date.now());
    const { mode, session } = advance(total - left);
    if (session) opts.current.onDone(mode, session, false);
  }, []);

  return { ...state, ...view(state, prefs, now), play, pause, reset, skip, changeMode };
}
