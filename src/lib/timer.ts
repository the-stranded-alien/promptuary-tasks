// Timer rules with no React in them, so they can be tested directly.
import type { Session, Settings, TimerMode } from "@/components/types";

export const MODE_LABELS: Record<TimerMode, string> = {
  work: "Focus",
  "short-break": "Short break",
  "long-break": "Long break",
};

export function modeDuration(mode: TimerMode, s: Settings): number {
  if (mode === "work") return s.workDuration * 60;
  return (mode === "short-break" ? s.shortBreak : s.longBreak) * 60;
}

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

const dayStart = (t: number) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };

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
