import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import "@/styles/globals.css";
import { tokensCss } from "@/design/tokens";
import { bootScript } from "@/accessibility/preferences";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { PreferencesProvider } from "@/components/PreferencesProvider";
import { AppRuntime } from "@/components/AppRuntime";
import { LaunchBanner } from "@/components/LaunchBanner";
import { CREATOR_NAME } from "@/domain/siteIdentity";

export const metadata: Metadata = {
  creator: CREATOR_NAME,
  icons: { icon: "/icons/icon.svg" },
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
  title: { default: "Acoustic Healing: rain, nature, calm music & tones for sleep and relaxation", template: "%s · Acoustic Healing" },
  description: "Real nature recordings, slow classical playlists, binaural beats and soft drones, all loudness-matched for all-night listening. No ads, no sign-up, free during launch.",
  keywords: ["rain sounds", "sleep sounds", "relaxing music", "binaural beats", "nature sounds", "white noise", "brown noise", "calm piano", "meditation sounds"],
  openGraph: { type: "website", siteName: "Acoustic Healing", title: "Acoustic Healing: find your quiet", description: "Real nature recordings, calm classical and soft tones for sleep and relaxation. Free during launch.", images: ["/visuals/forest-rain.jpg"] },
  twitter: { card: "summary_large_image", title: "Acoustic Healing: find your quiet", images: ["/visuals/forest-rain.jpg"] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f7f6" },
    { media: "(prefers-color-scheme: dark)", color: "#101618" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <style nonce={nonce} dangerouslySetInnerHTML={{ __html: tokensCss() }} />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body>
        <a className="skip-link" href="#main">Skip to main content</a>
        <PreferencesProvider>
          <AppRuntime />
          <LaunchBanner />
          <SiteHeader />
          <main id="main" tabIndex={-1}>
            <div className="container">{children}</div>
          </main>
          <SiteFooter />
        </PreferencesProvider>
      </body>
    </html>
  );
}
