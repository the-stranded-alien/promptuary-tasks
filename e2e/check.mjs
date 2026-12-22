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

// Already seen this version, so the What’s new card stays out of the way
const SEEN = { "pm-last-version": JSON.parse(readFileSync("package.json", "utf8")).version };
async function open({ width = 1280, height = 820, storage = {}, clock = false, worker = false, ...more } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce", serviceWorkers: worker ? "allow" : "block", ...more });
  await ctx.addInitScript((s) => { if (location.protocol === "http:" && !localStorage.seeded) { localStorage.seeded = 1; for (const k in s) localStorage.setItem(k, s[k]); } }, storage);
  if (clock) await ctx.clock.install({ time: new Date("2026-12-22T10:00:00") });
  const page = await tab(ctx);
  if (clock) await ctx.clock.pauseAt(new Date("2026-12-22T10:01:00")); // from here only the test moves time
  return page;
}
async function tab(ctx, path = "") {
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/ERR_INTERNET_DISCONNECTED/.test(m.text())) problems.push(`console: ${m.text()}`); });
  page.on("request", (r) => { if (!r.url().startsWith(BASE) && !/^(data|blob|about):/.test(r.url())) problems.push(`outside request: ${r.url()}`); });
  await page.goto(BASE + path);
  await page.getByRole("button", { name: "Settings", exact: true }).waitFor();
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

const section = (page, name) => page.getByRole("navigation", { name: "Settings sections" }).getByRole("button", { name, exact: true }).click();
const settings = async (page, name) => { await page.getByRole("button", { name: "Settings", exact: true }).click(); await section(page, name); };
const saved = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const file = (data) => ({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(typeof data === "string" ? data : JSON.stringify(data)) });

async function looks(width, height, theme, contrast) {
  const tag = `${width}-${theme}${contrast ? "-hc" : ""}`;
  const page = await open({ width, height, storage: { ...OLD, ...(width === 900 ? {} : SEEN), "pm-theme": theme, ...(contrast && { "pm-contrast": "high" }) } });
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
  if (width === 900) { await audit("whats-new"); await page.getByRole("complementary", { name: "What’s new" }).getByRole("button", { name: "Close" }).click(); }
  await page.getByRole("button", { name: /^Draft the proposal/ }).click();
  await page.getByRole("button", { name: /^Done 1/ }).click();
  await page.getByRole("button", { name: /^History/ }).click();
  await page.getByRole("button", { name: "Start focus" }).click();
  await audit("focus");
  await page.getByRole("button", { name: "Short break", exact: true }).click();
  await page.getByRole("button", { name: "Delete “Book the train”" }).click();
  await audit("break-toast");
  await page.keyboard.press("ControlOrMeta+k"); await page.keyboard.type("dra"); await audit("palette"); await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /^Help/ }).click(); await audit("help"); await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  for (const name of ["Appearance", "Timer", "App", "Versions", "About", "Storage"]) { await section(page, name); await audit(`settings-${name}`); }
  await page.locator("input[type=file]").setInputFiles(file({ app: "Promptuary Tasks", version: 1, exportedAt: "2026-12-22T10:00:00Z", tasks: [{ id: "z", title: "Z" }], history: [] }));
  await page.getByRole("button", { name: "Add to my tasks" }).waitFor();
  await audit("found");
  await page.getByRole("button", { name: "Delete everything…" }).click();
  await audit("confirm");
  await page.getByRole("button", { name: /^Delete 2 tasks and 3 sessions/ }).click();
  await audit("empty");
  await page.context().close();
}

