"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { Contrast, IconStyleContext, Moon, Settings as SettingsIcon, Sun } from "@/icons";
import { focusToday, formatTime, MODE_LABELS } from "@/lib/timer";
import { readJSON, writeJSON } from "./storage";
import { useTimer } from "./useTimer";
import { useSound } from "./useSound";
import { useTasks } from "./useTasks";
import { useHistory } from "./useHistory";
import TaskPanel from "./TaskPanel";
import TimerPanel from "./TimerPanel";
import SettingsModal from "./SettingsModal";
import { IconButton } from "./ui";
import type { Settings, TimerMode } from "./types";
import { DEFAULT_SETTINGS } from "./types";

const isObject = (v: unknown) => typeof v === "object" && v !== null && !Array.isArray(v);
const store = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* storage blocked: the choice lasts for this visit */ } };
const noSubscribe = () => () => {};

interface Toast { id: number; message: string; undo?: () => void }

/** The page is prerendered empty; the app itself needs localStorage, so it renders only in the browser. */
export default function PomodoroApp() {
  const inBrowser = useSyncExternalStore(noSubscribe, () => true, () => false);
  return inBrowser ? <App /> : <main className="boot"><h1 className="sr-only">Promptuary Tasks</h1></main>;
}

function App() {
  const [settings, setSettings] = useState<Settings>(() => ({ ...DEFAULT_SETTINGS, ...readJSON<Partial<Settings>>("pm-settings", {}, isObject) }));
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  // The script in layout.tsx has already put the saved look on <html>
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const [contrast, setContrast] = useState(() => document.documentElement.classList.contains("high-contrast"));
  const [toast, setToast] = useState<Toast | null>(null);
  const [spoken, setSpoken] = useState("");
  const toastId = useRef(0);

  const showToast = useCallback((message: string, undo?: () => void) => setToast({ id: ++toastId.current, message, undo }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(t);
  }, [toast]);

  const saveFailed = useCallback(() => showToast("Your tasks couldn’t be saved. This browser’s storage is full or blocked."), [showToast]);
  const { playWorkComplete, playBreakComplete, playTick } = useSound();
  const { tasks, addTask, deleteTask, restoreTask, toggleComplete, incrementDone } = useTasks(saveFailed);
  const { sessions, addSession } = useHistory();
  const activeTask = tasks.find((t) => t.id === activeTaskId) ?? null;

  const timer = useTimer({
    settings,
    onSessionComplete: (type: TimerMode, duration: number) => {
      addSession(type, duration, activeTask?.id ?? null, activeTask?.title ?? "No task");
      if (type === "work" && activeTask) incrementDone(activeTask.id);
      setSpoken(type === "work" ? "Focus session finished. Time for a break." : "Break finished. Ready to focus.");
    },
    onPlaySound: (type) => { if (settings.sound) (type === "work" ? playWorkComplete : playBreakComplete)(); },
    onPlayTick: () => { if (settings.sound && settings.tick) playTick(); },
  });
  const { status, mode, timeRemaining, play, pause, reset, skipForward } = timer;

  // The tab's title shows the time left
  useEffect(() => {
    document.title = status === "idle" ? "Promptuary Tasks" : `${formatTime(timeRemaining)} ${status === "paused" ? "Paused" : MODE_LABELS[mode]} | Promptuary Tasks`;
  }, [status, mode, timeRemaining]);

  useEffect(() => {
    if (showSettings) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable]")) return;
      if (e.code === "Space") {
        if (el.closest("button, a")) return; // Space already presses the focused control
        e.preventDefault();
        if (status === "running") pause(); else play();
      } else if (e.key === "r" || e.key === "R") reset();
      else if (e.key === "n" || e.key === "N") skipForward();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showSettings, status, play, pause, reset, skipForward]);

  const setLook = (apply: () => void) => {
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) apply();
    else document.startViewTransition(() => flushSync(apply));
  };
  const toggleDark = () => setLook(() => {
    document.documentElement.classList.toggle("dark", !dark);
    store("pm-theme", dark ? "light" : "dark");
    setDark(!dark);
  });
  const toggleContrast = () => setLook(() => {
    document.documentElement.classList.toggle("high-contrast", !contrast);
    store("pm-contrast", contrast ? "normal" : "high");
    setContrast(!contrast);
  });

  const removeTask = (id: string) => {
    const index = tasks.findIndex((t) => t.id === id);
    const task = tasks[index];
    if (!task) return;
    const wasActive = id === activeTaskId;
    deleteTask(id);
    if (wasActive) setActiveTaskId(null);
    showToast(`“${task.title}” was deleted.`, () => { restoreTask(task, index); if (wasActive) setActiveTaskId(id); });
  };

  const today = useMemo(() => focusToday(sessions), [sessions]);

  return (
    <IconStyleContext.Provider value={dark ? "filled" : "two-tone"}>
      <header className="app-header">
        <h1 className="lockup">
          {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG in a static export */}
          <img src="/promptuary-mark.svg" alt="" width="28" height="28" />
          <span><b>Promptuary</b> <span className="lockup-app">Tasks</span></span>
        </h1>
        <div className="header-actions">
          <IconButton label={dark ? "Switch to light theme" : "Switch to dark theme"} icon={dark ? Sun : Moon} onClick={toggleDark} />
          <IconButton label="High contrast" aria-pressed={contrast} icon={Contrast} onClick={toggleContrast} />
          <IconButton label="Settings" icon={SettingsIcon} className="tip-end" onClick={() => setShowSettings(true)} />
        </div>
      </header>
      <main className="app">
        <TimerPanel
          timerMode={mode} timerStatus={status} timeRemaining={timeRemaining} totalTime={timer.totalTime}
          completedPomodoros={timer.completedPomodoros} pomodorosUntilLong={settings.pomodorosUntilLong}
          activeTask={activeTask} today={today}
          onPlay={play} onPause={pause} onReset={reset} onSkipForward={skipForward} onChangeMode={timer.changeMode}
        />
        <TaskPanel
          tasks={tasks} sessions={sessions} activeTaskId={activeTaskId}
          onSetActive={setActiveTaskId} onAddTask={addTask} onDeleteTask={removeTask} onToggleComplete={toggleComplete}
        />
        <p className="sr-only" role="status">{spoken}</p>
        <div className="toast-region" role="status">
          {toast && (
            <div className="toast" key={toast.id}>
              <span>{toast.message}</span>
              {toast.undo && <button type="button" onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button>}
            </div>
          )}
        </div>
      </main>
      {showSettings && (
        <SettingsModal
          settings={settings}
          onSave={(next) => { setSettings(next); if (!writeJSON("pm-settings", next)) showToast("Settings couldn’t be saved. They’ll last until you close this tab."); setShowSettings(false); }}
          onClose={() => setShowSettings(false)}
        />
      )}
    </IconStyleContext.Provider>
  );
}
