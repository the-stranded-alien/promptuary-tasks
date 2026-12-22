"use client";
import { useEffect, useId, useRef, useState } from "react";
import { App, Appearance, Check, Download, Info, Lock, Moon, Shield, Storage, Sun, SystemTheme, Timer, Trash, Upload, Versions, type Icon } from "@/icons";
import { download } from "@/lib/download";
import type { Theme, useLook } from "@/lib/look";
import { history, makeBackup, readBackup, settings, spaceUsed, tasks, whyNotABackup, type Backup } from "@/lib/data";
import { askToNotify, canNotify, notifyAllowed } from "@/lib/notify";
import { install, useInstall } from "@/lib/pwa";
import { APP_VERSION, RELEASES } from "@/lib/releases";
import { useSaved } from "@/lib/store";
import type { Settings } from "./types";
import { Confirm, Dialog, NumberField, Row, Switch } from "./ui";

export const SECTIONS = [
  { id: "appearance", label: "Appearance", icon: Appearance },
  { id: "timer", label: "Timer", icon: Timer },
  { id: "storage", label: "Storage", icon: Storage },
  { id: "app", label: "App", icon: App },
  { id: "versions", label: "Versions", icon: Versions },
  { id: "about", label: "About", icon: Info },
] as const satisfies readonly { id: string; label: string; icon: Icon }[];
export type SectionId = (typeof SECTIONS)[number]["id"];

const LAST_BACKUP = "pm-last-backup";
const LIMIT = 5_000_000; // what browsers allow a site in localStorage, in characters
const some = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const count = (t: number, s: number) => [t && some(t, "task"), s && some(s, "session")].filter(Boolean).join(" and ") || "nothing";
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const size = (n: number) => (n < 1000 ? "less than 1 KB" : n < 1_000_000 ? `${Math.round(n / 1000)} KB` : `${(n / 1_000_000).toFixed(1)} MB`);

interface Props {
  start: SectionId;
  look: ReturnType<typeof useLook>;
  onRestore: (backup: Backup) => void;
  onDeleteAll: () => void;
  onClose: () => void;
}

