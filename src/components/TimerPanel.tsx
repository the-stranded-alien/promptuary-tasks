"use client";
import { Pause, Play, Reset, Skip } from "@/icons";
import { formatDuration, formatTime, MODE_LABELS } from "@/lib/timer";
import { IconButton } from "./ui";
import type { Task, TimerMode, TimerStatus } from "./types";

interface Props {
  timerMode: TimerMode;
  timerStatus: TimerStatus;
  timeRemaining: number;
  totalTime: number;
  completedPomodoros: number;
  pomodorosUntilLong: number;
  activeTask: Task | null;
  today: { count: number; seconds: number };
  onPlay: () => void;
  onPause: () => void;
  onReset: () => void;
  onSkipForward: () => void;
  onChangeMode: (mode: TimerMode) => void;
}

const SIZE = 320, STROKE = 14, R = (SIZE - STROKE) / 2, C = 2 * Math.PI * R;
const MODES: TimerMode[] = ["work", "short-break", "long-break"];

export default function TimerPanel({ timerMode, timerStatus, timeRemaining, totalTime, completedPomodoros, pomodorosUntilLong, activeTask, today, onPlay, onPause, onReset, onSkipForward, onChangeMode }: Props) {
  const running = timerStatus === "running";
  const isBreak = timerMode !== "work";
  const left = totalTime > 0 ? timeRemaining / totalTime : 1;
  // During a long break the round is complete, so every dot stays filled
  const inRound = timerMode === "long-break" && completedPomodoros > 0 ? pomodorosUntilLong : completedPomodoros % pomodorosUntilLong;

  return (
    <section className="timer" data-mode={isBreak ? "break" : "work"} aria-label="Timer">
      <div className="segmented" role="group" aria-label="Session type">
        {MODES.map((m) => (
          <button key={m} type="button" aria-pressed={timerMode === m} onClick={() => onChangeMode(m)}>{MODE_LABELS[m]}</button>
        ))}
      </div>

      <div className="dial">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
          <defs>
            <linearGradient id="prism" x1="0" y1="0" x2="1" y2="1">
              <stop className="p1" offset="0" /><stop className="p2" offset=".38" /><stop className="p3" offset=".62" /><stop className="p4" offset="1" />
            </linearGradient>
          </defs>
          <circle className="dial-track" cx={SIZE / 2} cy={SIZE / 2} r={R} strokeWidth={STROKE} />
          <circle className="dial-bar" cx={SIZE / 2} cy={SIZE / 2} r={R} strokeWidth={STROKE} strokeDasharray={C} strokeDashoffset={C * (1 - left)} transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`} />
        </svg>
        <div className="dial-text">
          <span className="eyebrow">{MODE_LABELS[timerMode]}{timerStatus === "paused" ? ", paused" : ""}</span>
          <span className="clock" role="timer" aria-label={`${formatTime(timeRemaining)} left`}>{formatTime(timeRemaining)}</span>
          <span className="now">{isBreak ? "Time to rest" : activeTask?.title ?? "No task selected"}</span>
        </div>
      </div>

      <div className="controls">
        <IconButton label="Reset (R)" aria-keyshortcuts="R" icon={Reset} size={20} onClick={onReset} />
        <button type="button" className="btn btn-primary btn-start" aria-keyshortcuts="Space" onClick={running ? onPause : onPlay}>
          {running ? <Pause size={20} variant="filled" /> : <Play size={20} variant="filled" />}
          {running ? "Pause" : timerStatus === "paused" ? "Resume" : isBreak ? "Start break" : "Start focus"}
        </button>
        <IconButton label="Skip to next (N)" aria-keyshortcuts="N" icon={Skip} className="tip-end" size={20} onClick={onSkipForward} />
      </div>

      <div className="round">
        <div className="dots" role="img" aria-label={`${inRound} of ${pomodorosUntilLong} sessions before a long break`}>
          {Array.from({ length: pomodorosUntilLong }, (_, i) => <span key={i} data-on={i < inRound || undefined} />)}
        </div>
        <p className="muted small">
          {today.count === 0 ? "No focus sessions yet today" : <>Today: <b>{today.count} {today.count === 1 ? "session" : "sessions"}</b>, <span className="mono">{formatDuration(today.seconds)}</span> of focus</>}
        </p>
      </div>

      <p className="timer-keys muted small"><span><kbd>Space</kbd> start or pause</span><span><kbd>R</kbd> reset</span><span><kbd>N</kbd> next</span><span><kbd>?</kbd> help</span></p>
    </section>
  );
}
