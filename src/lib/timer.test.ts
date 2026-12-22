import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS as S, type Session } from "@/components/types";
import { focusToday, formatDuration, formatTime, FRESH_TIMER, groupByDate, isTimer, modeDuration, nextPhase, pause, play, secondsLeft, view } from "./timer";
import { APP_VERSION, RELEASES } from "./releases";

const at = (iso: string, over: Partial<Session> = {}): Session => ({ id: iso, taskId: null, taskTitle: "x", type: "work", duration: 1500, completedAt: new Date(iso).getTime(), ...over });

describe("timer rules", () => {
  it("counts from the wall clock, so a sleeping tab catches up", () => {
    expect(secondsLeft(10_000, 0)).toBe(10);
    expect(secondsLeft(10_000, 9_001)).toBe(1);
    expect(secondsLeft(10_000, 999_999)).toBe(0);
  });
  it("uses the length from settings for each phase", () => {
    expect([modeDuration("work", S), modeDuration("short-break", S), modeDuration("long-break", S)]).toEqual([1500, 300, 900]);
  });
  it("gives a long break after every fourth session", () => {
    expect(nextPhase("work", 2, true, S)).toEqual({ mode: "short-break", completed: 3 });
    expect(nextPhase("work", 3, true, S)).toEqual({ mode: "long-break", completed: 4 });
    expect(nextPhase("long-break", 4, true, S)).toEqual({ mode: "work", completed: 4 });
  });
  it("doesn't count a session skipped before it started", () => {
    expect(nextPhase("work", 3, false, S)).toEqual({ mode: "short-break", completed: 3 });
    expect(nextPhase("work", 4, false, S)).toEqual({ mode: "short-break", completed: 4 });
  });
  it("starts, pauses and carries on from the saved state", () => {
    const run = play(FRESH_TIMER, S, 1000);
    expect(run).toMatchObject({ status: "running", total: 1500, endAt: 1_501_000 });
    expect(view(run, S, 61_000).left).toBe(1440);
    const held = pause(run, 61_000);
    expect(view(held, S, 9_999_999).left).toBe(1440);
    expect(play(held, S, 100_000).endAt).toBe(1_540_000);
    expect(play(run, S, 5_000)).toBe(run);
  });
  it("uses new lengths only for a session that hasn't started", () => {
    const longer = { ...S, workDuration: 50 };
    expect(view(FRESH_TIMER, longer, 0).total).toBe(3000);
    expect(view(play(FRESH_TIMER, S, 0), longer, 0).total).toBe(1500);
  });
  it("doesn't trust a damaged timer", () => {
    expect(isTimer(FRESH_TIMER)).toBe(true);
    for (const bad of [null, [], {}, { ...FRESH_TIMER, mode: "nap" }, { ...FRESH_TIMER, endAt: null }]) expect(isTimer(bad)).toBe(false);
  });
  it("formats time", () => {
    expect(formatTime(1500)).toBe("25:00");
    expect(formatTime(3600)).toBe("60:00");
    expect([5, 60, 65, 3600, 5400].map(formatDuration)).toEqual(["5s", "1m", "1m 5s", "1h", "1h 30m"]);
  });
  it("groups history by day and adds up today's focus", () => {
    const now = new Date("2026-12-22T15:00").getTime();
    const list = [at("2026-12-22T14:00"), at("2026-12-22T13:00", { type: "short-break", duration: 300 }), at("2026-12-21T23:59"), at("2026-12-01T10:00")];
    expect(groupByDate(list, now).map((g) => g.items.length)).toEqual([2, 1, 1]);
    expect(groupByDate(list, now).slice(0, 2).map((g) => g.label)).toEqual(["Today", "Yesterday"]);
    expect(focusToday(list, now)).toEqual({ count: 1, seconds: 1500 });
  });
  it("has release notes for this version", () => {
    expect(APP_VERSION).toBe(RELEASES[0].version);
    for (const r of RELEASES) expect(r.notes.length).toBeLessThanOrEqual(4);
    expect(RELEASES[0].version).toBe(JSON.parse(readFileSync("package.json", "utf8")).version);
  });
});
