"use client";
import { useCallback, useEffect, useState } from "react";
import { nanoid } from "nanoid";
import type { Task } from "./types";

const KEY = "pm-tasks";

function load(): Task[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Task[]) : [];
  } catch {
    return [];
  }
}

function save(tasks: Task[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(tasks));
  } catch { /* quota */ }
}

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);

  useEffect(() => {
    setTasks(load());
  }, []);

  useEffect(() => {
    save(tasks);
  }, [tasks]);

  const addTask = useCallback((title: string) => {
    if (!title.trim()) return;
    setTasks((prev) => [
      ...prev,
      {
        id: nanoid(),
        title: title.trim(),
        estimatedPomodoros: 1,
        donePomodoros: 0,
        completed: false,
        createdAt: Date.now(),
      },
    ]);
  }, []);

  const deleteTask = useCallback((id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toggleComplete = useCallback((id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  }, []);

  const incrementDone = useCallback((id: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, donePomodoros: t.donePomodoros + 1 } : t
      )
    );
  }, []);

  const updateEstimate = useCallback((id: string, delta: number) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              estimatedPomodoros: Math.max(
                1,
                Math.min(8, t.estimatedPomodoros + delta)
              ),
            }
          : t
      )
    );
  }, []);

  return { tasks, addTask, deleteTask, toggleComplete, incrementDone, updateEstimate };
}
