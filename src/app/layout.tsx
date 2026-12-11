import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { Suspense } from "react";
import { SiteChrome } from "@/components/layout/SiteChrome";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { SoundProvider } from "@/components/providers/SoundProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const grotesk = Space_Grotesk({ variable: "--font-grotesk", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "WHERE AM I? — The world is your game", template: "%s · WHERE AM I?" },
  description:
    "Explore incredible places, test your geography knowledge, and discover how close you can get. A geography guessing game with real photographs.",
  applicationName: "WHERE AM I?",
};

export const viewport: Viewport = {
  themeColor: "#04060c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${grotesk.variable} h-full`}>
      {/* Browser extensions (e.g. ColorZilla) inject attributes into <body>; ignore those mismatches. */}
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        <AuthProvider>
          <ToastProvider>
            <SoundProvider>
              <Suspense>
                <SiteChrome footer={<SiteFooter />}>{children}</SiteChrome>
              </Suspense>
            </SoundProvider>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
