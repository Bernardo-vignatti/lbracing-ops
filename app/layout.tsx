import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { ServiceWorker } from "@/components/ServiceWorker";
import "./globals.css";

// Self-hosted by next/font at build time — no CDN request at runtime, and no
// flash of a fallback face on a board people stare at for six hours.
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

// Reserved for values rather than words: call numbers, elapsed time, pin
// coordinates. Digits that hold their column matter when "#41" and "#14" send
// different people to different corners.
const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mono-jb",
});

export const metadata: Metadata = {
  title: "LBracing Ops Deploy",
  description: "Live race dispatch and coordination for the LBracing staff team.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "LBracing Ops",
  },
  icons: {
    icon: "/icons/icon.svg",
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  // Mirrors --color-ops-bg. Has to be a literal: the browser reads it before
  // any stylesheet exists, to paint the address bar and the PWA splash.
  themeColor: "#07080b",
  width: "device-width",
  initialScale: 1,
  // No maximum-scale. Locking zoom kept iOS from jumping the viewport when a
  // field took focus, but it also took away magnification from anyone who needs
  // it (WCAG 1.4.4). The fields are 16px on phones now, which fixes the jump
  // without taking the gesture away.
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${jetBrainsMono.variable}`}>
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
