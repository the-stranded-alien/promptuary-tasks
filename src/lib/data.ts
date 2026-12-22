// Everything Tasks saves, and every change to it. No React here, so it can be tested directly.
import { nanoid } from "nanoid";
import { DEFAULT_SETTINGS, type Session, type Settings, type Task, type TimerMode } from "@/components/types";
import { saved } from "./store";
import { dayStart, FRESH_TIMER, isTimer, modeDuration, nextPhase, type TimerState } from "./timer";

const APP = "Promptuary Tasks";
export const TASKS_KEY = "pm-tasks", HISTORY_KEY = "pm-history", SETTINGS_KEY = "pm-settings", TIMER_KEY = "pm-timer";
const MAX_SESSIONS = 1000;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown, or: number, min = 0, max = Infinity) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : or);

function cleanTasks(v: unknown): Task[] | null {
  if (!Array.isArray(v)) return null;
  return v.filter((t): t is Task => isObject(t) && typeof t.id === "string" && typeof t.title === "string").map((t) => ({
    id: t.id, title: t.title, estimatedPomodoros: num(t.estimatedPomodoros, 1, 1), donePomodoros: num(t.donePomodoros, 0), completed: t.completed === true, createdAt: num(t.createdAt, 0),
  }));
}
function cleanSessions(v: unknown): Session[] | null {
  if (!Array.isArray(v)) return null;
  return v.filter((s): s is Session => isObject(s) && typeof s.id === "string" && ["work", "short-break", "long-break"].includes(s.type as string) && typeof s.duration === "number" && typeof s.completedAt === "number")
    .map((s) => ({ id: s.id, taskId: typeof s.taskId === "string" ? s.taskId : null, taskTitle: typeof s.taskTitle === "string" ? s.taskTitle : "No task", type: s.type, duration: num(s.duration, 0), completedAt: s.completedAt }));
}
function cleanSettings(v: unknown): Settings | null {
  if (!isObject(v)) return null;
  const d = DEFAULT_SETTINGS, flag = (k: keyof Settings) => (typeof v[k] === "boolean" ? (v[k] as boolean) : (d[k] as boolean));
  return {
    workDuration: num(v.workDuration, d.workDuration, 1, 60), shortBreak: num(v.shortBreak, d.shortBreak, 1, 30), longBreak: num(v.longBreak, d.longBreak, 1, 60), pomodorosUntilLong: num(v.pomodorosUntilLong, d.pomodorosUntilLong, 2, 8),
    autoStartBreaks: flag("autoStartBreaks"), autoStartPomodoros: flag("autoStartPomodoros"), sound: flag("sound"), tick: flag("tick"), notify: flag("notify"),
  };
}

export const tasks = saved<Task[]>(TASKS_KEY, [], cleanTasks);
export const history = saved<Session[]>(HISTORY_KEY, [], cleanSessions);
export const settings = saved<Settings>(SETTINGS_KEY, DEFAULT_SETTINGS, cleanSettings);
export const timer = saved<TimerState>(TIMER_KEY, FRESH_TIMER, (v) => (isTimer(v) ? v : null));

/* ---- Tasks ---- */
export function addTask(title: string): Task | null {
  if (!title.trim()) return null;
  const task: Task = { id: nanoid(), title: title.trim(), estimatedPomodoros: 1, donePomodoros: 0, completed: false, createdAt: Date.now() };
  tasks.update((all) => [...all, task]);
  return task;
}
const patch = (id: string | null, change: (t: Task) => Partial<Task>) => { if (id && tasks.get().some((t) => t.id === id)) tasks.update((all) => all.map((t) => (t.id === id ? { ...t, ...change(t) } : t))); };
export const toggleDone = (id: string) => patch(id, (t) => ({ completed: !t.completed }));
export const selectTask = (taskId: string | null) => timer.update((t) => ({ ...t, taskId }));

/** What was taken away, with enough to put it back exactly where it was. */
export interface Removed { tasks: { task: Task; index: number }[]; sessions: Session[] }

export function deleteTask(id: string): Removed | null {
  const index = tasks.get().findIndex((t) => t.id === id);
  if (index < 0) return null;
  const task = tasks.get()[index];
  tasks.update((all) => all.filter((t) => t.id !== id));
  return { tasks: [{ task, index }], sessions: [] };
}
export function deleteEverything(): Removed {
  const removed = { tasks: tasks.get().map((task, index) => ({ task, index })), sessions: history.get() };
  tasks.set([]);
  history.set([]);
  return removed;
}
const merge = (a: Session[], b: Session[]) => {
  const ids = new Set(a.map((s) => s.id));
  return [...a, ...b.filter((s) => !ids.has(s.id))].sort((x, y) => y.completedAt - x.completedAt).slice(0, MAX_SESSIONS);
};
/** Undo a delete. Anything added since stays. */
export function putBack(removed: Removed) {
  tasks.update((all) => {
    const list = [...all];
    for (const { task, index } of removed.tasks) if (!list.some((t) => t.id === task.id)) list.splice(index, 0, task);
    return list;
  });
  if (removed.sessions.length) history.update((all) => merge(all, removed.sessions));
}

