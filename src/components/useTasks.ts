"use client";
import { useCallback, useEffect, useState } from "react";
import { nanoid } from "nanoid";
import { readJSON, writeJSON } from "./storage";
import type { Task } from "./types";

const KEY = "pm-tasks";

// The app renders only in the browser (see PomodoroApp), so state can start from storage.
export function useTasks(onSaveFailed: () => void) {
  const [tasks, setTasks] = useState<Task[]>(() => readJSON<Task[]>(KEY, [], Array.isArray));

  useEffect(() => { if (!writeJSON(KEY, tasks)) onSaveFailed(); }, [tasks, onSaveFailed]);

  const addTask = useCallback((title: string) => {
    if (!title.trim()) return;
    setTasks((prev) => [...prev, { id: nanoid(), title: title.trim(), estimatedPomodoros: 1, donePomodoros: 0, completed: false, createdAt: Date.now() }]);
  }, []);

  const deleteTask = useCallback((id: string) => setTasks((prev) => prev.filter((t) => t.id !== id)), []);

  /** Undo a delete: put the task back where it was. */
  const restoreTask = useCallback((task: Task, index: number) => {
    setTasks((prev) => (prev.some((t) => t.id === task.id) ? prev : [...prev.slice(0, index), task, ...prev.slice(index)]));
  }, []);

  const patch = (id: string, change: (t: Task) => Partial<Task>) =>
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...change(t) } : t)));

  const toggleComplete = useCallback((id: string) => patch(id, (t) => ({ completed: !t.completed })), []);
  const incrementDone = useCallback((id: string) => patch(id, (t) => ({ donePomodoros: t.donePomodoros + 1 })), []);

  return { tasks, addTask, deleteTask, restoreTask, toggleComplete, incrementDone };
}
