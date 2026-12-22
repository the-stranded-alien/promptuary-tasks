// Real-Chrome check of the production build: npm run build && npm run check
// Serves out/ itself. Covers behaviour, saved data, axe, icons and overflow.
import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { extname, join, resolve } from "node:path";

const OUT = resolve(process.argv[2] || "e2e/out");
mkdirSync(OUT, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const server = createServer((req, res) => {
  let p = join("out", decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (p.endsWith("/")) p += "index.html";
  if (!existsSync(p)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "text/plain" }); res.end(readFileSync(p));
}).listen(0);
await new Promise((r) => server.on("listening", r));
const BASE = `http://localhost:${server.address().port}/`;
const AXE = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const browser = await chromium.launch({ channel: "chrome" });
const problems = [];
const ok = (cond, name) => { console.log(`${cond ? "✔" : "✘"} ${name}`); if (!cond) problems.push(name); };

async function open({ width = 1280, height = 820, storage = {}, clock = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
  await ctx.addInitScript((s) => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const k in s) localStorage.setItem(k, s[k]); } }, storage);
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text()}`); });
  page.on("request", (r) => { if (!r.url().startsWith(BASE) && !/^(data|blob):/.test(r.url())) problems.push(`outside request: ${r.url()}`); });
  if (clock) await page.clock.install({ time: new Date("2026-12-22T10:00:00") });
  await page.goto(BASE);
  await page.getByRole("textbox", { name: "New task" }).waitFor();
  if (clock) await page.clock.pauseAt(new Date("2026-12-22T10:01:00")); // from here only the test moves time
  return page;
}

const now = Date.now();
// Exactly what version 0.1.0 saved
const OLD = {
  "pm-tasks": JSON.stringify([
    { id: "a", title: "Draft the proposal", estimatedPomodoros: 3, donePomodoros: 2, completed: false, createdAt: 1 },
    { id: "b", title: "Read the contract and note every date that matters to the team", estimatedPomodoros: 1, donePomodoros: 0, completed: false, createdAt: 2 },
    { id: "c", title: "Book the train", estimatedPomodoros: 1, donePomodoros: 1, completed: true, createdAt: 3 },
  ]),
  "pm-history": JSON.stringify([
    { id: "1", taskId: "a", taskTitle: "Draft the proposal", type: "work", duration: 1500, completedAt: now },
    { id: "2", taskId: "a", taskTitle: "Draft the proposal", type: "short-break", duration: 300, completedAt: now },
    { id: "3", taskId: "a", taskTitle: "Draft the proposal", type: "work", duration: 1500, completedAt: now - 864e5 },
  ]),
  "pm-settings": JSON.stringify({ workDuration: 30, shortBreak: 5, longBreak: 15, pomodorosUntilLong: 4, autoStartBreaks: false, autoStartPomodoros: false, sound: true, tick: false }),
};

async function looks(width, height, theme, contrast) {
  const tag = `${width}-${theme}${contrast ? "-hc" : ""}`;
  const page = await open({ width, height, storage: { ...OLD, "pm-theme": theme, ...(contrast && { "pm-contrast": "high" }) } });
  const audit = async (state) => {
    await page.waitForTimeout(80);
    await page.addScriptTag({ content: AXE });
    const found = await page.evaluate(async () => (await window.axe.run(document)).violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3)}`));
    for (const v of found) problems.push(`${tag} ${state}: axe ${v}`);
    const other = await page.evaluate(() => {
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth) out.push("horizontal scroll from " + [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className).slice(0, 4));
      for (const el of document.querySelectorAll(".ip svg *")) { const c = getComputedStyle(el); if (/rgb\(10, 11, [1-4]\)/.test(c.fill + c.stroke)) out.push(`unmapped icon ${el.closest(".ip").className}`); }
      return [...new Set(out)];
    });
    for (const v of other) problems.push(`${tag} ${state}: ${v}`);
    await page.screenshot({ path: `${OUT}/${tag}-${state}.png`, fullPage: true });
  };
  await page.getByRole("button", { name: /^Draft the proposal/ }).click();
  await page.getByRole("button", { name: /^Done 1/ }).click();
  await page.getByRole("button", { name: /^History/ }).click();
  await page.getByRole("button", { name: "Start focus" }).click();
  await audit("focus");
  await page.getByRole("button", { name: "Short break", exact: true }).click();
  await page.getByRole("button", { name: "Delete “Book the train”" }).click();
  await audit("break-toast");
  await page.getByRole("button", { name: "Settings" }).click();
  await audit("settings");
  await page.context().close();
}

