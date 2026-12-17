import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { TextPage } from "@/components/TextPage";
import { fr } from "@/i18n/fr";
import { providers } from "@/providers";
import { breadcrumbJsonLd, pageMetadata } from "@/seo/site";
import { CompteClient } from "./CompteClient";

const t = fr.compte;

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
      <TextPage eyebrow={t.eyebrow} title={t.title} lede={t.lede}>
        <CompteClient />
      </TextPage>
      <SiteFooter />
    </>
  );
}
