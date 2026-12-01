import type { Metadata, Viewport } from "next";
import { Geist, Cinzel } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const cinzel = Cinzel({ variable: "--font-cinzel", subsets: ["latin"], weight: ["600", "700"] });

export const metadata: Metadata = {
  title: { default: "VALVIYAZH", template: "%s · VALVIYAZH" },
  description: "Your Life. Your Family. Your Future.",
  robots: { index: false, follow: false },
  applicationName: "VALVIYAZH",
  appleWebApp: { capable: true, title: "VALVIYAZH", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#24104f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${cinzel.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
