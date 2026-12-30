import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConditionsTool } from "@/features/debits-et-glace/composants/ConditionsTool";
import { JsonLd } from "@/shared/seo/JsonLd";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { TextPage } from "@/ui/layout/TextPage";
import { frConditions } from "@/shared/i18n/fr-conditions";
import { providers, waterAvailable } from "@/shared/providers";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";

const t = frConditions.tool;

export const metadata: Metadata = pageMetadata({
  path: "/fr/outils/debits-et-glace",
  title: frConditions.page.title,
  description: frConditions.page.description,
});

export default function OutilConditionsPage() {
  if (!waterAvailable && !providers.weather.enabled) notFound();
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Outils", path: "/fr/outils" }, { name: frConditions.page.label, path: "/fr/outils/debits-et-glace" }])} />
      <TextPage title={t.title} lede={t.lede} summary={[...t.summary]}>
        <ConditionsTool />
        <section aria-labelledby="limites">
          <h2 id="limites">{t.limitsTitle}</h2>
          <ul>
            {t.limits.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </section>
        <section aria-labelledby="sources">
          <h2 id="sources">{t.sourcesTitle}</h2>
          <ul>
            {t.sources.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <p className="liens">
            <Link className="button button-quiet button-petit" href="/fr/sources">{t.sourcesLink}</Link>
            <Link className="button button-quiet button-petit" href="/fr/securite">{t.securiteLink}</Link>
            {providers.weather.enabled && (
              <Link className="button button-quiet button-petit" href="/fr/outils/meteo-montagne">{t.meteoLink}</Link>
            )}
          </p>
        </section>
      </TextPage>
      <SiteFooter />
    </>
  );
}
