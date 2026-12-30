import type { Metadata } from "next";
import { Carnet } from "@/features/carnet/composants/Carnet";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { frCarnet as t } from "@/shared/i18n/fr-carnet";
import { pageMetadata } from "@/shared/seo/site";
import "@/features/carnet/carnet.css";

export const metadata: Metadata = {
  ...pageMetadata({ path: "/fr/sorties", title: t.title, description: t.description }),
  // Ce que la page montre est propre à cet appareil : jamais dans un moteur de recherche ni le plan du site.
  robots: { index: false, follow: false },
};

export default function SortiesPage() {
  return (
    <>
      <Carnet />
      {/* Sans préchargement : le pied de page ferait télécharger tout « Préparer » au carnet. */}
      <SiteFooter prefetch={false} />
    </>
  );
}
