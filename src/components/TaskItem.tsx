"use client";
import { useState } from "react";
import { Check, Flame, Trash2 } from "lucide-react";
import type { Task } from "./types";

interface Props {
  task: Task;
  isActive: boolean;
  onSetActive: () => void;
  onDelete: () => void;
  onToggleComplete: () => void;
}

export default function TaskItem({
  task,
  isActive,
  onSetActive,
  onDelete,
  onToggleComplete,
}: Props) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className={`task-item${isActive ? " active" : ""}`}
      style={{ opacity: task.completed ? 0.65 : 1 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={onSetActive}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && onSetActive()}
      aria-label={`Select task: ${task.title}`}
    >
      {/* Pomodoro count */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 2,
          color: "var(--pm-tomato)",
          fontSize: 11,
          flexShrink: 0,
          minWidth: 34,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        <Flame size={11} strokeWidth={2} />
        <span>
          {task.donePomodoros}/{task.estimatedPomodoros}
        </span>
      </div>

      {/* Title */}
      <span
        style={{
          fontSize: 13,
          flex: 1,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          color: task.completed ? "var(--pm-muted)" : "var(--pm-text)",
          textDecoration: task.completed ? "line-through" : "none",
        }}
      >
        {task.title}
      </span>

      {/* Delete (hover) */}
      {hovered && (
        <button
          className="icon-btn"
          style={{ width: 24, height: 24 }}
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          aria-label="Delete task"
        >
          <Trash2 size={13} />
        </button>
      )}

      {/* Checkbox */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggleComplete();
        }}
        aria-label={task.completed ? "Mark incomplete" : "Mark complete"}
        style={{
          width: 18,
          height: 18,
          borderRadius: 4,
          border: `1.5px solid ${task.completed ? "var(--pm-primary)" : "var(--pm-border)"}`,
          background: task.completed ? "var(--pm-primary)" : "transparent",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 0,
          flexShrink: 0,
          transition: "background 0.15s, border-color 0.15s",
        }}
      >
        {task.completed && <Check size={11} color="#fff" strokeWidth={3} />}
      </button>
    </div>
  );
}