async function data() {
  const page = await open({ storage: { ...OLD, ...SEEN } });
  ok(await page.title() === "Tasks", "the tab shows the app's name");
  ok(await page.evaluate((k) => k.every(([key, v]) => localStorage.getItem(key) === v), Object.entries(OLD)), "opening doesn't rewrite saved data");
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
  await settings(page, "Timer");
  const focus = page.getByRole("spinbutton", { name: /^Focus/ });
  await focus.fill(""); await focus.fill("45");
  await focus.fill(""); await focus.blur();
  ok(await focus.inputValue() === "45", "an emptied length goes back to the last one");
  await page.keyboard.press("Escape");
  ok(await page.getByText("45:00").count() > 0, "a new length can be typed and applies");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.keyboard.press("Escape");
  ok(await page.getByRole("dialog").count() === 0 && await page.evaluate(() => document.activeElement?.getAttribute("aria-label")) === "Settings", "Escape closes Settings and focus returns");
  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await page.getByRole("button", { name: "High contrast" }).click();
  ok((await page.evaluate(() => document.querySelector('meta[name="theme-color"]').content)).toUpperCase() !== "#FFFFFF", "the browser's own bar follows the theme");
  await page.reload();
  ok(await page.evaluate(() => document.documentElement.className) === "dark high-contrast", "dark and high contrast survive a reload");
  await page.context().close();

  const bad = await open({ storage: { "pm-tasks": "{broken" } });
  ok(await bad.evaluate(() => localStorage.getItem("pm-tasks-unreadable")) === "{broken", "unreadable data is kept aside, not overwritten");
  await bad.context().close();
}

async function timer() {
  const page = await open({ clock: true, storage: { ...SEEN, "pm-settings": JSON.stringify({ sound: false }) } });
  const clock = page.locator(".clock"), stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("pm-history") ?? "[]"));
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
  ok(await clock.textContent() === "24:50" && await page.title() === "24:50 · Tasks", "Space starts it; the tab title counts down");
  await page.keyboard.press("Space");
  await page.clock.runFor(60_000);
  ok(await clock.textContent() === "24:50" && await page.title() === "24:50 paused · Tasks", "Space pauses it");
  await page.keyboard.press("Space");
  await page.clock.fastForward(600_000); // timers held back, as in a sleeping tab
  await page.clock.runFor(1000);
  ok(await clock.textContent() === "14:49", "it catches up after the tab slept");
  await page.clock.runFor(890_000);
  await page.waitForTimeout(150);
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

async function backup() {
  const page = await open({ storage: { ...OLD, ...SEEN } });
  await settings(page, "Storage");
  const [got] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Back up", exact: true }).click()]);
  ok(/^promptuary-tasks-backup-\d{4}-\d\d-\d\d\.json$/.test(got.suggestedFilename()) && await page.getByText(/^Last backup: /).count() === 1, "the backup has a clear name, and its date is remembered");
  const path = file(readFileSync(await got.path(), "utf8"));
  await page.context().close();

  const fresh = await open({ storage: SEEN });
  const pick = async (f) => { await settings(fresh, "Storage"); await fresh.locator("input[type=file]").setInputFiles(f); };
  await pick(path);
  await fresh.getByRole("button", { name: "Add to my tasks" }).waitFor();
  ok((await fresh.locator(".found").innerText()).includes("3 tasks and 3 sessions") && await saved(fresh, "pm-tasks") === null, "a backup says what is in it before anything changes");
  await fresh.getByRole("button", { name: "Add to my tasks" }).click();
  await fresh.getByText("Restored 3 tasks and 3 sessions.").waitFor();
  ok(await fresh.locator(".clock").textContent() === "30:00" && await fresh.getByText("Today: 1 session").count() === 1, "it restores tasks, history and lengths in another browser");
  await fresh.getByRole("button", { name: "Undo" }).click();
  ok(await fresh.locator(".task").count() === 0 && (await saved(fresh, "pm-history")).length === 0, "a restore can be undone");
  await pick(path); await fresh.getByRole("button", { name: "Add to my tasks" }).click(); await fresh.getByText(/^Restored/).waitFor();
  await pick(path); await fresh.getByRole("button", { name: "Add to my tasks" }).click();
  await fresh.getByText("You already have everything in this backup.").waitFor();
  ok((await saved(fresh, "pm-tasks")).length === 3, "restoring twice adds nothing twice");
  await pick(file({ app: "Promptuary Notes", notes: [] }));
  await fresh.getByText(/is a backup from Notes/).waitFor();
  ok((await saved(fresh, "pm-tasks")).length === 3, "another app's backup is refused, and named");
  const before = await fresh.evaluate(() => localStorage.getItem("pm-tasks") + localStorage.getItem("pm-history"));
  await fresh.getByRole("button", { name: "Delete everything…" }).click();
  ok(await fresh.evaluate(() => document.activeElement.textContent) === "Cancel", "deleting everything asks first, with Cancel ready");
  await fresh.getByRole("button", { name: "Delete 3 tasks and 3 sessions" }).click();
  ok(await fresh.locator(".task").count() === 0 && (await saved(fresh, "pm-history")).length === 0, "then deletes it");
  await fresh.getByRole("button", { name: "Undo" }).click();
  ok(await fresh.evaluate(() => localStorage.getItem("pm-tasks") + localStorage.getItem("pm-history")) === before, "and Undo brings it all back whole");
  await fresh.context().close();
}

