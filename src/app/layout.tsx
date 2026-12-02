import type { Metadata } from "next";
import { Geist, Geist_Mono, Noto_Sans_SC } from "next/font/google";
import { Suspense } from "react";

import { Providers } from "@/components/providers";
import { SampleBanner, SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Toaster } from "@/components/ui/sonner";
import { brand } from "@/lib/brand";
import { getPriceDataSource } from "@/lib/mock-source";
import { getSiteUrl } from "@/lib/seo";

import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const noto = Noto_Sans_SC({
  variable: "--font-noto",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  display: "swap",
});

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  ...(siteUrl ? { metadataBase: siteUrl } : {}),
  title: { default: `${brand.name} · ${brand.nameEn}`, template: `%s · ${brand.name}` },
  description: "比价雷达对照卡网库存、公开 API 现金价和中转额度。不卖货、不收款。官方地区月费没有合格来源时保持空白。示例数据会标 SAMPLE。",
  applicationName: brand.name,
  openGraph: {
    type: "website",
    locale: "zh_CN",
    siteName: brand.name,
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [banner, fx] = await Promise.all([SampleBanner(), getPriceDataSource().getFx()]);
  return (
    <html lang="zh-CN" className={`${noto.variable} ${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        <Providers initialFx={fx}>
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2">
            跳到内容
          </a>
          <div className="sticky top-0 z-40">
            {banner}
            <Suspense fallback={<div className="h-14 border-b bg-background" />}>
              <SiteHeader />
            </Suspense>
          </div>
          <main id="main" className="flex-1">{children}</main>
          <SiteFooter />
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
