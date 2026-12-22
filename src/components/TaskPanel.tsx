"use client";
import { useState, type FormEvent, type RefObject } from "react";
import { ChevronDown, ChevronRight, ListIcon, Lock, Plus } from "@/icons";
import { formatDuration, groupByDate, MODE_LABELS } from "@/lib/timer";
import TaskItem from "./TaskItem";
import type { Session, Task } from "./types";

interface Props {
  tasks: Task[];
  inputRef: RefObject<HTMLInputElement | null>;
  sessions: Session[];
  activeTaskId: string | null;
  onSetActive: (id: string | null) => void;
  onAddTask: (title: string) => void;
  onDeleteTask: (id: string) => void;
  onToggleComplete: (id: string) => void;
}

export default function TaskPanel({ tasks, inputRef, sessions, activeTaskId, onSetActive, onAddTask, onDeleteTask, onToggleComplete }: Props) {
  const [input, setInput] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [showDone, setShowDone] = useState(false);

  const open = tasks.filter((t) => !t.completed);
  const done = tasks.filter((t) => t.completed);

  function add(e: FormEvent) {
    e.preventDefault();
    if (input.trim()) { onAddTask(input); setInput(""); }
    inputRef.current?.focus();
  }

  const list = (items: Task[], label: string) => (
    <ul className="task-list" aria-label={label}>
      {items.map((task) => (
        <TaskItem
          key={task.id}
          task={task}
          isActive={task.id === activeTaskId}
          onSetActive={() => onSetActive(task.id === activeTaskId ? null : task.id)}
          onDelete={() => { onDeleteTask(task.id); inputRef.current?.focus(); }}
          onToggleComplete={() => onToggleComplete(task.id)}
        />
      ))}
    </ul>
  );

  return (
    <section className="tasks" aria-labelledby="tasks-title">
      <div className="tasks-head">
        <h2 id="tasks-title">Tasks</h2>
        {open.length > 0 && <span className="muted small">{open.length} to do</span>}
      </div>

      <form className="add" onSubmit={add}>
        <input ref={inputRef} className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Add a task" aria-label="New task" aria-keyshortcuts="A" enterKeyHint="done" maxLength={300} />
        <button type="submit" className="btn btn-primary" disabled={!input.trim()}><Plus size={14} variant="outline" /> Add</button>
      </form>

      <div className="tasks-scroll" role="region" aria-label="Task list and history" tabIndex={0}>
        {tasks.length === 0 && (
          <div className="empty">
            <span className="empty-icon"><ListIcon size={24} /></span>
            <p><b>What will you work on?</b></p>
            <p className="muted small">Add a task, then select it to count your focus sessions on it.</p>
          </div>
        )}
        {open.length > 0 && list(open, "Tasks to do")}
        {tasks.length > 0 && open.length === 0 && <p className="muted small all-done">Everything here is done.</p>}

        {done.length > 0 && (
          <>
            <button type="button" className="disclosure" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)}>
              {showDone ? <ChevronDown size={14} /> : <ChevronRight size={14} />} Done <span className="mono">{done.length}</span>
            </button>
            {showDone && list(done, "Done tasks")}
          </>
        )}

        <button type="button" className="disclosure" aria-expanded={showHistory} onClick={() => setShowHistory((v) => !v)}>
          {showHistory ? <ChevronDown size={14} /> : <ChevronRight size={14} />} History {sessions.length > 0 && <span className="mono">{sessions.length}</span>}
        </button>
        {showHistory && (
          <div className="history">
            {sessions.length === 0 && <p className="muted small">Sessions you finish show up here. The last 1,000 are kept.</p>}
            {groupByDate(sessions).map(({ label, items }) => (
              <section key={label}>
                <h3 className="eyebrow">{label}</h3>
                <ul>
                  {items.map((s) => (
                    <li key={s.id} data-type={s.type === "work" ? "work" : "break"}>
                      <span className="history-dot" aria-hidden="true" />
                      <span className="history-title">{s.type === "work" ? s.taskTitle : MODE_LABELS[s.type]}</span>
                      <span className="mono muted">{formatDuration(s.duration)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>

      <div className="tasks-foot">
        <p><Lock size={12} /> Runs on your device. Nothing is uploaded.</p>
        <a href="https://promptuary.in" target="_blank" rel="noopener">More Promptuary apps</a>
      </div>
    </section>
  );
}
