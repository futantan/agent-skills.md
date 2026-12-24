import { NuqsAdapter } from "nuqs/adapters/next/app";

import { NavigationProgress } from "@/components/navigation-progress";
import { Providers } from "@/components/providers";
import { env } from "@/env";
import "@/lib/api/orpc.server";
import { pageMetadata } from "@/lib/page-metadata";
import { siteConfig } from "@/lib/site-config";
import type { Metadata } from "next";
import { Figtree, Funnel_Display, Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import { Suspense } from "react";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-sans" });

const funnelDisplay = Funnel_Display({
  subsets: ["latin"],
  variable: "--font-funnel-display",
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  // No text uses it yet, so it must not compete with the fonts that do.
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  ...pageMetadata({
    title: siteConfig.site.title,
    description: siteConfig.site.description,
    path: "/",
  }),
  metadataBase: new URL(siteConfig.site.url),
  title: {
    default: siteConfig.site.title,
    template: `%s | ${siteConfig.site.name}`,
  },
  applicationName: siteConfig.site.name,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${figtree.variable} ${funnelDisplay.variable}`}>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Script
          defer
          data-domain={env.NEXT_PUBLIC_PLAUSIBLE_DATA_DOMAIN}
          src={env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN}
        />
        {/* It reads the query string, which a prerendered page does not have. */}
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        <NuqsAdapter>
          <Providers>{children}</Providers>
        </NuqsAdapter>
      </body>
    </html>
  );
}
