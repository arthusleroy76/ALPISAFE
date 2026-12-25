import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TextPage } from "@/ui/layout/TextPage";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { fr } from "@/shared/i18n/fr";
import { providers } from "@/shared/providers";
import { pageMetadata } from "@/shared/seo/site";
import { NouveauMotDePasseClient } from "@/features/comptes/composants/NouveauMotDePasseClient";

const t = fr.compte;

export const metadata: Metadata = {
  ...pageMetadata({ path: "/fr/compte/nouveau-mot-de-passe", title: t.newPasswordTitle, description: t.newPasswordTitle }),
  robots: { index: false, follow: false },
};

export default function NouveauMotDePassePage() {
  if (!providers.accounts.enabled) notFound();
  return (
    <>
      <TextPage title={t.newPasswordTitle}>
        <NouveauMotDePasseClient />
      </TextPage>
      <SiteFooter />
    </>
  );
}
