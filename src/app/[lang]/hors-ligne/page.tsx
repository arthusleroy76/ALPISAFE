import type { Metadata } from "next";
import { OfflineOutings } from "@/features/hors-ligne/composants/OfflineOutings";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { fr } from "@/shared/i18n/fr";
import { pageMetadata } from "@/shared/seo/site";
// La feuille « Relire » est celle du parcours : ses styles doivent être préchargés avec la page de repli.
import "@/features/preparation-sorties/preparer.css";

const t = fr.offline;

export const metadata: Metadata = {
  ...pageMetadata({ path: "/fr/hors-ligne", title: t.title, description: t.lede }),
  // Page de repli du service worker, propre à cet appareil : jamais dans un moteur de recherche ni le plan du site.
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <>
      <OfflineOutings>
        <section aria-labelledby="hors-ligne-limites">
          <h2 id="hors-ligne-limites">{t.limitsTitle}</h2>
          <p>{t.notWorking}</p>
        </section>
        <section aria-labelledby="hors-ligne-urgence">
          <h2 id="hors-ligne-urgence">{t.emergencyTitle}</h2>
          <p className="notice">{fr.emergency112}</p>
        </section>
      </OfflineOutings>
      {/* Sans préchargement : page de terrain, et le pied passe à l’écran tant que les sorties ne sont pas lues. */}
      <SiteFooter prefetch={false} />
    </>
  );
}
