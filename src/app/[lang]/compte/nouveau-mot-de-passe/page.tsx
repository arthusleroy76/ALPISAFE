import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TextPage } from "@/components/TextPage";
import { SiteFooter } from "@/components/SiteFooter";
import { fr } from "@/i18n/fr";
import { providers } from "@/providers";
import { pageMetadata } from "@/seo/site";
import { NouveauMotDePasseClient } from "./NouveauMotDePasseClient";

const t = fr.compte;

export const metadata: Metadata = {
  ...pageMetadata({ path: "/fr/compte/nouveau-mot-de-passe", title: t.newPasswordTitle, description: t.newPasswordTitle }),
  robots: { index: false, follow: false },
};

export default function NouveauMotDePassePage() {
  if (!providers.accounts.enabled) notFound();
  return (
    <>
      <TextPage eyebrow={t.eyebrow} title={t.newPasswordTitle}>
        <NouveauMotDePasseClient />
      </TextPage>
      <SiteFooter />
    </>
  );
}
