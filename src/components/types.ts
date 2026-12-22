export type TimerMode = "work" | "short-break" | "long-break";
export type TimerStatus = "idle" | "running" | "paused";

export interface Task {
  id: string;
  title: string;
  estimatedPomodoros: number;
  donePomodoros: number;
  completed: boolean;
  createdAt: number;
}

export interface Session {
  id: string;
  taskId: string | null;
  taskTitle: string;
  type: TimerMode;
  duration: number;
  completedAt: number;
}

export interface Settings {
  workDuration: number;
  shortBreak: number;
  longBreak: number;
  pomodorosUntilLong: number;
  autoStartBreaks: boolean;
  autoStartPomodoros: boolean;
  sound: boolean;
  tick: boolean;
  notify: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  workDuration: 25,
  shortBreak: 5,
  longBreak: 15,
  pomodorosUntilLong: 4,
  autoStartBreaks: false,
  autoStartPomodoros: false,
  sound: true,
  tick: false,
  notify: false,
};
