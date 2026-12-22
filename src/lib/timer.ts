// Timer rules with no React in them, so they can be tested directly.
import type { Session, Settings, TimerMode, TimerStatus } from "@/components/types";

export const MODE_LABELS: Record<TimerMode, string> = {
  work: "Focus",
  "short-break": "Short break",
  "long-break": "Long break",
};

export function modeDuration(mode: TimerMode, s: Settings): number {
  if (mode === "work") return s.workDuration * 60;
  return (mode === "short-break" ? s.shortBreak : s.longBreak) * 60;
}

/** The one timer, shared by every tab. While idle, its length comes from the settings. */
export interface TimerState {
  status: TimerStatus; mode: TimerMode;
  /** Focus sessions finished today. */
  completed: number;
  /** The selected task. */
  taskId: string | null;
  /** In seconds: the whole session, and what was left when it was paused. */
  total: number; left: number;
  /** When a running session ends, by the clock, so a sleeping tab doesn't drift. */
  endAt: number;
  /** When it last changed. */
  at: number;
}
export const FRESH_TIMER: TimerState = { status: "idle", mode: "work", completed: 0, taskId: null, total: 0, left: 0, endAt: 0, at: 0 };

export function isTimer(v: unknown): v is TimerState {
  const t = v as TimerState;
  return !!t && typeof t === "object" && ["idle", "running", "paused"].includes(t.status) && t.mode in MODE_LABELS
    && [t.completed, t.total, t.left, t.endAt, t.at].every(Number.isFinite) && (t.taskId === null || typeof t.taskId === "string");
}

export function view(t: TimerState, s: Settings, now: number): { total: number; left: number } {
  if (t.status === "idle") { const total = modeDuration(t.mode, s); return { total, left: total }; }
  return { total: t.total, left: t.status === "paused" ? t.left : Math.min(t.total, secondsLeft(t.endAt, now)) };
}
export function play(t: TimerState, s: Settings, now: number): TimerState {
  if (t.status === "running") return t;
  const { total, left } = view(t, s, now);
  return { ...t, status: "running", total, left, endAt: now + left * 1000, at: now };
}
export const pause = (t: TimerState, now: number): TimerState =>
  (t.status === "running" ? { ...t, status: "paused", left: Math.max(1, Math.min(t.total, secondsLeft(t.endAt, now))), at: now } : t);

/** Whole seconds left until a wall-clock end time. */
export const secondsLeft = (endAt: number, now: number) => Math.max(0, Math.ceil((endAt - now) / 1000));

/** What follows a phase. A focus session nobody spent time on doesn't count. */
export function nextPhase(mode: TimerMode, completed: number, counted: boolean, s: Settings) {
  if (mode !== "work") return { mode: "work" as TimerMode, completed };
  const done = counted ? completed + 1 : completed;
  const long = counted && done % s.pomodorosUntilLong === 0;
  return { mode: (long ? "long-break" : "short-break") as TimerMode, completed: done };
}

export function formatTime(secs: number): string {
  return `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
}

export function formatDuration(secs: number): string {
  const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60;
  if (h) return m ? `${h}h ${m}m` : `${h}h`;
  if (m) return s ? `${m}m ${s}s` : `${m}m`;
  return `${s}s`;
}

export const dayStart = (t: number) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };

export function groupByDate(sessions: Session[], now = Date.now()) {
  const today = dayStart(now);
  const d = new Date(today);
  const yesterday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1).getTime();
  const groups = new Map<number, Session[]>();
  for (const s of sessions) {
    const day = dayStart(s.completedAt);
    groups.set(day, [...(groups.get(day) ?? []), s]);
  }
  return [...groups].map(([day, items]) => ({
    label: day === today ? "Today" : day === yesterday ? "Yesterday" : new Date(day).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    items,
  }));
}

export function focusToday(sessions: Session[], now = Date.now()) {
  const mine = sessions.filter((s) => s.type === "work" && dayStart(s.completedAt) === dayStart(now));
  return { count: mine.length, seconds: mine.reduce((n, s) => n + s.duration, 0) };
}
