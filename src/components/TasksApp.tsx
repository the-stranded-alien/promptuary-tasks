"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Contrast, Download, Help, IconStyleContext, Moon, Pause, Play, Plus, Reset, Search, Settings, Skip, Sun, Versions, X } from "@/icons";
import * as data from "@/lib/data";
import { useLook } from "@/lib/look";
import { notify } from "@/lib/notify";
import { keys } from "@/lib/platform";
import { registerWorker } from "@/lib/pwa";
import { APP_VERSION, RELEASES } from "@/lib/releases";
import { useSaved, whenRefused } from "@/lib/store";
import { focusToday, formatTime } from "@/lib/timer";
import HelpDialog from "./HelpDialog";
import Palette, { type Command } from "./Palette";
import SettingsDialog, { SECTIONS, type SectionId } from "./SettingsDialog";
import TaskPanel from "./TaskPanel";
import TimerPanel from "./TimerPanel";
import type { Session, TimerMode } from "./types";
import { IconButton } from "./ui";
import { useSound } from "./useSound";
import { useTimer } from "./useTimer";

const SEEN = "pm-last-version";
interface Toast { id: number; message: string; action?: { label: string; run: () => void }; stays?: boolean }
type Open = { what: "settings"; section: SectionId } | { what: "help" } | { what: "palette" } | null;

/** True once after an update. Earlier versions always saved a task list, so without one this is a first visit. */
function checkUpdate(): boolean {
  data.startDay();
  try {
    const seen = localStorage.getItem(SEEN), returning = seen !== null || localStorage.getItem(data.TASKS_KEY) !== null;
    localStorage.setItem(SEEN, APP_VERSION);
    return returning && seen !== APP_VERSION;
  } catch { return false; }
}

// React may start the first render more than once, and only the first check can tell
let updated: boolean | undefined;
const isUpdate = () => (updated ??= checkUpdate());

