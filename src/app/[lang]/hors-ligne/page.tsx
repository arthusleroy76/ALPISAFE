import type { Metadata } from "next";
import { OfflineOutings } from "@/components/offline/OfflineOutings";
import { SiteFooter } from "@/components/SiteFooter";
import { TextPage } from "@/components/TextPage";
import { fr } from "@/i18n/fr";
import { pageMetadata } from "@/seo/site";

const t = fr.offline;

export const metadata: Metadata = {
  ...pageMetadata({ path: "/fr/hors-ligne", title: t.title, description: t.lede }),
  // Page de repli du service worker, propre à cet appareil : jamais dans un moteur de recherche ni le plan du site.
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <>
      <TextPage eyebrow={t.eyebrow} title={t.title} lede={t.lede}>
        <OfflineOutings />
        <section aria-labelledby="hors-ligne-limites">
          <h2 id="hors-ligne-limites">{t.limitsTitle}</h2>
          <p>{t.notWorking}</p>
          <p className="notice notice-warn">{t.dataAge}</p>
        </section>
        <section aria-labelledby="hors-ligne-urgence">
          <h2 id="hors-ligne-urgence">{t.emergencyTitle}</h2>
          <p className="notice">{fr.emergency112}</p>
        </section>
      </TextPage>
      <SiteFooter />
    </>
  );
}
