import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/shared/seo/JsonLd";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { TextPage } from "@/ui/layout/TextPage";
import { toolPages } from "@/ui/layout/outils";
import { providers, waterAvailable } from "@/shared/providers";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";

const TITLE = "Outils pour préparer une sortie en montagne";

export const metadata: Metadata = pageMetadata({
  path: "/fr/outils",
  title: TITLE,
  description: "Les outils d’AlpiSafe pour préparer une sortie en montagne : ce que chacun lit, ce qu’il calcule, et ce qu’il ne dit pas.",
});

export default function OutilsPage() {
  const outils = toolPages({ weather: providers.weather.enabled, refuges: providers.refuges.enabled, catalogue: providers.catalogue.enabled, conditions: waterAvailable || providers.weather.enabled });
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Outils", path: "/fr/outils" }])} />
      <TextPage
        title={TITLE}
        lede="Ces outils t’aident à préparer une sortie : ils ne décident jamais à ta place sur le terrain."
      >
        <ul className="page-titles">
          {outils.map((outil) => (
            <li key={outil.path}>
              <h2><Link href={outil.path}>{outil.title}</Link></h2>
              <p>{outil.lede}</p>
            </li>
          ))}
        </ul>
        <p className="liens">
          <Link className="button button-quiet button-petit" href="/fr/sources">Sources et données</Link>
          <Link className="button button-quiet button-petit" href="/fr/securite">Sécurité et limites</Link>
        </p>
      </TextPage>
      <SiteFooter />
    </>
  );
}
