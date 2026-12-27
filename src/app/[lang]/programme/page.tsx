import type { Metadata } from "next";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { frProgramme as t } from "@/shared/i18n/fr-programme";
import { providers } from "@/shared/providers";
import { pageMetadata } from "@/shared/seo/site";
import { ProgrammePage } from "@/features/programme/composants/ProgrammePage";
import "@/features/programme/programme.css";

export const metadata: Metadata = {
  ...pageMetadata({ path: "/fr/programme", title: t.meta.title, description: t.meta.description }),
  // Le programme d'une personne, jamais dans un moteur de recherche ni dans le plan du site.
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <>
      <ProgrammePage weather={providers.weather.enabled} />
      <SiteFooter />
    </>
  );
}
