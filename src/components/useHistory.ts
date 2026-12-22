"use client";
import { useCallback, useEffect, useState } from "react";
import { nanoid } from "nanoid";
import { readJSON, writeJSON } from "./storage";
import type { Session, TimerMode } from "./types";

const KEY = "pm-history";
const MAX = 100;

export function useHistory() {
  const [sessions, setSessions] = useState<Session[]>(() => readJSON<Session[]>(KEY, [], Array.isArray));

  useEffect(() => { writeJSON(KEY, sessions); }, [sessions]);

  const addSession = useCallback((type: TimerMode, duration: number, taskId: string | null, taskTitle: string) => {
    setSessions((prev) => [{ id: nanoid(), taskId, taskTitle, type, duration, completedAt: Date.now() }, ...prev].slice(0, MAX));
  }, []);

  return { sessions, addSession };
}
