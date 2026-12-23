import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://tasks.promptuary.in"),
  title: "Tasks",
  applicationName: "Tasks",
  appleWebApp: { title: "Tasks" },
  description: "A focus timer with a task list. Work in short sessions with breaks between them. Free, private, no account.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.svg", apple: "/apple-touch-icon.png" },
  alternates: { canonical: "/" },
  openGraph: { siteName: "Promptuary Tasks", title: "Promptuary Tasks: a private focus timer with a task list", description: "Work in short sessions, with your tasks beside the timer. It all stays on your device.", url: "/", images: [{ url: "/share.png", width: 1200, height: 630, alt: "Promptuary Tasks: logo and address" }] },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#16142A" },
  ],
};

// Put the saved look on <html> before the first paint. Follows the system until something is chosen. Keep in step with lib/look.ts.
const LOOK = `try{var c=document.documentElement.classList,t=localStorage.getItem("pm-theme");if(t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches)c.add("dark");var h=localStorage.getItem("pm-contrast");if(h?h==="high":matchMedia("(prefers-contrast: more)").matches)c.add("high-contrast")}catch(e){if(matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.classList.add("dark")}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-facet="coral" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: LOOK }} /></head>
      <body>{children}</body>
    </html>
  );
}
