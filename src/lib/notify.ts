"use client";
// A notification when a session ends. Asked for only when the switch in Settings is turned on.
export const canNotify = () => typeof Notification !== "undefined";
export const notifyAllowed = () => canNotify() && Notification.permission === "granted";
export const askToNotify = async () => canNotify() && (await Notification.requestPermission().catch(() => "denied")) === "granted";

export async function notify(title: string, body: string) {
  if (!notifyAllowed() || !document.hidden) return; // the page itself already shows it
  const options = { body, icon: "/icon-192.png", tag: "tasks-timer" };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, options);
    else new Notification(title, options);
  } catch { /* the chime and the tab title still say it */ }
}
