import type { Metadata, Viewport } from "next";
import "./globals.css";
import PwaInstallTrigger from "@/components/PwaInstallTrigger";

export const metadata: Metadata = {
  title: "Thuso — Tiffin Management & Customer Portal",
  description: "Complete digital platform for tiffin meal management, daily delivery register, billing, invoices and customer transparency.",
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
  themeColor: "#0D5C3A",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <body className="h-full bg-thuso-cream text-thuso-charcoal antialiased selection:bg-thuso-500 selection:text-white">
        <PwaInstallTrigger />
        {children}
      </body>
    </html>
  );
}