/* ---- Timer ---- */
/** Ends the current phase and sets up the next one. `late` means nobody was here when it ended. */
export function advance(elapsed: number, endedAt = Date.now(), late = false): { mode: TimerMode; session: Session | null } {
  const t = timer.get(), s = settings.get(), now = Date.now();
  let session: Session | null = null;
  if (elapsed > 0) {
    const task = tasks.get().find((x) => x.id === t.taskId);
    session = { id: nanoid(), taskId: task?.id ?? null, taskTitle: task?.title ?? "No task", type: t.mode, duration: elapsed, completedAt: endedAt };
    const added = session;
    history.update((all) => merge([added], all));
    if (t.mode === "work" && task) patch(task.id, (x) => ({ donePomodoros: x.donePomodoros + 1 }));
  }
  const next = nextPhase(t.mode, t.completed, elapsed > 0, s);
  const auto = !!session && !late && (next.mode === "work" ? s.autoStartPomodoros : s.autoStartBreaks);
  const total = modeDuration(next.mode, s);
  timer.set({ ...t, mode: next.mode, completed: next.completed, status: auto ? "running" : "idle", total, left: total, endAt: now + total * 1000, at: now });
  return { mode: t.mode, session };
}
/** For a session that ended while nobody was here and shouldn't count. */
export function discount(session: Session) {
  history.update((all) => all.filter((s) => s.id !== session.id));
  if (session.type === "work") patch(session.taskId, (t) => ({ donePomodoros: Math.max(0, t.donePomodoros - 1) }));
}
/** A new day starts a new round. */
export function startDay(now = Date.now()) {
  const t = timer.get();
  if (t.status === "idle" && t.at && dayStart(t.at) !== dayStart(now)) timer.set({ ...t, mode: "work", completed: 0, at: now });
}

/* ---- Backup ---- */
export interface Backup { tasks: Task[]; history: Session[]; settings: Settings | null; exportedAt: string | null }

export const makeBackup = (now = new Date()) =>
  JSON.stringify({ app: APP, version: 1, exportedAt: now.toISOString(), tasks: tasks.get(), history: history.get(), settings: settings.get() }, null, 2);

export function readBackup(raw: string): Backup | null {
  try {
    const data: unknown = JSON.parse(raw);
    if (!isObject(data) || data.app !== APP) return null;
    const list = cleanTasks(data.tasks);
    if (!list) return null;
    const date = typeof data.exportedAt === "string" && !Number.isNaN(Date.parse(data.exportedAt)) ? data.exportedAt : null;
    return { tasks: list, history: cleanSessions(data.history) ?? [], settings: cleanSettings(data.settings), exportedAt: date };
  } catch { return null; }
}
export function whyNotABackup(raw: string, name: string): string {
  try {
    const data: unknown = JSON.parse(raw);
    const from = isObject(data) && typeof data.app === "string" ? data.app.replace(/^promptuary[ -]/i, "").slice(0, 40) : "";
    if (from && from !== "Tasks") return `“${name}” is a backup from ${from}. Choose one from Tasks. Nothing was changed.`;
  } catch { /* not JSON */ }
  return `“${name}” isn’t a Tasks backup. Nothing was changed.`;
}

export interface Restored { tasks: number; sessions: number; saved: boolean; undo: () => void }
/** Adds what isn't here yet. What is here stays as it is, and settings come back only if none were chosen here. */
export function restore(b: Backup): Restored {
  const has = new Set(tasks.get().map((t) => t.id)), had = new Set(history.get().map((s) => s.id));
  const newTasks = b.tasks.filter((t, i) => !has.has(t.id) && b.tasks.findIndex((x) => x.id === t.id) === i);
  let ok = true, setBack = false;
  if (newTasks.length) ok = tasks.update((all) => [...all, ...newTasks]);
  const before = history.get();
  if (b.history.some((s) => !had.has(s.id))) ok = history.update((all) => merge(all, b.history)) && ok;
  let chosen = true;
  try { chosen = localStorage.getItem(SETTINGS_KEY) !== null; } catch { /* storage blocked */ }
  if (b.settings && !chosen) { ok = settings.set(b.settings) && ok; setBack = true; }
  const added = new Set(newTasks.map((t) => t.id));
  return {
    tasks: newTasks.length, sessions: history.get().filter((s) => !had.has(s.id)).length, saved: ok,
    undo: () => {
      tasks.update((all) => all.filter((t) => !added.has(t.id)));
      const fromFile = new Set(b.history.filter((s) => !had.has(s.id)).map((s) => s.id));
      history.update((all) => merge(all.filter((s) => !fromFile.has(s.id)), before));
      if (setBack) settings.set(DEFAULT_SETTINGS);
    },
  };
}

/** Characters used in localStorage, which is how browsers count its limit. */
export function spaceUsed(): number {
  try {
    let n = 0;
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i) ?? ""; n += k.length + (localStorage.getItem(k)?.length ?? 0); }
    return n;
  } catch { return 0; }
}
