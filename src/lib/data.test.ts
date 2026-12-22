import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Task } from "@/components/types";

const store = new Map<string, string>();
let full = false;
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => { if (full) throw new Error("full"); store.set(k, v); },
  removeItem: (k: string) => { store.delete(k); },
  key: (i: number) => [...store.keys()][i] ?? null,
  get length() { return store.size; },
});
const task = (id: string, over: Partial<Task> = {}): Task => ({ id, title: id.toUpperCase(), estimatedPomodoros: 1, donePomodoros: 0, completed: false, createdAt: 1, ...over });
const session = (id: string, completedAt: number) => ({ id, taskId: "a", taskTitle: "A", type: "work" as const, duration: 1500, completedAt });
let d: typeof import("./data");
beforeEach(async () => { store.clear(); full = false; vi.resetModules(); d = await import("./data"); });
const put = (tasks: Task[], sessions = [session("1", 100)]) => { store.set("pm-tasks", JSON.stringify(tasks)); store.set("pm-history", JSON.stringify(sessions)); };

describe("saved data", () => {
  it("reads what 0.1.0 saved, and doesn't rewrite it", () => {
    put([task("a"), task("b")]);
    const raw = store.get("pm-tasks");
    expect(d.tasks.get().map((t) => t.title)).toEqual(["A", "B"]);
    expect(store.get("pm-tasks")).toBe(raw);
  });
  it("keeps aside what it can't read, whole or in part", () => {
    store.set("pm-tasks", "{broken"); store.set("pm-history", JSON.stringify([session("1", 1), { id: 5 }]));
    expect(d.tasks.get()).toEqual([]);
    expect(d.history.get().length).toBe(1);
    d.addTask("New");
    expect(store.get("pm-tasks-unreadable")).toBe("{broken");
    expect(store.get("pm-history-unreadable")).toContain('"id":5');
  });
  it("fills in and limits settings", () => {
    store.set("pm-settings", '{"workDuration":900,"sound":false}');
    expect(d.settings.get()).toMatchObject({ workDuration: 60, shortBreak: 5, sound: false, notify: false });
  });
  it("sees what another tab saved before changing it", () => {
    put([task("a")]); d.tasks.get();
    put([task("a"), task("b")]);
    d.addTask("C");
    expect(d.tasks.get().map((t) => t.title)).toEqual(["A", "B", "C"]);
  });
  it("carries on in memory when the browser refuses to save", () => {
    put([task("a")]); full = true;
    d.addTask("B");
    expect(d.tasks.get().length).toBe(2);
    full = false; d.addTask("C");
    expect(JSON.parse(store.get("pm-tasks")!).length).toBe(3);
  });
});

describe("undo", () => {
  it("puts a task back in its place, and keeps what came after", () => {
    put([task("a"), task("b"), task("c")]);
    const removed = d.deleteTask("b")!;
    d.addTask("Later"); d.putBack(removed);
    expect(d.tasks.get().map((t) => t.title)).toEqual(["A", "B", "C", "Later"]);
  });
  it("brings everything back", () => {
    put([task("a"), task("b")], [session("2", 200), session("1", 100)]);
    const before = [d.tasks.get(), d.history.get()], removed = d.deleteEverything();
    expect([d.tasks.get(), d.history.get()]).toEqual([[], []]);
    d.putBack(removed);
    expect([d.tasks.get(), d.history.get()]).toEqual(before);
  });
});

describe("backup", () => {
  it("restores everything in an empty browser, and undoes it", () => {
    put([task("a"), task("b", { completed: true })]); d.settings.set({ ...d.settings.get(), workDuration: 40 });
    const file = d.readBackup(d.makeBackup())!, before = [d.tasks.get(), d.history.get()];
    store.clear();
    const done = d.restore(file);
    expect(done).toMatchObject({ tasks: 2, sessions: 1, saved: true });
    expect([d.tasks.get(), d.history.get()]).toEqual(before);
    expect(d.settings.get().workDuration).toBe(40);
    done.undo();
    expect([d.tasks.get(), d.history.get(), d.settings.get().workDuration]).toEqual([[], [], 25]);
  });
  it("leaves what is here alone", () => {
    put([task("a")]); d.settings.set(d.settings.get());
    const file = d.readBackup(d.makeBackup())!;
    d.toggleDone("a"); d.settings.set({ ...d.settings.get(), workDuration: 10 });
    expect(d.restore(file)).toMatchObject({ tasks: 0, sessions: 0 });
    expect([d.tasks.get()[0].completed, d.settings.get().workDuration]).toEqual([true, 10]);
  });
  it("refuses other files and says why", () => {
    expect(d.readBackup("nope")).toBeNull();
    expect(d.readBackup('{"app":"Promptuary Notes","notes":[]}')).toBeNull();
    expect(d.whyNotABackup('{"app":"Promptuary Notes"}', "x.json")).toContain("a backup from Notes");
    expect(d.whyNotABackup("nope", "x.json")).toContain("isn’t a Tasks backup");
  });
});

describe("ending a session", () => {
  it("counts it on the task and in history, at the time it ended", () => {
    put([task("a")], []); d.selectTask("a");
    d.settings.set({ ...d.settings.get(), autoStartBreaks: true });
    const { session: s } = d.advance(1500, 5000, true);
    expect(s).toMatchObject({ taskTitle: "A", completedAt: 5000, duration: 1500 });
    expect(d.tasks.get()[0].donePomodoros).toBe(1);
    expect(d.timer.get()).toMatchObject({ mode: "short-break", status: "idle", completed: 1 }); // late: doesn't start by itself
    d.discount(s!);
    expect([d.tasks.get()[0].donePomodoros, d.history.get()]).toEqual([0, []]);
  });
  it("starts a new round on a new day", () => {
    d.advance(1500);
    d.startDay(); expect(d.timer.get().completed).toBe(1);
    d.startDay(Date.now() + 864e5); expect(d.timer.get()).toMatchObject({ mode: "work", completed: 0 });
  });
});