async function data() {
  const page = await open({ storage: OLD });
  ok(await page.getByText("30:00").count() > 0, "old settings are used (30 minutes)");
  ok(await page.getByRole("button", { name: /^Draft the proposal\s*, 2 of 3 sessions/ }).count() === 1, "old tasks and their counts are there");
  ok(await page.getByText("Today: 1 session").count() === 1, "old history counts towards today");
  await page.getByRole("button", { name: "Delete “Draft the proposal”" }).click();
  ok(await page.getByRole("button", { name: /^Draft the proposal/ }).count() === 0, "delete removes the task");
  await page.getByRole("button", { name: "Undo" }).click();
  ok(/^Draft/.test(await page.locator(".task-title").first().textContent()), "Undo puts it back in the same place");
  await page.getByRole("textbox", { name: "New task" }).fill("Water the plants");
  await page.keyboard.press("Enter");
  await page.getByRole("checkbox", { name: "Done: Water the plants" }).click();
  await page.reload();
  await page.getByRole("button", { name: /^Done 2/ }).click();
  ok(await page.getByRole("checkbox", { name: "Done: Water the plants", checked: true }).count() === 1, "a new task and its state survive a reload");
  await page.getByRole("button", { name: "Settings" }).click();
  const focus = page.getByRole("spinbutton", { name: /^Focus/ });
  await focus.fill(""); await focus.fill("45");
  await page.getByRole("button", { name: "Save" }).click();
  ok(await page.getByText("45:00").count() > 0, "a new length can be typed and applies");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.keyboard.press("Escape");
  ok(await page.getByRole("dialog").count() === 0 && await page.evaluate(() => document.activeElement?.getAttribute("aria-label")) === "Settings", "Escape closes Settings and focus returns");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await page.getByRole("button", { name: "High contrast" }).click();
  await page.reload();
  ok(await page.evaluate(() => document.documentElement.className) === "dark high-contrast", "dark and high contrast survive a reload");
  await page.context().close();

  const bad = await open({ storage: { "pm-tasks": "{broken" } });
  ok(await bad.evaluate(() => localStorage.getItem("pm-tasks-unreadable")) === "{broken", "unreadable data is kept aside, not overwritten");
  await bad.context().close();
}

async function timer() {
  const page = await open({ clock: true, storage: { "pm-settings": JSON.stringify({ sound: false }) } });
  const clock = page.locator(".clock"), stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("pm-history")));
  await page.getByRole("textbox", { name: "New task" }).fill("Write");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab"); // leave the text box
  await page.getByRole("button", { name: /^Write/ }).click();
  await page.locator("body").evaluate(() => document.activeElement.blur());
  await page.keyboard.press("n");
  ok((await stored()).length === 0 && await clock.textContent() === "05:00", "skipping an unstarted session records nothing");
  await page.keyboard.press("n");
  await page.keyboard.press("Space");
  await page.clock.runFor(10_000);
  ok(await clock.textContent() === "24:50" && /^24:50 Focus/.test(await page.title()), "Space starts it; the tab title counts down");
  await page.keyboard.press("Space");
  await page.clock.runFor(60_000);
  ok(await clock.textContent() === "24:50", "Space pauses it");
  await page.keyboard.press("Space");
  await page.clock.fastForward(600_000); // timers held back, as in a sleeping tab
  await page.clock.runFor(1000);
  ok(await clock.textContent() === "14:49", "it catches up after the tab slept");
  await page.clock.runFor(890_000);
  const h = await stored();
  ok(h.length === 1 && h[0].type === "work" && h[0].duration === 1500 && h[0].taskTitle === "Write", "a finished session goes into history");
  ok(await page.getByRole("button", { name: /^Write\s*, 1 of 1 session/ }).count() === 1, "and counts on the task");
  ok(await page.getByRole("button", { name: "Start break" }).count() === 1 && await page.getByText("Focus session finished").count() === 1, "the break is ready and announced");
  await page.getByRole("button", { name: "Start break" }).focus();
  await page.keyboard.press("Space");
  await page.clock.runFor(5000);
  ok(await clock.textContent() === "04:55", "Space on the focused button presses it once");
  await page.keyboard.press("r");
  ok(await clock.textContent() === "05:00", "R resets");
  await page.context().close();
}

const jobs = [data(), timer()];
for (const [w, h] of [[1280, 820], [390, 844], [900, 700], [320, 640]])
  for (const theme of ["light", "dark"]) for (const hc of [false, true]) if (w === 1280 || w === 390 || !hc) jobs.push(looks(w, h, theme, hc));
for (const r of await Promise.allSettled(jobs)) if (r.status === "rejected") problems.push(String(r.reason).slice(0, 400));
await browser.close(); server.close();
console.log(problems.length ? `\n${[...new Set(problems)].join("\n")}\n\n${problems.length} problem(s)` : "\nALL CHECKS PASSED");
process.exitCode = problems.length ? 1 : 0;
