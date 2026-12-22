"use client";
import { useCallback, useEffect, useState } from "react";
import { nanoid } from "nanoid";
import type { Session, TimerMode } from "./types";

const KEY = "pm-history";
const MAX = 100;

function load(): Session[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session[]) : [];
  } catch {
    return [];
  }
}

function save(sessions: Session[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(sessions));
  } catch { /* quota */ }
}

export function useHistory() {
  const [sessions, setSessions] = useState<Session[]>([]);

  useEffect(() => {
    setSessions(load());
  }, []);

  useEffect(() => {
    save(sessions);
  }, [sessions]);

  const addSession = useCallback(
    (
      type: TimerMode,
      duration: number,
      taskId: string | null,
      taskTitle: string
    ) => {
      setSessions((prev) => {
        const next: Session[] = [
          {
            id: nanoid(),
            taskId,
            taskTitle,
            type,
            duration,
            completedAt: Date.now(),
          },
          ...prev,
        ];
        return next.slice(0, MAX);
      });
    },
    []
  );

  return { sessions, addSession };
}
