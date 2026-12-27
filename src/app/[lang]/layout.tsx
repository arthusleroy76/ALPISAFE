import { notFound } from "next/navigation";
import { FollowAlertsLoader } from "@/features/alertes/composants/FollowAlertsLoader";
import { ServiceWorkerRegistration } from "@/features/hors-ligne/composants/ServiceWorkerRegistration";
import { RootDocument, rootMetadata, rootViewport } from "@/ui/layout/RootDocument";
import { SiteHeader } from "@/ui/layout/SiteHeader";

export function generateStaticParams() {
  return [{ lang: "fr" }];
}

export const metadata = rootMetadata;
export const viewport = rootViewport;

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  // Français d'abord : seule la page des refuges existe dans d'autres langues (`app/en`, `app/it`, `app/es`, `app/de`).
  if ((await params).lang !== "fr") notFound();
  return (
    <RootDocument lang="fr" skip="Aller au contenu">
      <SiteHeader />
      <FollowAlertsLoader />
      <main id="contenu" tabIndex={-1}>{children}</main>
      <ServiceWorkerRegistration />
    </RootDocument>
  );
}
