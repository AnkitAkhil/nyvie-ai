import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NYVIE AI — Your AI workspace",
  description: "A personal AI agent workspace for research, planning, and getting work done.",
  applicationName: "NYVIE AI",
  manifest: "/manifest.webmanifest"
};

export const viewport: Viewport = {
  themeColor: "#090b13",
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
