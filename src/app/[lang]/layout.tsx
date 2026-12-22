// Inter (licence OFL) : la seule police du site depuis la refonte « Glacier ».
import "@fontsource-variable/inter/wght.css";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { FollowAlertsLoader } from "@/components/alerts/FollowAlertsLoader";
import { ServiceWorkerRegistration } from "@/components/offline/ServiceWorkerRegistration";
import { SiteHeader } from "@/components/SiteHeader";
import { ACTIVE_DIRECTION, getDirection, nightCss, themeCss } from "@/design/tokens";
import { themeScript } from "@/lib/theme-script";
import { panelSizeScript } from "@/domain/map/panel-size";
import { siteConfig } from "@/seo/site";
import "../globals.css";

export function generateStaticParams() {
  return [{ lang: "fr" }];
}

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: "AlpiSafe", template: "%s · AlpiSafe" },
  applicationName: "AlpiSafe",
};

const direction = getDirection(ACTIVE_DIRECTION);

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: direction.light.surface },
    { media: "(prefers-color-scheme: dark)", color: direction.dark.surface },
  ],
};

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  // Français d'abord : les autres langues ne seront ouvertes qu'avec de vraies traductions.
  if ((await params).lang !== "fr") notFound();
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: `${themeCss(ACTIVE_DIRECTION)}\n${nightCss(ACTIVE_DIRECTION)}` }} />
        <script dangerouslySetInnerHTML={{ __html: `${themeScript};${panelSizeScript}` }} />
      </head>
      <body>
        <a href="#contenu" className="skip-link">Aller au contenu</a>
        <SiteHeader />
        <FollowAlertsLoader />
        <main id="contenu" tabIndex={-1}>{children}</main>
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
