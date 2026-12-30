import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Montserrat } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { DownloadDialog } from "@/components/DownloadDialog";
import { EnquiryDialog } from "@/components/EnquiryDialog";
import { site } from "@/lib/config";

const display = Bodoni_Moda({ subsets: ["latin"], variable: "--font-bodoni", display: "swap" });
const sans = Montserrat({ subsets: ["latin"], variable: "--font-montserrat", display: "swap" });
const description = "2, 3 and 4 BHK homes in a G+25 tower in Sector 19, Kharghar, Navi Mumbai, beside Central Park. Explore every floor and home in an interactive 3D model.";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: "Laxmi Central, Kharghar | 2, 3 and 4 BHK homes by Laxmi Group", template: "%s | Laxmi Central, Kharghar" },
  description,
  openGraph: { type: "website", siteName: site.name, locale: "en_IN", title: "Laxmi Central, Kharghar", description },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#06382b" };

export default function Layout({ children }: { children: React.ReactNode }) {
  const ga = process.env.NEXT_PUBLIC_GA_ID;
  return (
    <html lang="en-IN" className={`${display.variable} ${sans.variable}`}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:bg-gold focus:px-4 focus:py-2">Skip to content</a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <EnquiryDialog />
        <DownloadDialog />
        {ga && <><Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" /><Script id="ga" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${ga}');`}</Script></>}
      </body>
    </html>
  );
}
