import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://tasks.promptuary.in"),
  title: "Promptuary Tasks",
  description: "A focus timer with a task list. Work in short sessions with breaks between them. Free, private, no account.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.svg", apple: "/icons/apple-touch-icon.png" },
  openGraph: { title: "Promptuary Tasks", description: "A focus timer with a task list, private to your device.", url: "/", images: ["/icons/icon-512.png"] },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F3FA" },
    { media: "(prefers-color-scheme: dark)", color: "#0E0C1A" },
  ],
};

// Put the saved look on <html> before the first paint. Light until dark is chosen.
const LOOK = `try{var c=document.documentElement.classList;if(localStorage.getItem("pm-theme")==="dark")c.add("dark");if(localStorage.getItem("pm-contrast")==="high")c.add("high-contrast")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-facet="coral" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: LOOK }} /></head>
      <body>{children}</body>
    </html>
  );
}
