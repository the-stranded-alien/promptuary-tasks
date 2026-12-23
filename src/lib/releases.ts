// Release notes, newest first (Settings → Versions). The first entry is the shipped version.
export const APP_VERSION = "0.3.1";
export const RELEASES = [
  {
    version: "0.3.1",
    date: "2026-12-23",
    title: "A picture for shared links",
    notes: ["A link to Tasks now shows a picture when you share it."],
  },
  {
    version: "0.3.0",
    date: "2026-12-23",
    title: "Backups, offline, and one timer",
    notes: [
      "Back up your tasks and history to a file, and restore them in any browser.",
      "The timer keeps going when you reload, and shows the same time in every tab.",
      "Tasks opens without a connection, and you can install it as an app.",
      "Press ⌘K or Ctrl+K to find a task or an action, and ? for help. Settings has a new look, a theme that follows your device, and an optional notification.",
    ],
  },
  {
    version: "0.2.0",
    date: "2026-12-22",
    title: "The Promptuary look",
    notes: [
      "Tasks now shares its logo, colours and type with the other Promptuary apps. Its colour is coral, and breaks are teal.",
      "The timer stays accurate when the tab is in the background, and shows the time left in the tab's title.",
      "Deleting a task can be undone. Skipping a session you never started no longer adds it to your history.",
      "High contrast, a layout made for phones, and full keyboard and screen reader support.",
    ],
  },
  { version: "0.1.0", title: "First release", notes: ["Tasks is live at tasks.promptuary.in."] },
];