async function shared() {
  const one = await open({ clock: true, storage: { ...SEEN, "pm-settings": JSON.stringify({ sound: false }) } }), ctx = one.context();
  const run = async (ms) => { await ctx.clock.runFor(ms); await one.waitForTimeout(150); };
  await one.getByRole("textbox", { name: "New task" }).fill("Write"); await one.keyboard.press("Enter");
  await one.getByRole("button", { name: /^Write/ }).click();
  const two = await tab(ctx), time = (p) => p.locator(".clock").textContent();
  await one.getByRole("button", { name: "Start focus" }).click();
  await run(10_000);
  ok(await time(one) === "24:50" && await time(two) === "24:50" && await two.getByText("Write", { exact: true }).count() >= 1, "two tabs show one timer");
  await two.getByRole("button", { name: "Pause" }).click(); await run(5000);
  ok(await time(one) === "24:50" && await one.getByRole("button", { name: "Resume" }).count() === 1, "pausing in one pauses the other");
  await one.getByRole("button", { name: "Resume" }).click(); await run(20_000);
  await one.reload(); await one.locator(".clock").waitFor(); await run(1000);
  ok(/^24:(29|28)$/.test(await time(one)) && await one.getByRole("button", { name: "Pause" }).count() === 1, `the timer keeps going through a reload (${await time(one)})`);
  await run(1_480_000);
  ok((await saved(one, "pm-history")).length === 1 && (await saved(one, "pm-tasks"))[0].donePomodoros === 1, "with two tabs open a session is counted once");
  ok(await time(one) === "05:00" && await time(two) === "05:00", "and both move to the break");
  await one.getByRole("button", { name: "Focus", exact: true }).click(); await one.getByRole("button", { name: "Start focus" }).click();
  await two.close(); await run(1000);
  await one.goto("about:blank");
  await ctx.clock.fastForward(3_600_000);
  await one.goto(BASE);
  await one.getByText(/^Your focus session ended at/).waitFor();
  const h = await saved(one, "pm-history");
  ok(h.length === 2 && await one.evaluate((t) => Date.now() - t, h[0].completedAt) > 1_800_000, "a session that ended while Tasks was closed is counted, at the time it ended");
  await one.getByRole("button", { name: "Don’t count it" }).click();
  ok((await saved(one, "pm-history")).length === 1 && (await saved(one, "pm-tasks"))[0].donePomodoros === 1, "unless you say not to");
  await ctx.close();
}

