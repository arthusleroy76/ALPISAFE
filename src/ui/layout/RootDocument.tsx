/** Ce que partagent les mises en page racines : police, thème, styles et lien d'évitement. */
// Inter (licence OFL) : la seule police du site depuis la refonte « Glacier ».
import "@fontsource-variable/inter/wght.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { panelSizeScript } from "@/features/carte/logique/panel-size";
import { siteConfig } from "@/shared/seo/site";
import { themeScript } from "@/ui/styles/theme-script";
import { ACTIVE_DIRECTION, getDirection, nightCss, themeCss } from "@/ui/styles/tokens";
import "@/ui/styles/globals.css";

export const rootMetadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: "AlpiSafe", template: "%s · AlpiSafe" },
  applicationName: "AlpiSafe",
};

const direction = getDirection(ACTIVE_DIRECTION);

export const rootViewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: direction.light.bg },
    { media: "(prefers-color-scheme: dark)", color: direction.dark.bg },
  ],
};

export function RootDocument({ lang, skip, children }: { lang: string; skip: string; children: ReactNode }) {
  return (
    <html lang={lang} suppressHydrationWarning>
      {/* eslint-disable-next-line @next/next/no-head-element -- mise en page racine de l'App Router : `next/head` n'y sert pas. */}
      <head>
        <style dangerouslySetInnerHTML={{ __html: `${themeCss(ACTIVE_DIRECTION)}\n${nightCss(ACTIVE_DIRECTION)}` }} />
        <script dangerouslySetInnerHTML={{ __html: `${themeScript};${panelSizeScript}` }} />
      </head>
      <body>
        <a href="#contenu" className="skip-link">{skip}</a>
        {children}
      </body>
    </html>
  );
}
