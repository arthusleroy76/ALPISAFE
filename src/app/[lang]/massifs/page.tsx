import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/shared/seo/JsonLd";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { TextPage } from "@/ui/layout/TextPage";
import { MASSIFS } from "@/features/massifs/massifs";
import { massifPagePath } from "@/features/massifs/page";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";

// Pages minces pour l'instant : jamais indexées, même quand le site le sera.
export const metadata: Metadata = {
  ...pageMetadata({
    path: "/fr/massifs",
    title: "Massifs des Alpes : carte et bulletins officiels",
    description: "Onze massifs des Alpes : ouvrir la carte sur l’un d’eux, voir ce qu’AlpiSafe y montre et où lire le bulletin d’avalanche officiel.",
  }),
  robots: { index: false, follow: false },
};

export default function MassifsPage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Massifs", path: "/fr/massifs" }])} />
      <TextPage
        title="Massifs des Alpes"
        lede="Pour chacun : ouvrir la carte dessus, ce qu’AlpiSafe y montre, et où lire le bulletin d’avalanche officiel."
      >
        <ul aria-label="Massifs" className="massif-list">
          {MASSIFS.map((massif) => (
            <li key={massif.slug}>
              <Link href={massifPagePath(massif)}><strong>{massif.name}</strong> <span>{massif.countries}</span></Link>
            </li>
          ))}
        </ul>
      </TextPage>
      <SiteFooter />
    </>
  );
}
