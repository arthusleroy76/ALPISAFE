import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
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

/** Gabarit propre à la page : un proche inquiet lit l'état et l'âge de la dernière position avant tout décor. */
export default function SuiviPage() {
  return (
    <>
      <article className="suivi-page">
        <header className="suivi-head">
          <p className="eyebrow">{t.eyebrow}</p>
          <h1>{t.title}</h1>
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
