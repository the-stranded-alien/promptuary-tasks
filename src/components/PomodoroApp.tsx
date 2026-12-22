"use client";
import { useCallback, useEffect, useState } from "react";
import { useTimer } from "./useTimer";
import { useSound } from "./useSound";
import { useTasks } from "./useTasks";
import { useHistory } from "./useHistory";
import TaskPanel from "./TaskPanel";
import TimerPanel from "./TimerPanel";
import SettingsModal from "./SettingsModal";
import type { Settings, TimerMode } from "./types";
import { DEFAULT_SETTINGS } from "./types";

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem("pm-settings");
    if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return DEFAULT_SETTINGS;
}

function saveSettings(s: Settings) {
  try {
    localStorage.setItem("pm-settings", JSON.stringify(s));
  } catch { /* quota */ }
}

export default function PomodoroApp() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [mounted, setMounted] = useState(false);

  // Hydrate from localStorage after mount to avoid SSR mismatch
  useEffect(() => {
    setSettings(loadSettings());
    const savedTheme = localStorage.getItem("pm-theme");
    if (savedTheme === "dark") {
      setTheme("dark");
      document.documentElement.setAttribute("data-theme", "dark");
    }
    setMounted(true);
  }, []);

  const { playWorkComplete, playBreakComplete, playTick } = useSound();
  const { tasks, addTask, deleteTask, toggleComplete, incrementDone } = useTasks();
  const { sessions, addSession } = useHistory();

  const activeTask = tasks.find((t) => t.id === activeTaskId) ?? null;

  const handleSessionComplete = useCallback(
    (type: TimerMode, duration: number) => {
      addSession(type, duration, activeTaskId, activeTask?.title ?? "No task");
      if (type === "work" && activeTaskId) {
        incrementDone(activeTaskId);
      }
    },
    [addSession, activeTaskId, activeTask, incrementDone]
  );

  const handlePlaySound = useCallback(
    (type: "work" | "break") => {
      if (!settings.sound) return;
      if (type === "work") playWorkComplete();
      else playBreakComplete();
    },
    [settings.sound, playWorkComplete, playBreakComplete]
  );

  const handleTick = useCallback(() => {
    if (settings.sound && settings.tick) playTick();
  }, [settings.sound, settings.tick, playTick]);

  const timer = useTimer({
    settings,
    onSessionComplete: handleSessionComplete,
    onPlaySound: handlePlaySound,
    onPlayTick: handleTick,
  });

  // Sync break mode color to CSS
  useEffect(() => {
    document.documentElement.setAttribute(
      "data-mode",
      timer.mode === "work" ? "work" : "break"
    );
  }, [timer.mode]);

  const handleSaveSettings = useCallback(
    (newSettings: Settings) => {
      setSettings(newSettings);
      saveSettings(newSettings);
      setShowSettings(false);
    },
    []
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      document.documentElement.setAttribute(
        "data-theme",
        next === "dark" ? "dark" : ""
      );
      try {
        localStorage.setItem("pm-theme", next);
      } catch { /* quota */ }
      return next;
    });
  }, []);

  // Prevent layout flash before hydration
  if (!mounted) {
    return (
      <div
        className="app"
        style={{ alignItems: "center", justifyContent: "center" }}
      />
    );
  }

  return (
    <div className="app">
      <TaskPanel
        tasks={tasks}
        sessions={sessions}
        activeTaskId={activeTaskId}
        onSetActive={setActiveTaskId}
        onAddTask={addTask}
        onDeleteTask={deleteTask}
        onToggleComplete={toggleComplete}
        onOpenSettings={() => setShowSettings(true)}
      />
      <TimerPanel
        timerMode={timer.mode}
        timerStatus={timer.status}
        timeRemaining={timer.timeRemaining}
        totalTime={timer.totalTime}
        completedPomodoros={timer.completedPomodoros}
        pomodorosUntilLong={settings.pomodorosUntilLong}
        activeTask={activeTask}
        theme={theme}
        onPlay={timer.play}
        onPause={timer.pause}
        onReset={timer.reset}
        onSkipForward={timer.skipForward}
        onChangeMode={timer.changeMode}
        onToggleTheme={toggleTheme}
      />
      {showSettings && (
        <SettingsModal
          settings={settings}
          onSave={handleSaveSettings}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
