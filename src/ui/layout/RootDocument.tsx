/** Ce que partagent les mises en page racines : police, thème, styles et lien d'évitement. */
// Inter (licence OFL) : la seule police du site depuis la refonte « Glacier ».
import "@fontsource-variable/inter/wght.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { panelSizeScript } from "@/features/carte/logique/panel-size";
import { siteConfig } from "@/shared/seo/site";
import { BoutonsLiquides } from "@/ui/composants/BoutonsLiquides";
import { themeScript } from "@/ui/styles/theme-script";
import { getDirection, nightCss, themeCss } from "@/ui/styles/directions";
import { ACTIVE_DIRECTION } from "@/ui/styles/tokens";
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
        {/* Le filtre des boutons (`#as-goutte`) : flou puis seuil sur l'alpha, le bord d'une grande forme ne bouge pas. */}
        <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: "absolute" }}>
          <filter id="as-goutte" x="-20%" y="-50%" width="140%" height="200%" colorInterpolationFilters="sRGB">
            <feGaussianBlur stdDeviation="6" />
            <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -9" />
          </filter>
        </svg>
        <BoutonsLiquides />
      </body>
    </html>
  );
}
