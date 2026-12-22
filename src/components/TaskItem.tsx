"use client";
import { Check, Timer, Trash } from "@/icons";
import { IconButton } from "./ui";
import type { Task } from "./types";

interface Props { task: Task; isActive: boolean; onSetActive: () => void; onDelete: () => void; onToggleComplete: () => void }

export default function TaskItem({ task, isActive, onSetActive, onDelete, onToggleComplete }: Props) {
  const { donePomodoros: done, estimatedPomodoros: planned, title } = task;
  return (
    <li className="task" data-active={isActive || undefined} data-done={task.completed || undefined}>
      <button type="button" role="checkbox" aria-checked={task.completed} aria-label={`Done: ${title}`} className="check" onClick={onToggleComplete}>
        <span>{task.completed && <Check size={12} strokeWidth={6} variant="outline" />}</span>
      </button>
      <button type="button" className="task-main" aria-pressed={isActive} onClick={onSetActive}>
        <span className="task-title">{title}</span>
        <span className="task-count">
          <Timer size={12} />
          <span aria-hidden="true">{done}/{planned}</span>
          <span className="sr-only">, {done} of {planned} {planned === 1 ? "session" : "sessions"}</span>
        </span>
      </button>
      <IconButton label={`Delete “${title}”`} data-tooltip="Delete" icon={Trash} size={15} danger className="task-delete tip-end" onClick={onDelete} />
    </li>
  );
}
