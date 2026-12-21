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
          <h2 id="hors-ligne-limites">Ce qui ne marche pas ici</h2>
          <p>{t.notWorking}</p>
          <p className="notice notice-warn">{t.dataAge}</p>
        </section>
        <section aria-labelledby="hors-ligne-urgence">
          <h2 id="hors-ligne-urgence">En cas d’urgence</h2>
          <p className="notice">AlpiSafe n’est ni un SOS, ni un système de localisation, ni un détecteur de victimes. En cas d’urgence en Europe, appelle le 112.</p>
        </section>
      </TextPage>
      <SiteFooter />
    </>
  );
}
