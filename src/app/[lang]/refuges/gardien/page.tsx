import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuardianSpace } from "@/features/refuges/composants/gardiens/GuardianSpace";
import "@/features/refuges/gardiens.css";
import { gardien as t } from "@/shared/i18n/fr-refuges-gardien";
import { providers } from "@/shared/providers";
import { pageMetadata } from "@/shared/seo/site";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { TextPage } from "@/ui/layout/TextPage";

export const metadata: Metadata = {
  ...pageMetadata({ path: "/fr/refuges/gardien", title: t.title, description: t.lede }),
  // Page de travail d'un compte habilité : jamais dans les moteurs de recherche.
  robots: { index: false, follow: false },
};

export default function GardienPage() {
  if (!providers.guardians.enabled) notFound();
  return (
    <>
      <TextPage title={t.title} lede={t.lede}>
        <GuardianSpace />
      </TextPage>
      <SiteFooter />
    </>
  );
}
