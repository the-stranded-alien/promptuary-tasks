"use client";
import { useState } from "react";
import { keys } from "@/lib/platform";
import { matches } from "@/lib/search";
import { Search } from "@/icons";
import type { SectionId } from "./SettingsDialog";
import { Dialog } from "./ui";

export const SHORTCUTS: { title: string; items: [string, string][] }[] = [
  { title: "Timer", items: [["Space", "Start or pause"], ["R", "Reset"], ["N", "Skip to next"]] },
  { title: "Anywhere", items: [["A", "Add a task"], [keys("Mod+K"), "Find a task or an action"], ["?", "Help and shortcuts"], ["Esc", "Close what’s open"]] },
];

const TOPICS: { title: string; items: { q: string; a: string; open?: [string, SectionId] }[] }[] = [
  { title: "Getting started", items: [
    { q: "How does it work?", a: "Focus for 25 minutes, then take a 5 minute break. After four focus sessions the break is longer. The dots under the timer show where you are." },
    { q: "Counting sessions on a task", a: "Select a task before you start. Each focus session you finish adds one to its count and to History." },
    { q: "Changing the lengths", a: "Choose your own lengths, and whether the next session starts by itself.", open: ["Open Timer", "timer"] },
  ] },
  { title: "The timer", items: [
    { q: "Can I close or reload the page?", a: "Yes. The timer goes by the clock. If a session ends while Tasks is closed, it’s counted when you come back, and you can choose not to count it." },
    { q: "Two tabs", a: "Every tab shows the same timer, so you can start it in one and pause it in another." },
    { q: "Skipping", a: "Skip moves to the next session. The time you did spend goes into History. A session you never started isn’t counted." },
    { q: "Being told when time is up", a: "Tasks plays a chime. It can also show a notification when it’s in the background.", open: ["Open Timer", "timer"] },
  ] },
  { title: "Your tasks and privacy", items: [
    { q: "Where are my tasks?", a: "In this browser, on this device. They aren’t uploaded, so they don’t appear in other browsers or on your phone by themselves.", open: ["Open Storage", "storage"] },
    { q: "Moving to another device", a: "Back up in Settings → Storage, send yourself the file, and choose Restore on the other device.", open: ["Open Storage", "storage"] },
    { q: "Can I lose my tasks?", a: "Clearing this site’s data in the browser removes them. Choose Keep my tasks in Settings, and keep a backup.", open: ["Open Storage", "storage"] },
    { q: "Undoing a delete", a: "Choose Undo in the message that appears at the bottom. It stays for eight seconds." },
    { q: "Working offline", a: "After the first visit Tasks opens without a connection. You can also install it.", open: ["Open App", "app"] },
  ] },
  { title: "Settings", items: [
    { q: "Dark theme and high contrast", a: "Use the buttons at the top, or Settings → Appearance. System follows your device.", open: ["Open Appearance", "appearance"] },
    { q: "What changed in the last version?", a: "Every version and its changes are listed in Settings.", open: ["Open Versions", "versions"] },
  ] },
];

export default function HelpDialog({ onOpen, onClose }: { onOpen: (section: SectionId) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const match = (text: string) => matches(text, query);
  const topics = TOPICS.map((t) => ({ ...t, items: t.items.filter((i) => match(`${t.title} ${i.q} ${i.a}`)) })).filter((t) => t.items.length);
  const groups = SHORTCUTS.map((g) => ({ ...g, items: g.items.filter(([k, what]) => match(`${k} ${what} shortcuts keyboard`)) })).filter((g) => g.items.length);
  return (
    <Dialog title="Help" className="help" onClose={onClose}>
      <div className="search" role="search">
        <Search size={14} />
        <input className="input" type="search" data-first-focus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search help" aria-label="Search help" />
      </div>
      <div className="help-body">
        <div>
          {topics.map((t) => (
            <section key={t.title}>
              <h3 className="eyebrow">{t.title}</h3>
              {t.items.map((i) => (
                <div key={i.q} className="topic">
                  <h4>{i.q}</h4>
                  <p>{i.a}</p>
                  {i.open && <button type="button" className="link" onClick={() => onOpen(i.open![1])}>{i.open[0]}</button>}
                </div>
              ))}
            </section>
          ))}
        </div>
        {groups.length > 0 && (
          <section className="keys">
            <h3 className="eyebrow">Shortcuts</h3>
            {groups.map((g) => (
              <dl key={g.title} aria-label={g.title}>
                {g.items.map(([k, what]) => <div key={k}><dt>{what}</dt><dd><kbd>{k}</kbd></dd></div>)}
              </dl>
            ))}
          </section>
        )}
      </div>
      <p role="status" className="muted">{!topics.length && !groups.length && `Nothing in Help matches “${query}”. Try one word.`}</p>
    </Dialog>
  );
}
