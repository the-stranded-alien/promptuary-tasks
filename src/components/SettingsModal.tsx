"use client";
import { useState } from "react";
import { X } from "lucide-react";
import type { Settings } from "./types";

interface Props {
  settings: Settings;
  onSave: (s: Settings) => void;
  onClose: () => void;
}

function NumberField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="num-input">
      <label>{label}</label>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(e) => {
          const v = parseInt(e.target.value, 10);
          if (!isNaN(v)) onChange(Math.min(max, Math.max(min, v)));
        }}
      />
    </div>
  );
}

function ToggleRow({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        height: 36,
      }}
    >
      <span
        style={{
          fontSize: 13,
          color: disabled ? "var(--pm-muted)" : "var(--pm-text)",
        }}
      >
        {label}
      </span>
      <label className={`toggle${disabled ? " disabled" : ""}`}>
        <input
          type="checkbox"
          checked={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="toggle-track" />
      </label>
    </div>
  );
}

export default function SettingsModal({ settings, onSave, onClose }: Props) {
  const [local, setLocal] = useState<Settings>({ ...settings });

  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    setLocal((prev) => ({ ...prev, [key]: value }));
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.45)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 200,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: 360,
          background: "var(--pm-bg)",
          border: "1px solid var(--pm-border)",
          borderRadius: 14,
          overflow: "hidden",
          boxShadow: "0 20px 60px rgba(0,0,0,0.2)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="panel-header" style={{ padding: "0 16px" }}>
          <span style={{ fontSize: 14, fontWeight: 600, flex: 1, color: "var(--pm-text)" }}>
            Settings
          </span>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Durations */}
          <section>
            <p style={{ margin: "0 0 10px", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--pm-muted)" }}>
              Durations (minutes)
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <NumberField
                label="Work"
                value={local.workDuration}
                min={1}
                max={60}
                onChange={(v) => update("workDuration", v)}
              />
              <NumberField
                label="Short break"
                value={local.shortBreak}
                min={1}
                max={30}
                onChange={(v) => update("shortBreak", v)}
              />
              <NumberField
                label="Long break"
                value={local.longBreak}
                min={1}
                max={60}
                onChange={(v) => update("longBreak", v)}
              />
              <NumberField
                label="Pomodoros/cycle"
                value={local.pomodorosUntilLong}
                min={2}
                max={8}
                onChange={(v) => update("pomodorosUntilLong", v)}
              />
            </div>
          </section>

          {/* Auto-start */}
          <section>
            <p style={{ margin: "0 0 4px", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--pm-muted)" }}>
              Auto-start
            </p>
            <ToggleRow
              label="Auto-start breaks"
              value={local.autoStartBreaks}
              onChange={(v) => update("autoStartBreaks", v)}
            />
            <ToggleRow
              label="Auto-start pomodoros"
              value={local.autoStartPomodoros}
              onChange={(v) => update("autoStartPomodoros", v)}
            />
          </section>

          {/* Sound */}
          <section>
            <p style={{ margin: "0 0 4px", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: "var(--pm-muted)" }}>
              Sound
            </p>
            <ToggleRow
              label="Sound effects"
              value={local.sound}
              onChange={(v) => update("sound", v)}
            />
            <ToggleRow
              label="Tick sound"
              value={local.tick}
              disabled={!local.sound}
              onChange={(v) => update("tick", v)}
            />
          </section>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: "12px 16px",
            borderTop: "1px solid var(--pm-border)",
            display: "flex",
            justifyContent: "flex-end",
            gap: 8,
          }}
        >
          <button
            onClick={onClose}
            style={{
              height: 36,
              padding: "0 16px",
              borderRadius: 8,
              border: "1px solid var(--pm-border)",
              background: "transparent",
              color: "var(--pm-text)",
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            onClick={() => onSave(local)}
            style={{
              height: 36,
              padding: "0 20px",
              borderRadius: 8,
              border: "none",
              background: "var(--pm-primary)",
              color: "#fff",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
