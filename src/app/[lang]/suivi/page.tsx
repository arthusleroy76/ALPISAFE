import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { TextPage } from "@/components/TextPage";
import { fr } from "@/i18n/fr";
import { providers } from "@/providers";
import { pageMetadata } from "@/seo/site";
import { SuiviClient } from "./SuiviClient";

const t = fr.suivi;

export const metadata: Metadata = {
  ...pageMetadata({ path: "/fr/suivi", title: t.title, description: t.lede }),
  // Une page privée, jamais dans un moteur de recherche ni dans le plan du site.
  robots: { index: false, follow: false },
};

export default function SuiviPage() {
  return (
    <>
      <TextPage eyebrow={t.eyebrow} title={t.title} lede={t.lede}>
        {providers.accounts.enabled ? <SuiviClient /> : <p className="notice notice-warn">{t.disabled}</p>}
        <p className="notice">{t.reminder}</p>
      </TextPage>
      <SiteFooter />
    </>
  );
}
