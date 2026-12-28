import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/shared/seo/JsonLd";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { TextPage } from "@/ui/layout/TextPage";
import { frCompte } from "@/shared/i18n/fr-compte";
import { providers } from "@/shared/providers";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";
import { CompteClient } from "@/features/comptes/composants/CompteClient";

const t = frCompte.compte;

export const metadata: Metadata = {
  ...pageMetadata({ path: "/fr/compte", title: t.title, description: t.lede }),
  // Comptes de test seulement tant que les comptes restent éteints en ligne : jamais dans les moteurs de recherche.
  robots: { index: false, follow: false },
};

export default function ComptePage() {
  if (!providers.accounts.enabled) notFound();
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Compte", path: "/fr/compte" }])} />
      <TextPage title={t.title} lede={t.lede}>
        <CompteClient />
      </TextPage>
      <SiteFooter />
    </>
  );
}
