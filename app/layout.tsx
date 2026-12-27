import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import PwaInstallTrigger from "@/components/PwaInstallTrigger";
import { FeedbackProvider } from "@/components/ui/FeedbackProvider";

const fontSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const fontMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Thuso — Tiffin Management & Customer Portal",
  description:
    "Complete digital platform for tiffin meal management, daily delivery register, catering, billing, and customer transparency.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Thuso",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/logo.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/icon-192.png",
    apple: "/logo.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#181C24",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`h-full ${fontSans.variable} ${fontMono.variable}`}>
      <body className="h-full bg-thuso-cream text-thuso-charcoal font-sans antialiased selection:bg-thuso-500 selection:text-white">
        <FeedbackProvider>
          <PwaInstallTrigger />
          {children}
        </FeedbackProvider>
      </body>
    </html>
  );
}
