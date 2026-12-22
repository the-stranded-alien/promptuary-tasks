"use client";
import { useState } from "react";
import { RELEASES } from "@/lib/releases";
import { Lock } from "@/icons";
import { Dialog, NumberField, Switch } from "./ui";
import type { Settings } from "./types";

export default function SettingsModal({ settings, onSave, onClose }: { settings: Settings; onSave: (s: Settings) => void; onClose: () => void }) {
  const [local, setLocal] = useState<Settings>(settings);
  const set = <K extends keyof Settings>(key: K) => (value: Settings[K]) => setLocal((prev) => ({ ...prev, [key]: value }));

  return (
    <Dialog
      title="Settings"
      onClose={onClose}
      footer={<>
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
        <button type="button" className="btn btn-primary" onClick={() => onSave(local)}>Save</button>
      </>}
    >
      <section>
        <h3 className="eyebrow">Lengths</h3>
        <NumberField label="Focus" unit="minutes" value={local.workDuration} min={1} max={60} onChange={set("workDuration")} />
        <NumberField label="Short break" unit="minutes" value={local.shortBreak} min={1} max={30} onChange={set("shortBreak")} />
        <NumberField label="Long break" unit="minutes" value={local.longBreak} min={1} max={60} onChange={set("longBreak")} />
        <NumberField label="Sessions before a long break" value={local.pomodorosUntilLong} min={2} max={8} onChange={set("pomodorosUntilLong")} />
      </section>
      <section>
        <h3 className="eyebrow">Start automatically</h3>
        <Switch label="Breaks" hint="Start the break when a session ends" checked={local.autoStartBreaks} onChange={set("autoStartBreaks")} />
        <Switch label="Focus sessions" hint="Start the next session when a break ends" checked={local.autoStartPomodoros} onChange={set("autoStartPomodoros")} />
      </section>
      <section>
        <h3 className="eyebrow">Sound</h3>
        <Switch label="Chime" hint="Play a sound when a session or break ends" checked={local.sound} onChange={set("sound")} />
        <Switch label="Ticking" hint={local.sound ? "A quiet tick every second" : "Turn on the chime to use ticking"} checked={local.tick} disabled={!local.sound} onChange={set("tick")} />
      </section>
      <section className="about">
        <h3 className="eyebrow">What’s new</h3>
        {RELEASES.map((r) => (
          <div key={r.version}>
            <h4>{r.version} · {r.title}</h4>
            <ul>{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          </div>
        ))}
        <p className="private"><Lock size={12} /> Runs on your device. Nothing is uploaded.</p>
      </section>
    </Dialog>
  );
}
