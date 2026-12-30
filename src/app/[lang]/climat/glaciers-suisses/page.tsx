import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/shared/seo/JsonLd";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { TextPage } from "@/ui/layout/TextPage";
import { formatArea, formatAreaChangePercent, formatSignedMeters, glacierBounds, glacierTable, parseGlacierData, yearOf, type GlacierRow } from "@/features/climat-glaciers/glacier-changes";
import { GlacierMap } from "@/features/climat-glaciers/composants/GlacierMap";
import { GlacierName } from "@/features/climat-glaciers/composants/GlacierName";
import { frPages } from "@/shared/i18n/fr-pages-outils";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";
import "@/features/climat-glaciers/glaciers-suisses.css";

const t = frPages.glaciersSuissesPage;

export const metadata: Metadata = pageMetadata({
  path: "/fr/climat/glaciers-suisses",
  title: "Recul des glaciers suisses, mesuré par GLAMOS",
  description: "156 glaciers suisses, le recul mesuré de leur front par GLAMOS, avec la période mesurée et la surface de 1973 à 2023 quand elle reste comparable.",
});

async function readJson(relativePath: string): Promise<unknown> {
  return JSON.parse(await readFile(path.join(process.cwd(), "public", relativePath), "utf8"));
}

/** Lus une seule fois à la construction : mêmes fichiers et mêmes calculs que la fiche de sortie (`glacier-changes.ts`). */
async function readGlaciers(): Promise<{ rows: GlacierRow[]; bounds: ReturnType<typeof glacierBounds> }> {
  "use cache";
  const [oldGeojson, newGeojson, fronts] = await Promise.all([
    readJson("data/climat/suisse-1973.geojson"),
    readJson("data/climat/suisse-2023.geojson"),
    readJson("data/climat/suisse-fronts.json"),
  ]);
  const data = parseGlacierData(oldGeojson, newGeojson, fronts);
  return { rows: glacierTable(data), bounds: glacierBounds(data) };
}

/** Seul un appariement non redécoupé donne un écart de surface chiffré. */
function surfaceText(surface: GlacierRow["surface"]): string {
  if (surface.kind === "reshuffled") return t.surfaceReshuffled;
  if (surface.kind === "missing") return t.surfaceMissing;
  return `de ${formatArea(surface.oldKm2)} à ${formatArea(surface.newKm2)} km² (${formatAreaChangePercent(surface.oldKm2, surface.newKm2)})`;
}

/** « 2023 » ou « 2023-2024 » : même ternaire que `describeFrontSentence` pour l'intervalle de la dernière mesure. */
function interval(start: string, end: string): string {
  const startYear = yearOf(start);
  const endYear = yearOf(end);
  return startYear === endYear ? startYear : `${startYear}-${endYear}`;
}

export default async function GlaciersSuissesPage() {
  const { rows, bounds } = await readGlaciers();
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Glaciers suisses", path: "/fr/climat/glaciers-suisses" }])} />
      <TextPage
        title={t.title}
        lede={t.lede}
        summary={[{ id: "carte", label: t.map.summary }, { id: "tableau", label: "Le tableau" }, { id: "methode", label: "Méthode et limites" }, { id: "sources", label: "Sources et licences" }]}
      >
        <section id="carte" aria-labelledby="carte-titre">
          <h2 id="carte-titre">{t.map.title}</h2>
          <GlacierMap texts={t.map} />
        </section>
        <section id="tableau" aria-label="Tableau des glaciers suisses">
          <p>{t.dataDate}</p>
          {/* Légende visible hors du conteneur qui défile : dans le tableau, elle prendrait sa largeur et serait coupée sur téléphone. */}
          <p aria-hidden="true">{t.tableCaption}</p>
          <div className="table-scroll" tabIndex={0} aria-label={t.tableScrollLabel}>
            <table>
              <caption className="sr-only">{t.tableCaption}</caption>
              <thead>
                <tr>
                  <th scope="col">{t.columnGlacier}</th>
                  <th scope="col">{t.columnTotal}</th>
                  <th scope="col">{t.columnLast}</th>
                  <th scope="col">{t.columnSurface}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{bounds[row.id] ? <GlacierName id={row.id} name={row.name} bounds={bounds[row.id]} /> : row.name}</th>
                    <td className="num">
                      {formatSignedMeters(row.totalM)}, {row.firstYear}-{row.lastYear}
                    </td>
                    <td className="num">
                      {formatSignedMeters(row.lastM)} ({interval(row.lastStart, row.lastEnd)}){row.gaps ? ` · ${t.gapsNote}` : ""}
                    </td>
                    <td className="num">{surfaceText(row.surface)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section aria-labelledby="methode">
          <h2 id="methode">{t.methodTitle}</h2>
          {t.method.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </section>
        <section aria-labelledby="sources">
          <h2 id="sources">{t.sourcesTitle}</h2>
          <ul className="citations">
            <li>{t.sourcesInventory}</li>
            <li>{t.sourcesFronts}</li>
          </ul>
          <p>
            <Link className="button button-quiet button-petit" href="/fr/sources">{t.sourcesLink}</Link>
          </p>
        </section>
      </TextPage>
      <SiteFooter />
    </>
  );
}
