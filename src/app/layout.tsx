import type { Metadata, Viewport } from "next";
import { Figtree, JetBrains_Mono, Poppins } from "next/font/google";

import { THEME_INIT_SCRIPT } from "@/lib/theme/theme-script";

import { Providers } from "./providers";
import "./globals.css";

// Type system: Poppins for display, Figtree for body, JetBrains Mono for labels.
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-poppins",
  display: "swap",
});
const figtree = Figtree({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-figtree",
  display: "swap",
});
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-jetbrains-mono",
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
    { media: "(prefers-color-scheme: light)", color: "#faf7f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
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
      className={`${poppins.variable} ${figtree.variable} ${jetbrainsMono.variable} h-full antialiased`}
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
