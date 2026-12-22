"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { modeDuration, nextPhase, secondsLeft } from "@/lib/timer";
import type { Settings, TimerMode, TimerStatus } from "./types";

interface Options {
  settings: Settings;
  /** A phase ended with time spent on it, by finishing or by skipping. */
  onSessionComplete: (type: TimerMode, duration: number) => void;
  onPlaySound: (type: "work" | "break") => void;
  onPlayTick: () => void;
}

interface State { status: TimerStatus; mode: TimerMode; timeRemaining: number; totalTime: number; completedPomodoros: number }

export function useTimer(options: Options) {
  const { settings } = options;
  const [state, setState] = useState<State>(() => {
    const total = modeDuration("work", settings);
    return { status: "idle", mode: "work", timeRemaining: total, totalTime: total, completedPomodoros: 0 };
  });

  // The latest values, for callbacks and the interval
  const live = useRef(state);
  const opts = useRef(options);
  useEffect(() => { opts.current = options; });
  // A running timer counts to a wall-clock time, so throttled background tabs don't drift
  const endAt = useRef(0);

  const update = useCallback((patch: Partial<State>) => {
    live.current = { ...live.current, ...patch };
    setState(live.current);
  }, []);

  const advance = useCallback((elapsed: number) => {
    const { mode, completedPomodoros } = live.current;
    const { settings: s, onSessionComplete, onPlaySound } = opts.current;
    const counted = elapsed > 0;
    if (counted) {
      onPlaySound(mode === "work" ? "work" : "break");
      onSessionComplete(mode, elapsed);
    }
    const next = nextPhase(mode, completedPomodoros, counted, s);
    const total = modeDuration(next.mode, s);
    const auto = counted && (next.mode === "work" ? s.autoStartPomodoros : s.autoStartBreaks);
    endAt.current = Date.now() + total * 1000;
    update({ mode: next.mode, completedPomodoros: next.completed, totalTime: total, timeRemaining: total, status: auto ? "running" : "idle" });
  }, [update]);

  useEffect(() => {
    if (state.status !== "running") return;
    const check = () => {
      if (live.current.status !== "running") return;
      const left = secondsLeft(endAt.current, Date.now());
      if (left === 0) advance(live.current.totalTime);
      else if (left !== live.current.timeRemaining) {
        update({ timeRemaining: left });
        opts.current.onPlayTick();
      }
    };
    const id = setInterval(check, 250);
    document.addEventListener("visibilitychange", check);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", check); };
  }, [state.status, advance, update]);

  const play = useCallback(() => {
    if (live.current.status === "running") return;
    endAt.current = Date.now() + live.current.timeRemaining * 1000;
    update({ status: "running" });
  }, [update]);

  const pause = useCallback(() => {
    if (live.current.status === "running") update({ status: "paused", timeRemaining: Math.max(1, secondsLeft(endAt.current, Date.now())) });
  }, [update]);

  const reset = useCallback(() => update({ status: "idle", timeRemaining: live.current.totalTime }), [update]);

  const skipForward = useCallback(() => advance(live.current.totalTime - live.current.timeRemaining), [advance]);

  const changeMode = useCallback((mode: TimerMode) => {
    const total = modeDuration(mode, opts.current.settings);
    update({ status: "idle", mode, totalTime: total, timeRemaining: total });
  }, [update]);

  // When a length changes in Settings, keep the same share of the session left
  const { workDuration, shortBreak, longBreak } = settings;
  useEffect(() => {
    const { mode, status, totalTime, timeRemaining } = live.current;
    const total = (mode === "work" ? workDuration : mode === "short-break" ? shortBreak : longBreak) * 60;
    if (total === totalTime) return;
    const left = status === "idle" ? total : Math.max(1, Math.round((total * timeRemaining) / totalTime));
    endAt.current = Date.now() + left * 1000;
    update({ totalTime: total, timeRemaining: left });
  }, [workDuration, shortBreak, longBreak, update]);

  return { ...state, play, pause, reset, skipForward, changeMode };
}
