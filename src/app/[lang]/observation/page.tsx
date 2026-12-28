import type { Metadata } from "next";
import { ObservationPage } from "@/features/communaute/composants/ObservationPage";
import { observationTexts } from "@/shared/i18n/fr-observations";
import { pageMetadata } from "@/shared/seo/site";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import "@/features/communaute/communaute.css";

export const metadata: Metadata = {
  ...pageMetadata({ path: "/fr/observation", ...observationTexts.meta }),
  // Carnet propre à cet appareil : jamais dans un moteur de recherche ni le plan du site.
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <>
      <ObservationPage />
      <SiteFooter prefetch={false} />
    </>
  );
}
