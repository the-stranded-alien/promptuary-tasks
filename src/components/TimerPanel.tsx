"use client";
import { useEffect } from "react";
import {
  SkipBack,
  SkipForward,
  Play,
  Pause,
  Moon,
  Sun,
} from "lucide-react";
import type { TimerMode, TimerStatus, Task } from "./types";

interface Props {
  timerMode: TimerMode;
  timerStatus: TimerStatus;
  timeRemaining: number;
  totalTime: number;
  completedPomodoros: number;
  pomodorosUntilLong: number;
  activeTask: Task | null;
  theme: "light" | "dark";
  onPlay: () => void;
  onPause: () => void;
  onReset: () => void;
  onSkipForward: () => void;
  onChangeMode: (mode: TimerMode) => void;
  onToggleTheme: () => void;
}

const RING_SIZE = 220;
const RING_STROKE = 6;
const RING_R = RING_SIZE / 2 - RING_STROKE / 2;
const CIRCUMFERENCE = 2 * Math.PI * RING_R;

const MODE_LABELS: Record<TimerMode, string> = {
  work: "Pomodoro",
  "short-break": "Short Break",
  "long-break": "Long Break",
};

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function TimerPanel({
  timerMode,
  timerStatus,
  timeRemaining,
  totalTime,
  completedPomodoros,
  pomodorosUntilLong,
  activeTask,
  theme,
  onPlay,
  onPause,
  onReset,
  onSkipForward,
  onChangeMode,
  onToggleTheme,
}: Props) {
  const isRunning = timerStatus === "running";
  const progress = totalTime > 0 ? timeRemaining / totalTime : 1;
  const dashOffset = CIRCUMFERENCE * (1 - progress);
  const dotsInCycle = completedPomodoros % pomodorosUntilLong;

  // Keyboard shortcuts
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
      if (e.code === "Space") {
        e.preventDefault();
        isRunning ? onPause() : onPlay();
      } else if (e.code === "KeyR") {
        onReset();
      } else if (e.code === "KeyN") {
        onSkipForward();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isRunning, onPlay, onPause, onReset, onSkipForward]);

  return (
    <div className="timer-panel">
      {/* Top bar — 44px, in normal flow */}
      <div className="panel-header" style={{ justifyContent: "flex-end" }}>
        <button
          className="icon-btn"
          onClick={onToggleTheme}
          aria-label="Toggle theme"
        >
          {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>

      {/* Timer area — fills remaining height, centered */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 28,
          padding: "24px 0",
        }}
      >
        {/* Mode tabs */}
        <div
          style={{
            display: "flex",
            gap: 4,
            background: "var(--pm-bg-panel)",
            borderRadius: 9999,
            padding: 4,
          }}
          role="tablist"
        >
          {(["work", "short-break", "long-break"] as TimerMode[]).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={timerMode === m}
              className={`mode-tab${timerMode === m ? " active" : ""}`}
              onClick={() => onChangeMode(m)}
            >
              {MODE_LABELS[m]}
            </button>
          ))}
        </div>

        {/* SVG ring with time overlay */}
        <div style={{ position: "relative", width: RING_SIZE, height: RING_SIZE }}>
          <svg
            width={RING_SIZE}
            height={RING_SIZE}
            viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
            style={{ transform: "rotate(-90deg)" }}
            aria-hidden="true"
          >
            {/* Track */}
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_R}
              fill="none"
              stroke="var(--pm-border)"
              strokeWidth={RING_STROKE}
            />
            {/* Progress arc */}
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_R}
              fill="none"
              stroke="var(--pm-primary)"
              strokeWidth={RING_STROKE}
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
              style={{ transition: "stroke-dashoffset 0.95s linear" }}
            />
          </svg>

          {/* Time + task name, centered over ring */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            <span
              style={{
                fontSize: 52,
                fontFamily: "ui-monospace, 'Cascadia Code', 'Source Code Pro', monospace",
                fontWeight: 600,
                letterSpacing: "-0.02em",
                color: "var(--pm-text)",
                fontVariantNumeric: "tabular-nums",
                lineHeight: 1,
              }}
            >
              {formatTime(timeRemaining)}
            </span>
            <span
              style={{
                fontSize: 12,
                color: "var(--pm-muted)",
                maxWidth: 140,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                textAlign: "center",
              }}
            >
              {activeTask
                ? activeTask.title.slice(0, 24)
                : "No task selected"}
            </span>
          </div>
        </div>

        {/* Controls */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          {/* Skip back (reset) */}
          <button
            className="icon-btn"
            style={{ width: 40, height: 40 }}
            onClick={onReset}
            aria-label="Reset timer (R)"
          >
            <SkipBack size={18} />
          </button>

          {/* Play / Pause */}
          <button
            className="play-btn"
            onClick={isRunning ? onPause : onPlay}
            aria-label={isRunning ? "Pause (Space)" : "Play (Space)"}
          >
            {isRunning ? <Pause size={22} fill="#fff" /> : <Play size={22} fill="#fff" />}
          </button>

          {/* Skip forward */}
          <button
            className="icon-btn"
            style={{ width: 40, height: 40 }}
            onClick={onSkipForward}
            aria-label="Skip to next (N)"
          >
            <SkipForward size={18} />
          </button>
        </div>

        {/* Session dots */}
        <div
          style={{ display: "flex", gap: 10, alignItems: "center" }}
          aria-label={`${dotsInCycle} of ${pomodorosUntilLong} pomodoros completed`}
        >
          {Array.from({ length: pomodorosUntilLong }).map((_, i) => (
            <div
              key={i}
              className={`session-dot${i < dotsInCycle ? " filled" : ""}`}
            />
          ))}
        </div>

        {/* Keyboard hint */}
        <p
          style={{
            fontSize: 11,
            color: "var(--pm-muted)",
            margin: 0,
            letterSpacing: "0.01em",
          }}
        >
          Space · play/pause &nbsp;·&nbsp; R · reset &nbsp;·&nbsp; N · next
        </p>
      </div>
    </div>
  );
}