/** Rendered only in the browser (see page.tsx), so state can start from localStorage. */
export default function TasksApp() {
  const [showNew, setShowNew] = useState(isUpdate);
  const tasks = useSaved(data.tasks), sessions = useSaved(data.history), settings = useSaved(data.settings);
  const [open, setOpen] = useState<Open>(null);
  const look = useLook();
  const { dark, contrast, setTheme, setContrast } = look;
  const [toast, setToast] = useState<Toast | null>(null);
  const [spoken, setSpoken] = useState("");
  const toastId = useRef(0);
  const addRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((message: string, action?: Toast["action"], stays?: boolean) => setToast({ id: ++toastId.current, message, action, stays }), []);
  useEffect(() => {
    if (!toast || toast.stays) return;
    const t = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => whenRefused(() => showToast("Your changes couldn’t be saved. This browser’s storage is full or blocked. Back up now in Settings.")), [showToast]);
  useEffect(() => registerWorker(() => showToast("Tasks was updated.", { label: "Reload", run: () => location.reload() }, true)), [showToast]);

  const { unlock, playWorkComplete, playBreakComplete, playTick } = useSound();
  const timer = useTimer({
    onDone: (mode: TimerMode, session: Session, late: boolean) => {
      const focus = mode === "work";
      if (late) {
        const at = new Date(session.completedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
        if (focus) showToast(`Your focus session ended at ${at}, while Tasks was away. It’s in your history.`, { label: "Don’t count it", run: () => data.discount(session) });
        return;
      }
      if (settings.sound) (focus ? playWorkComplete : playBreakComplete)();
      const said = focus ? ["Focus session finished.", "Time for a break."] : ["Break finished.", "Ready to focus."];
      setSpoken(said.join(" "));
      if (settings.notify) notify(said[0], said[1]);
    },
    onTick: () => { if (settings.sound && settings.tick) playTick(); },
  });
  const { status, left, pause, reset, skip } = timer;
  const startTimer = timer.play;
  const play = useCallback(() => { unlock(); startTimer(); }, [unlock, startTimer]);
  const activeTask = tasks.find((t) => t.id === timer.taskId) ?? null;

  // The tab's title shows the time left
  useEffect(() => {
    const want = status === "idle" ? "Tasks" : `${formatTime(left)}${status === "paused" ? " paused" : ""} · Tasks`;
    const put = () => { if (document.title !== want) document.title = want; };
    put();
    // Next.js writes the page's own title again shortly after loading
    const watch = new MutationObserver(put);
    watch.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => watch.disconnect();
  }, [status, left]);

  const focusAdd = useCallback(() => { addRef.current?.focus(); }, []);

  // The installed app's shortcuts open /?start=1 and /?new=1
  useEffect(() => {
    const asked = new URLSearchParams(location.search);
    if (!asked.has("start") && !asked.has("new")) return;
    history.replaceState(null, "", "/");
    const t = setTimeout(asked.has("start") ? play : focusAdd);
    return () => clearTimeout(t);
  }, [play, focusAdd]);

  useEffect(() => {
    if (open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen({ what: "palette" }); return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (el.closest?.("input, textarea, select, [contenteditable]")) return;
      const key = e.key.toLowerCase();
      if (e.code === "Space") {
        if (el.closest?.("button, a")) return; // Space already presses the focused control
        e.preventDefault();
        if (status === "running") pause(); else play();
      } else if (key === "r") reset();
      else if (key === "n") skip();
      else if (key === "a") { e.preventDefault(); focusAdd(); }
      else if (key === "?") { e.preventDefault(); setOpen({ what: "help" }); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, status, play, pause, reset, skip, focusAdd]);

  const undo = (removed: data.Removed) => ({ label: "Undo", run: () => data.putBack(removed) });
  const removeTask = (id: string) => {
    const removed = data.deleteTask(id);
    if (removed) showToast(`“${removed.tasks[0].task.title}” was deleted.`, undo(removed));
  };
  const removeAll = () => { setOpen(null); showToast("Everything was deleted.", undo(data.deleteEverything())); };
  const restore = (backup: data.Backup) => {
    const done = data.restore(backup);
    setOpen(null);
    const parts = [done.tasks && `${done.tasks} ${done.tasks === 1 ? "task" : "tasks"}`, done.sessions && `${done.sessions} ${done.sessions === 1 ? "session" : "sessions"}`].filter(Boolean).join(" and ");
    if (!parts) showToast("You already have everything in this backup.");
    else if (done.saved) showToast(`Restored ${parts}.`, { label: "Undo", run: done.undo });
  };

  const close = useCallback(() => setOpen(null), []);
  const themeLabel = dark ? "Switch to light theme" : "Switch to dark theme";
  const running = status === "running";
  const commands = useMemo<Command[]>(() => [
    { id: "play", label: running ? "Pause the timer" : status === "paused" ? "Resume the timer" : "Start the timer", words: "play stop focus break session", keys: "Space", icon: running ? Pause : Play, run: running ? pause : play },
    { id: "reset", label: "Reset the timer", words: "restart stop", keys: "R", icon: Reset, run: reset },
    { id: "skip", label: "Skip to next", words: "break focus session", keys: "N", icon: Skip, run: skip },
    { id: "add", label: "Add a task", words: "new create", keys: "A", icon: Plus, run: focusAdd },
    { id: "theme", label: themeLabel, words: "appearance colour mode night", icon: dark ? Sun : Moon, run: () => setTheme(dark ? "light" : "dark") },
    { id: "contrast", label: contrast ? "Turn off high contrast" : "Turn on high contrast", words: "appearance accessibility", icon: Contrast, run: () => setContrast(!contrast) },
    { id: "backup", label: "Back up or restore tasks", words: "export import download file storage", icon: Download, run: () => setOpen({ what: "settings", section: "storage" }) },
    { id: "help", label: "Help and shortcuts", words: "keyboard how", keys: "?", icon: Help, run: () => setOpen({ what: "help" }) },
    ...SECTIONS.map((s) => ({ id: `set-${s.id}`, label: `Settings: ${s.label}`, words: "options preferences", icon: s.icon, run: () => setOpen({ what: "settings", section: s.id }) })),
  ], [running, status, play, pause, reset, skip, focusAdd, themeLabel, dark, contrast, setTheme, setContrast]);

  const today = useMemo(() => focusToday(sessions), [sessions]);

  return (
    <IconStyleContext.Provider value={dark ? "filled" : "two-tone"}>
      <header className="app-header">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- one page: a full load also picks up a new version */}
        <h1><a className="lockup" href="/" aria-label="Promptuary Tasks, home">
          {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG in a static export */}
          <img src="/favicon.svg" alt="" width="28" height="28" />
          <span><b>Promptuary </b><span className="lockup-app">Tasks</span></span>
        </a></h1>
        <button type="button" className="find" aria-keyshortcuts="Meta+K Control+K" onClick={() => setOpen({ what: "palette" })}>
          <Search size={14} /><span>Find a task or an action</span><kbd>{keys("Mod+K")}</kbd>
        </button>
        <div className="header-actions">
          <IconButton label="Find a task or an action" icon={Search} className="phone-only" onClick={() => setOpen({ what: "palette" })} />
          <IconButton label={themeLabel} icon={dark ? Sun : Moon} className="wide-only" onClick={() => setTheme(dark ? "light" : "dark")} />
          <IconButton label="High contrast" aria-pressed={contrast} icon={Contrast} className="wide-only" onClick={() => setContrast(!contrast)} />
          <IconButton label="Settings" icon={Settings} onClick={() => setOpen({ what: "settings", section: "appearance" })} />
          <IconButton label="Help (?)" icon={Help} className="tip-end" onClick={() => setOpen({ what: "help" })} />
        </div>
      </header>
      <main className="app">
        <TimerPanel
          timerMode={timer.mode} timerStatus={status} timeRemaining={left} totalTime={timer.total}
          completedPomodoros={timer.completed} pomodorosUntilLong={settings.pomodorosUntilLong}
          activeTask={activeTask} today={today}
          onPlay={play} onPause={pause} onReset={reset} onSkipForward={skip} onChangeMode={timer.changeMode}
        />
        <TaskPanel
          tasks={tasks} inputRef={addRef} sessions={sessions} activeTaskId={activeTask?.id ?? null}
          onSetActive={data.selectTask} onAddTask={data.addTask} onDeleteTask={removeTask} onToggleComplete={data.toggleDone}
        />
        <p className="sr-only" role="status">{spoken}</p>
      </main>
      <div className="toast-region" role="status">
        {toast && (
          <div className="toast" key={toast.id}>
            <span>{toast.message}</span>
            {toast.action && <button type="button" onClick={() => { setToast(null); toast.action?.run(); }}>{toast.action.label}</button>}
          </div>
        )}
      </div>
      {showNew && !open && (
        <aside className="whats-new" aria-label="What’s new">
          <header><Versions size={16} /><h2>New in Tasks {APP_VERSION}</h2><IconButton label="Close" icon={X} size={14} className="tip-end" onClick={() => setShowNew(false)} /></header>
          <ul>{RELEASES[0].notes.map((n) => <li key={n}>{n}</li>)}</ul>
          <button type="button" className="btn" onClick={() => { setShowNew(false); setOpen({ what: "settings", section: "versions" }); }}>See all versions</button>
        </aside>
      )}
      {open?.what === "settings" && <SettingsDialog start={open.section} look={look} onRestore={restore} onDeleteAll={removeAll} onClose={close} />}
      {open?.what === "help" && <HelpDialog onOpen={(section) => setOpen({ what: "settings", section })} onClose={close} />}
      {open?.what === "palette" && <Palette tasks={tasks} commands={commands} onSelect={data.selectTask} onAdd={(title) => { const t = data.addTask(title); if (t) showToast(`“${t.title}” was added.`); }} onClose={close} />}
    </IconStyleContext.Provider>
  );
}
