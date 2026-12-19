import type { Metadata, Viewport } from "next";
import { Geist_Mono, Manrope } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { RegisterServiceWorker } from "@/components/shared/RegisterServiceWorker";
import { APP_NAME } from "@/lib/app-info";
import { THEME_INIT_SCRIPT } from "@/lib/theme/theme";
import { TEXT_SIZE_INIT_SCRIPT } from "@/lib/theme/text-size";
import "./globals.css";
import { Providers } from "./providers";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Gestion de boutique : ventes, stock, clients.",
};

export const viewport: Viewport = {
  themeColor: "#262a4f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // `suppressHydrationWarning` : le script ci-dessous pose la classe `dark`
    // sur <html> avant que React ne démarre.
    <html
      lang="fr"
      className={`${manrope.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: TEXT_SIZE_INIT_SCRIPT }} />
      </head>
      <body>
        <NextIntlClientProvider>
          <Providers>
            {children}
            <RegisterServiceWorker />
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