async function finding() {
  const page = await open({ storage: { ...OLD, ...SEEN } });
  await page.keyboard.press("ControlOrMeta+k"); await page.keyboard.type("contract"); await page.keyboard.press("Enter");
  ok(await page.getByRole("button", { name: /^Read the contract/, pressed: true }).count() === 1, "⌘K finds a task and selects it");
  await page.reload(); await page.locator(".clock").waitFor();
  ok(await page.getByRole("button", { name: /^Read the contract/, pressed: true }).count() === 1, "it's still selected after a reload");
  await page.keyboard.press("ControlOrMeta+k"); await page.keyboard.type("Buy string"); await page.keyboard.press("Enter");
  ok((await saved(page, "pm-tasks")).at(-1).title === "Buy string", "⌘K can add what you typed as a task");
  await page.locator("body").evaluate(() => document.activeElement.blur());
  await page.keyboard.press("a"); await page.keyboard.type("Ask? now"); await page.keyboard.press("Enter");
  ok((await saved(page, "pm-tasks")).at(-1).title === "Ask? now" && await page.getByRole("dialog").count() === 0 && await page.locator(".clock").textContent() === "30:00", "A goes to the task box, where shortcuts are just letters");
  await page.getByRole("button", { name: "Settings", exact: true }).focus(); await page.keyboard.press("?");
  await page.getByRole("dialog", { name: "Help" }).waitFor();
  await page.keyboard.type("two tabs");
  ok(await page.locator(".topic").count() === 1, "? opens Help, which can be searched");
  await page.getByRole("searchbox").fill("lengths"); await page.getByRole("button", { name: "Open Timer" }).first().click();
  ok(await page.getByRole("dialog").getByRole("region", { name: "Timer" }).count() === 1, "and opens what it describes");
  await section(page, "Appearance");
  await page.emulateMedia({ colorScheme: "dark" }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.classList.contains("dark")), "System follows the device while the app is open");
  await page.getByRole("radio", { name: "Light" }).check();
  ok(await page.evaluate(() => [localStorage.getItem("pm-theme"), document.documentElement.className].join()) === "light,", "choosing Light wins over the device");
  await page.context().close();

  const told = await open({ storage: SEEN, permissions: ["notifications"] });
  await settings(told, "Timer");
  await told.getByRole("switch", { name: /^Notification/ }).click();
  await told.waitForFunction(() => JSON.parse(localStorage.getItem("pm-settings") ?? "{}").notify === true);
  ok(true, "notifications can be turned on");
  await told.context().close();
}

async function updating() {
  const page = await open({ storage: OLD, worker: true });
  const card = page.getByRole("complementary", { name: "What’s new" });
  ok(await card.count() === 1, "someone coming from 0.2.0 sees what's new");
  await card.getByRole("button", { name: "See all versions" }).click();
  ok(await page.getByRole("region", { name: "Versions" }).count() === 1, "and can open every version");
  await page.evaluate(() => navigator.serviceWorker.ready); await page.reload(); await page.locator(".clock").waitFor();
  ok(await card.count() === 0, "only once");
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.context().setOffline(true);
  await page.reload(); await page.locator(".clock").waitFor();
  await page.getByRole("textbox", { name: "New task" }).fill("No signal"); await page.keyboard.press("Enter");
  ok((await saved(page, "pm-tasks")).at(-1).title === "No signal", "it opens and saves without a connection");
  ok(await page.evaluate(() => document.fonts.check('16px "Inter Variable"') && [...document.images].every((i) => i.naturalWidth)), "and looks right");
  await page.context().close();

  const first = await open();
  ok(await first.getByRole("complementary", { name: "What’s new" }).count() === 0, "a first visit doesn't see it");
  await first.goto(`${BASE}?start=1`);
  await first.getByRole("button", { name: "Pause" }).waitFor();
  ok(first.url() === BASE, "the installed app's Start focus shortcut works");
  await first.context().close();
}

const jobs = [data, timer, backup, shared, finding, updating];
for (const [w, h] of [[1280, 820], [390, 844], [900, 700], [320, 640]])
  for (const theme of ["light", "dark"]) for (const hc of [false, true]) if (w === 1280 || w === 390 || !hc) jobs.push(() => looks(w, h, theme, hc));
await Promise.all(Array.from({ length: 5 }, async () => { for (let job; (job = jobs.shift());) await job().catch((e) => problems.push(`${job.name || "looks"}: ${String(e.stack).slice(0, 500)}`)); }));
await browser.close(); server.close();
console.log(problems.length ? `\n${[...new Set(problems)].join("\n")}\n\n${problems.length} problem(s)` : "\nALL CHECKS PASSED");
process.exitCode = problems.length ? 1 : 0;
