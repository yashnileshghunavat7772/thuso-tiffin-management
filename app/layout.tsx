import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Thuso — Tiffin Management & Customer Portal",
  description: "Complete digital platform for tiffin meal management, daily delivery register, billing, invoices and customer transparency.",
  manifest: "/manifest.json",
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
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
        {children}
      </body>
    </html>
  );
}
