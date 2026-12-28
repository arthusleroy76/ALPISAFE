import type { Metadata } from "next";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { frSuivi } from "@/shared/i18n/fr-suivi";
import { providers } from "@/shared/providers";
import { pageMetadata } from "@/shared/seo/site";
import { SuiviClient } from "@/features/partage-gps/composants/SuiviClient";

const t = frSuivi.suivi;

export const metadata: Metadata = {
  ...pageMetadata({ path: "/fr/suivi", title: t.title, description: t.lede }),
  // Une page privée, jamais dans un moteur de recherche ni dans le plan du site.
  robots: { index: false, follow: false },
};

/** Gabarit propre à la page : un proche inquiet lit l'état et l'âge de la dernière position avant tout décor. */
export default function SuiviPage() {
  return (
    <>
      <article className="suivi-page">
        <header className="suivi-head">
          <h1>{t.title}</h1>
          <p>{t.lede}</p>
        </header>
        {providers.accounts.enabled ? (
          <SuiviClient />
        ) : (
          <>
            <p className="notice notice-warn">{t.disabled}</p>
            <p className="notice">{t.reminder}</p>
          </>
        )}
      </article>
      <SiteFooter />
    </>
  );
}
