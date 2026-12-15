import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";

import { THEME_INIT_SCRIPT } from "@/lib/theme/theme-script";

import { Providers } from "./providers";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "GiveBlood — Blood donors for The Gambia",
  description:
    "Register as a blood donor and receive alerts when someone nearby needs your blood type.",
  applicationName: "GiveBlood",
  appleWebApp: {
    capable: true,
    title: "GiveBlood",
    statusBarStyle: "default",
  },
  icons: {
    icon: [{ url: "/pwa/icon-192", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/pwa/icon-192", sizes: "192x192", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f5f9" },
    { media: "(prefers-color-scheme: dark)", color: "#070b14" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
