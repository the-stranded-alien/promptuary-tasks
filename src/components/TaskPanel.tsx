"use client";
import { useState, useRef, KeyboardEvent } from "react";
import { Settings, ChevronDown, ChevronRight } from "lucide-react";
import TaskItem from "./TaskItem";
import type { Task, Session } from "./types";

interface Props {
  tasks: Task[];
  sessions: Session[];
  activeTaskId: string | null;
  onSetActive: (id: string | null) => void;
  onAddTask: (title: string) => void;
  onDeleteTask: (id: string) => void;
  onToggleComplete: (id: string) => void;
  onOpenSettings: () => void;
}

function formatDuration(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return m > 0 ? `${m}m${s > 0 ? ` ${s}s` : ""}` : `${s}s`;
}

function groupByDate(sessions: Session[]): { label: string; items: Session[] }[] {
  const groups = new Map<string, Session[]>();
  const now = new Date();
  const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayMs = todayMs - 86400000;

  for (const s of sessions) {
    const d = new Date(s.completedAt);
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    let label: string;
    if (dayStart === todayMs) label = "Today";
    else if (dayStart === yesterdayMs) label = "Yesterday";
    else label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

    if (!groups.has(label)) groups.set(label, []);
    groups.get(label)!.push(s);
  }

  return Array.from(groups.entries()).map(([label, items]) => ({ label, items }));
}

export default function TaskPanel({
  tasks,
  sessions,
  activeTaskId,
  onSetActive,
  onAddTask,
  onDeleteTask,
  onToggleComplete,
  onOpenSettings,
}: Props) {
  const [input, setInput] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const activeTasks = tasks.filter((t) => !t.completed);
  const doneTasks = tasks.filter((t) => t.completed);

  function handleAdd() {
    if (!input.trim()) return;
    onAddTask(input);
    setInput("");
    inputRef.current?.focus();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") handleAdd();
  }

  const historyGroups = groupByDate(sessions);

  return (
    <div className="task-panel">
      {/* Header */}
      <div className="panel-header">
        <span style={{ fontSize: 13, fontWeight: 600, color: "var(--pm-text)", flex: 1 }}>
          Tasks
        </span>
        {tasks.length > 0 && (
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              background: "var(--pm-primary-light)",
              color: "var(--pm-primary)",
              padding: "1px 7px",
              borderRadius: 10,
            }}
          >
            {tasks.length}
          </span>
        )}
        <button
          className="icon-btn"
          onClick={onOpenSettings}
          aria-label="Open settings"
        >
          <Settings size={15} />
        </button>
      </div>

      {/* Add task */}
      <div
        style={{
          display: "flex",
          gap: 6,
          padding: "8px 10px",
          borderBottom: "1px solid var(--pm-border)",
          flexShrink: 0,
        }}
      >
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Add task…"
          style={{
            flex: 1,
            height: 36,
            border: "1px solid var(--pm-border)",
            borderRadius: 8,
            background: "var(--pm-bg)",
            color: "var(--pm-text)",
            padding: "0 10px",
            fontSize: 13,
            outline: "none",
          }}
          aria-label="New task title"
        />
        <button
          onClick={handleAdd}
          disabled={!input.trim()}
          style={{
            height: 36,
            padding: "0 14px",
            borderRadius: 8,
            border: "none",
            background: input.trim() ? "var(--pm-primary)" : "var(--pm-border)",
            color: input.trim() ? "#fff" : "var(--pm-muted)",
            fontSize: 13,
            fontWeight: 500,
            cursor: input.trim() ? "pointer" : "default",
            transition: "background 0.15s",
            flexShrink: 0,
          }}
        >
          Add
        </button>
      </div>

      {/* Task list — scrollable flex-1 area */}
      <div
        className="scroll-area"
        style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "auto" }}
      >
        {/* Active tasks */}
        <div style={{ flexShrink: 0 }}>
          {activeTasks.length === 0 && doneTasks.length === 0 && (
            <div
              style={{
                textAlign: "center",
                padding: "32px 16px",
                color: "var(--pm-muted)",
                fontSize: 13,
              }}
            >
              No tasks yet. Add one above.
            </div>
          )}
          {activeTasks.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              isActive={task.id === activeTaskId}
              onSetActive={() =>
                onSetActive(task.id === activeTaskId ? null : task.id)
              }
              onDelete={() => onDeleteTask(task.id)}
              onToggleComplete={() => onToggleComplete(task.id)}
            />
          ))}
        </div>

        {/* Completed tasks toggle */}
        {doneTasks.length > 0 && (
          <div style={{ flexShrink: 0 }}>
            <button
              onClick={() => setShowDone((v) => !v)}
              style={{
                width: "100%",
                height: 36,
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "0 12px",
                border: "none",
                background: "transparent",
                color: "var(--pm-muted)",
                fontSize: 12,
                cursor: "pointer",
                borderTop: "1px solid var(--pm-border)",
              }}
            >
              {showDone ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              {showDone ? "Hide" : "Show"} {doneTasks.length} done
            </button>
            {showDone &&
              doneTasks.map((task) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  isActive={task.id === activeTaskId}
                  onSetActive={() =>
                    onSetActive(task.id === activeTaskId ? null : task.id)
                  }
                  onDelete={() => onDeleteTask(task.id)}
                  onToggleComplete={() => onToggleComplete(task.id)}
                />
              ))}
          </div>
        )}

        {/* Spacer to push history to bottom */}
        <div style={{ flex: 1 }} />

        {/* Session history */}
        <div style={{ borderTop: "1px solid var(--pm-border)", flexShrink: 0 }}>
          <button
            onClick={() => setShowHistory((v) => !v)}
            style={{
              width: "100%",
              height: 36,
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "0 12px",
              border: "none",
              background: "transparent",
              color: "var(--pm-muted)",
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            {showHistory ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            History
            {sessions.length > 0 && (
              <span style={{ marginLeft: "auto", fontSize: 11 }}>
                {sessions.length}
              </span>
            )}
          </button>

          {showHistory && (
            <div
              className="scroll-area"
              style={{ maxHeight: 200, overflow: "auto" }}
            >
              {historyGroups.length === 0 && (
                <div
                  style={{
                    padding: "12px",
                    color: "var(--pm-muted)",
                    fontSize: 12,
                    textAlign: "center",
                  }}
                >
                  No sessions yet.
                </div>
              )}
              {historyGroups.map(({ label, items }) => (
                <div key={label}>
                  <div
                    style={{
                      padding: "4px 12px 2px",
                      fontSize: 10,
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      color: "var(--pm-muted)",
                    }}
                  >
                    {label}
                  </div>
                  {items.map((s) => (
                    <div
                      key={s.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        padding: "5px 12px",
                        fontSize: 12,
                      }}
                    >
                      <div
                        className="history-dot"
                        style={{
                          background:
                            s.type === "work"
                              ? "var(--pm-tomato)"
                              : "var(--pm-green)",
                        }}
                      />
                      <span
                        style={{
                          flex: 1,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          color: "var(--pm-text)",
                        }}
                      >
                        {s.taskTitle}
                      </span>
                      <span style={{ color: "var(--pm-muted)", flexShrink: 0 }}>
                        {formatDuration(s.duration)}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
