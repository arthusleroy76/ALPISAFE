import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/shared/seo/JsonLd";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { TextPage } from "@/ui/layout/TextPage";
import { COUNTRIES, siteCatalog } from "@/features/preparation-sorties/logique/sortie/elsewhere";
import { fr } from "@/shared/i18n/fr";
import { elsewhereTexts } from "@/shared/i18n/fr-elsewhere";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";

const t = elsewhereTexts.page;
const PATH = "/fr/outils/sites-de-montagne";

export const metadata: Metadata = pageMetadata({ path: PATH, title: t.metaTitle, description: t.description });

/** Rendue côté serveur ; le filtre par zone est un `<select>` natif lu par la feuille de style, sans JavaScript. */
export default function SitesDeMontagnePage() {
  const groups = siteCatalog();
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Outils", path: "/fr/outils" }, { name: t.crumb, path: PATH }])} />
      <TextPage title={t.title} lede={t.lede} summary={groups.map(({ need }) => ({ id: t.anchors[need], label: elsewhereTexts.needs[need] }))}>
        <div className="sites">
          <p>{t.modesTitle} :</p>
          <ul>
            {Object.values(t.modes).map((mode) => (
              <li key={mode.name}><strong>{mode.name}</strong> : {mode.what}</li>
            ))}
          </ul>
          <p>{fr.emergency112}</p>
          <p className="hint">{t.checked}</p>
          <div className="field sites-filter">
            <label>
              {t.filter}
              <select defaultValue="tous">
                {(["tous", ...COUNTRIES] as const).map((country) => (
                  <option key={country} value={country}>{t.countries[country]}</option>
                ))}
              </select>
            </label>
          </div>
          {groups.map(({ need, sites }) => (
            <section key={need} aria-labelledby={t.anchors[need]}>
              <h2 id={t.anchors[need]}>{elsewhereTexts.needs[need]}</h2>
              {need === "past" && <p className="hint">{elsewhereTexts.pastLimit}</p>}
              <ul>
                {sites.map((site) => (
                  <li key={site.id} data-countries={site.countries.join(" ")}>
                    <a href={site.url} target="_blank" rel="noopener noreferrer">{elsewhereTexts.sites[site.id].name}</a> : {elsewhereTexts.sites[site.id].what}
                    <span className="sites-facts">
                      {t.zone} : {site.zones.join(", ") || t.anywhere}. {t.mode} : {t.modes[site.mode].name.toLowerCase()}.
                      {site.sendsPoint && ` ${t.sendsPoint}`}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="sites-empty" data-empty={COUNTRIES.filter((country) => !sites.some((site) => site.countries.includes(country))).join(" ")}>{t.empty}</p>
            </section>
          ))}
          <p className="liens">
            <Link className="button button-quiet button-petit" href="/fr/outils">{t.links.outils}</Link>
            <Link className="button button-quiet button-petit" href="/fr/sources">{t.links.sources}</Link>
            <Link className="button button-quiet button-petit" href="/fr/securite">{t.links.securite}</Link>
          </p>
        </div>
      </TextPage>
      <SiteFooter />
    </>
  );
}
