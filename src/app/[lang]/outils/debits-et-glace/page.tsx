import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConditionsTool } from "@/components/conditions/ConditionsTool";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { TextPage } from "@/components/TextPage";
import { frConditions } from "@/i18n/fr-conditions";
import { providers } from "@/providers";
import { breadcrumbJsonLd, pageMetadata } from "@/seo/site";

const t = frConditions.tool;

export const metadata: Metadata = pageMetadata({
  path: "/fr/outils/debits-et-glace",
  title: frConditions.page.title,
  description: frConditions.page.description,
});

export default function OutilConditionsPage() {
  if (!providers.hubeau.enabled && !providers.weather.enabled) notFound();
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Outils", path: "/fr/outils" }, { name: frConditions.page.label, path: "/fr/outils/debits-et-glace" }])} />
      <TextPage eyebrow={t.eyebrow} title={t.title} lede={t.lede} summary={[...t.summary]}>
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
          <p>
            <Link href="/fr/sources">{t.sourcesLink}</Link>
            {" · "}
            <Link href="/fr/securite">{t.securiteLink}</Link>
            {providers.weather.enabled && (
              <>
                {" · "}
                <Link href="/fr/outils/meteo-montagne">{t.meteoLink}</Link>
              </>
            )}
          </p>
        </section>
      </TextPage>
      <SiteFooter />
    </>
  );
}
