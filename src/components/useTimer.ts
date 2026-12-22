"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Settings, TimerMode, TimerStatus } from "./types";

interface UseTimerOptions {
  settings: Settings;
  onSessionComplete: (type: TimerMode, duration: number) => void;
  onPlaySound: (type: "work" | "break") => void;
  onPlayTick: () => void;
}

function modeDuration(mode: TimerMode, s: Settings): number {
  if (mode === "work") return s.workDuration * 60;
  if (mode === "short-break") return s.shortBreak * 60;
  return s.longBreak * 60;
}

export function useTimer({
  settings,
  onSessionComplete,
  onPlaySound,
  onPlayTick,
}: UseTimerOptions) {
  const [status, setStatus] = useState<TimerStatus>("idle");
  const [mode, setModeState] = useState<TimerMode>("work");
  const [timeRemaining, setTimeRemaining] = useState(
    () => settings.workDuration * 60
  );
  const [totalTime, setTotalTime] = useState(() => settings.workDuration * 60);
  const [completedPomodoros, setCompletedPomodoros] = useState(0);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Mutable ref that always holds latest values — safe to read inside callbacks
  const live = useRef({
    status,
    mode,
    timeRemaining,
    totalTime,
    completedPomodoros,
    settings,
    onSessionComplete,
    onPlaySound,
    onPlayTick,
  });
  live.current = {
    status,
    mode,
    timeRemaining,
    totalTime,
    completedPomodoros,
    settings,
    onSessionComplete,
    onPlaySound,
    onPlayTick,
  };

  const stopInterval = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const startInterval = useCallback(() => {
    stopInterval();
    intervalRef.current = setInterval(() => {
      const { settings: s } = live.current;
      if (s.sound && s.tick) live.current.onPlayTick();
      setTimeRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
  }, [stopInterval]);

  // Advance to the next phase (called on natural completion or skip)
  const advance = useCallback(
    (elapsedOverride?: number) => {
      stopInterval();
      const {
        mode: m,
        totalTime: t,
        timeRemaining: tr,
        completedPomodoros: cp,
        settings: s,
        onSessionComplete: osc,
        onPlaySound: ops,
      } = live.current;

      const elapsed = elapsedOverride ?? t - tr;
      ops(m === "work" ? "work" : "break");
      osc(m, elapsed > 0 ? elapsed : t);

      let nextCompleted = cp;
      let nextMode: TimerMode;

      if (m === "work") {
        nextCompleted = cp + 1;
        nextMode =
          nextCompleted % s.pomodorosUntilLong === 0
            ? "long-break"
            : "short-break";
      } else {
        nextMode = "work";
      }

      const nextDuration = modeDuration(nextMode, s);
      const autoStart =
        nextMode === "work" ? s.autoStartPomodoros : s.autoStartBreaks;

      setCompletedPomodoros(nextCompleted);
      setModeState(nextMode);
      setTotalTime(nextDuration);
      setTimeRemaining(nextDuration);
      setStatus(autoStart ? "running" : "idle");

      if (autoStart) {
        // start new interval after state is committed
        setTimeout(() => startInterval(), 0);
      }
    },
    [stopInterval, startInterval]
  );

  // Detect natural completion
  useEffect(() => {
    if (timeRemaining !== 0 || status !== "running") return;
    advance(live.current.totalTime);
  }, [timeRemaining, status, advance]);

  const play = useCallback(() => {
    if (live.current.status === "running") return;
    setStatus("running");
    startInterval();
  }, [startInterval]);

  const pause = useCallback(() => {
    stopInterval();
    setStatus("paused");
  }, [stopInterval]);

  const reset = useCallback(() => {
    stopInterval();
    setStatus("idle");
    setTimeRemaining(live.current.totalTime);
  }, [stopInterval]);

  const skipForward = useCallback(() => {
    const { totalTime: t, timeRemaining: tr } = live.current;
    advance(t - tr);
  }, [advance]);

  const changeMode = useCallback(
    (newMode: TimerMode) => {
      stopInterval();
      const duration = modeDuration(newMode, live.current.settings);
      setStatus("idle");
      setModeState(newMode);
      setTotalTime(duration);
      setTimeRemaining(duration);
    },
    [stopInterval]
  );

  // Proportional resize when duration settings change
  useEffect(() => {
    const { mode: m, status: st, totalTime: t, timeRemaining: tr } = live.current;
    const newTotal = modeDuration(m, settings);
    setTotalTime(newTotal);
    if (st === "idle") {
      setTimeRemaining(newTotal);
    } else {
      const ratio = t > 0 ? tr / t : 1;
      setTimeRemaining(Math.max(1, Math.round(newTotal * ratio)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.workDuration, settings.shortBreak, settings.longBreak]);

  // Cleanup on unmount
  useEffect(() => () => stopInterval(), [stopInterval]);

  return {
    status,
    mode,
    timeRemaining,
    totalTime,
    completedPomodoros,
    play,
    pause,
    reset,
    skipForward,
    changeMode,
  };
}