export default function SettingsDialog({ start, onClose, ...rest }: Props) {
  const [section, setSection] = useState<SectionId>(start);
  const title = useId();
  const panel = useRef<HTMLDivElement>(null);
  const go = (id: SectionId) => { setSection(id); panel.current?.scrollTo(0, 0); };
  return (
    <Dialog title="Settings" note="Saved in this browser." className="settings" bare onClose={onClose}>
      <div className="settings-body">
        <nav aria-label="Settings sections">
          {SECTIONS.map(({ id, label, icon: Ic }) => (
            <button key={id} type="button" aria-current={section === id ? "true" : undefined} onClick={() => go(id)}><Ic size={16} />{label}</button>
          ))}
        </nav>
        <div className="settings-panel" ref={panel} role="region" aria-labelledby={title} tabIndex={0}>
          <h3 id={title}>{SECTIONS.find((s) => s.id === section)?.label}</h3>
          {section === "appearance" && <AppearancePanel look={rest.look} />}
          {section === "timer" && <TimerSettings />}
          {section === "storage" && <StoragePanel {...rest} />}
          {section === "app" && <AppPanel />}
          {section === "versions" && RELEASES.map((r) => (
            <div key={r.version} className="release">
              <h4>{r.version} · {r.title}</h4>
              {r.date && <time dateTime={r.date}>{day(r.date)}</time>}
              <ul>{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>
            </div>
          ))}
          {section === "about" && (
            <div className="about">
              {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG in a static export */}
              <img src="/favicon.svg" alt="" width="48" height="48" />
              <h4>Promptuary Tasks <span className="chip">Version {APP_VERSION}</span></h4>
              <p>A focus timer with a task list. Work in short sessions with breaks between them. There is no account.</p>
              <p className="private"><Lock size={14} /> Runs on your device. Nothing is uploaded.</p>
              <div className="row">
                <a className="btn" href="https://promptuary.in" target="_blank" rel="noopener">More Promptuary apps</a>
                <a className="btn" href="https://github.com/the-stranded-alien/promptuary-tasks" target="_blank" rel="noopener">Source on GitHub</a>
              </div>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}

const THEMES: { id: Theme; label: string; icon: Icon }[] = [
  { id: "system", label: "System", icon: SystemTheme }, { id: "light", label: "Light", icon: Sun }, { id: "dark", label: "Dark", icon: Moon },
];

function AppearancePanel({ look }: { look: Props["look"] }) {
  return (
    <>
      <fieldset className="themes">
        <legend>Theme</legend>
        {THEMES.map(({ id, label, icon: Ic }) => (
          <label key={id} className="theme-card">
            <input type="radio" name="theme" value={id} checked={look.theme === id} onChange={() => look.setTheme(id)} />
            <span className={`theme-mini mini-${id}`} aria-hidden="true"><i /><i /><i /></span>
            <span className="theme-name"><Ic size={14} />{label}</span>
          </label>
        ))}
      </fieldset>
      <p className="hint">System follows your device, and changes when it does.</p>
      <Switch label="High contrast" hint="Stronger text and borders. Works with light and dark." checked={look.contrast} onChange={look.setContrast} />
    </>
  );
}

function TimerSettings() {
  const s = useSaved(settings);
  const [message, setMessage] = useState("");
  const set = <K extends keyof Settings>(key: K) => (value: Settings[K]) => { settings.update((now) => ({ ...now, [key]: value })); };
  const setNotify = async (on: boolean) => {
    const yes = on && await askToNotify();
    set("notify")(yes);
    setMessage(on && !yes ? "The browser doesn’t allow notifications from Tasks. You can change that in its site settings." : "");
  };
  return (
    <>
      <p className="hint">Changes apply straight away. A session you’ve already started keeps its length.</p>
      <NumberField label="Focus" unit="minutes" value={s.workDuration} min={1} max={60} onChange={set("workDuration")} />
      <NumberField label="Short break" unit="minutes" value={s.shortBreak} min={1} max={30} onChange={set("shortBreak")} />
      <NumberField label="Long break" unit="minutes" value={s.longBreak} min={1} max={60} onChange={set("longBreak")} />
      <NumberField label="Sessions before a long break" value={s.pomodorosUntilLong} min={2} max={8} onChange={set("pomodorosUntilLong")} />
      <h4 className="set-group">Start automatically</h4>
      <Switch label="Breaks" hint="Start the break when a session ends" checked={s.autoStartBreaks} onChange={set("autoStartBreaks")} />
      <Switch label="Focus sessions" hint="Start the next session when a break ends" checked={s.autoStartPomodoros} onChange={set("autoStartPomodoros")} />
      <h4 className="set-group">When time is up</h4>
      <Switch label="Chime" hint="Play a sound when a session or break ends" checked={s.sound} onChange={set("sound")} />
      <Switch label="Ticking" hint={s.sound ? "A quiet tick every second" : "Turn on the chime to use ticking"} checked={s.tick} disabled={!s.sound} onChange={set("tick")} />
      <Switch label="Notification" hint={canNotify() ? "Show one when Tasks is in the background" : "This browser doesn’t offer notifications here"} checked={s.notify && notifyAllowed()} disabled={!canNotify()} onChange={setNotify} />
      <p role="status" className="result">{message}</p>
    </>
  );
}

function StoragePanel({ onRestore, onDeleteAll }: Pick<Props, "onRestore" | "onDeleteAll">) {
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [found, setFound] = useState<Backup | null>(null);
  const [asking, setAsking] = useState(false);
  const [kept, setKept] = useState<boolean | null>(null);
  const [last, setLast] = useState(() => { try { return localStorage.getItem(LAST_BACKUP); } catch { return null; } });
  const here = [useSaved(tasks).length, useSaved(history).length] as const;
  const used = spaceUsed();
  const canKeep = !!navigator.storage?.persist;
  useEffect(() => { navigator.storage?.persisted?.().then(setKept).catch(() => {}); }, []);

  const backUp = () => {
    const now = new Date();
    download(`promptuary-tasks-backup-${now.toLocaleDateString("en-CA")}.json`, makeBackup(now), "application/json");
    try { localStorage.setItem(LAST_BACKUP, now.toISOString()); } catch { /* only the date is lost */ }
    setLast(now.toISOString());
    setMessage(`Downloaded a backup of ${count(...here)}.`);
  };
  const open = async (f: File | undefined) => {
    if (!f) return;
    const raw = await f.text().catch(() => "");
    const backup = readBackup(raw);
    if (file.current) file.current.value = "";
    setFound(backup);
    setMessage(backup ? "" : whyNotABackup(raw, f.name));
  };
  const keep = async () => {
    const yes = await navigator.storage.persist().catch(() => false);
    setKept(yes);
    setMessage(yes ? "Protected. The browser won’t clear your tasks by itself." : "The browser said no for now. Browsers often agree once you install Tasks or use it more. Until then, keep a backup.");
  };

  return (
    <>
      <div className="space">
        <p><span>Space used</span><span><b>{size(used)}</b> of about 5 MB</span></p>
        <div role="progressbar" aria-label="Space used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round((used / LIMIT) * 100))}><i style={{ width: `${Math.min(100, Math.max(1, (used / LIMIT) * 100))}%` }} /></div>
      </div>
      <Row label="Keep my tasks" hint={kept ? "Protected. The browser won’t clear them by itself." : canKeep ? "Browsers may clear site data when the disk is nearly full. Ask this one not to." : "This browser can’t promise to keep site data, so keep a backup."}>
        {kept ? <span className="done"><Check size={14} />Protected</span> : canKeep && <button type="button" className="btn" onClick={keep}><Shield size={14} />Keep my tasks</button>}
      </Row>
      <Row label="Back up" hint={last ? `Last backup: ${day(last)}.` : "Saves your tasks, history and timer settings to one file on your device."}>
        <button type="button" className="btn" onClick={backUp}><Download size={14} />Back up</button>
      </Row>
      <Row label="Restore" hint="Adds what’s in a backup to what’s here. Nothing here is removed or changed.">
        <button type="button" className="btn" onClick={() => file.current?.click()}><Upload size={14} />Restore…</button>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Backup file" onChange={(e) => open(e.target.files?.[0])} />
      </Row>
      <div role="status">
        {found && (
          <div className="found">
            <p>This backup has <b>{count(found.tasks.length, found.history.length)}</b>{found.exportedAt && ` from ${day(found.exportedAt)}`}.</p>
            <button type="button" className="btn" onClick={() => setFound(null)}>Cancel</button>
            <button type="button" className="btn btn-primary" onClick={() => onRestore(found)}>Add to my tasks</button>
          </div>
        )}
        {message && <p className="result">{message}</p>}
      </div>
      <Row label="Delete everything" hint="Removes every task and your history from this browser. Your settings stay.">
        <button type="button" className="btn btn-danger-quiet" disabled={!here[0] && !here[1]} onClick={() => setAsking(true)}><Trash size={14} />Delete everything…</button>
      </Row>
      {asking && (
        <Confirm title="Delete everything?" action={`Delete ${count(...here)}`} onClose={() => setAsking(false)} onConfirm={onDeleteAll}
          extra={<button type="button" className="btn push" onClick={backUp}><Download size={14} />Back up first</button>}>
          <p>This removes {count(...here)} from this browser. You can undo it for a few seconds afterwards. After that, only a backup brings them back.</p>
        </Confirm>
      )}
    </>
  );
}

function AppPanel() {
  const state = useInstall();
  return (
    <>
      <p className="hint">Installed, Tasks opens in its own window and from your dock or home screen. It works offline either way.</p>
      <div className="install">
        {/* eslint-disable-next-line @next/next/no-img-element -- a static icon in a static export */}
        <img src="/icon-192.png" alt="" width="42" height="42" />
        <div><b>Tasks</b><p>Version {APP_VERSION}</p></div>
        {state === "installed" && <span className="done"><Check size={14} />Installed</span>}
        {state === "available" && <button type="button" className="btn btn-primary" onClick={install}>Install</button>}
      </div>
      {state === "unavailable" && <p className="hint">This browser doesn’t offer installing from here. In Chrome or Edge, use the install icon in the address bar. In Safari, choose File → Add to Dock on a Mac, or Share → Add to Home Screen on iPhone and iPad.</p>}
    </>
  );
}
