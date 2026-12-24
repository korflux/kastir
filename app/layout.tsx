import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";

import { ThemeProvider } from "@/components/ThemeProvider";

import "./globals.css";

export const metadata: Metadata = {
  title: "Kastir",
  description: "A lightweight, self-hosted micro-CMS.",
  icons: {
    // `/icon.webp` is served as immutable for a year: bump `v` whenever the artwork changes.
    icon: { url: "/icon.webp?v=2", type: "image/webp", sizes: "512x512" },
  },
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Only /admin sets x-nonce (see proxy.ts); other routes get undefined and
  // next-themes just skips the nonce attribute, which is fine since their
  // CSP (if any) doesn't restrict script-src.
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      lang="en"
      suppressHydrationWarning
    >
      <body>
        <ThemeProvider
          nonce={nonce}
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
