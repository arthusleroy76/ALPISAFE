import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { breadcrumbJsonLd, pageMetadata } from "@/seo/site";

export const metadata: Metadata = pageMetadata({
  path: "/fr/sources",
  title: "Sources et données de la carte",
  description: "D’où viennent le fond IGN, la carte Topo Alpes et le relief 3D d’AlpiSafe, sous quelles licences, et ce qui n’est pas encore branché.",
});

const SOURCES = [
  { name: "Plan IGN", use: "Fond « IGN topo », France", provider: "IGN, Géoplateforme (WMTS public)", licence: "Données ouvertes, conditions de la Géoplateforme", href: "https://cartes.gouv.fr/cgu" },
  { name: "OpenStreetMap via OpenFreeMap", use: "Fond « Topo Alpes » : chemins, sommets, glaciers, refuges", provider: "Contributeurs OpenStreetMap, schéma OpenMapTiles", licence: "ODbL pour les données OpenStreetMap", href: "https://www.openstreetmap.org/copyright" },
  { name: "Mapterhorn", use: "Relief 3D, ombrage, courbes de niveau, relief illustré de l’accueil", provider: "Modèles de terrain publics (Copernicus et services nationaux)", licence: "Licences des sources d’origine", href: "https://mapterhorn.com/attribution" },
];

export default function SourcesPage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Sources", path: "/fr/sources" }])} />
      <article className="prose">
        <h1>Sources et données</h1>
        <p>Chaque information affichée doit avoir une origine. Voici celles qui alimentent la carte, vérifiées le 29 novembre 2026.</p>
        <div className="table-scroll">
          <table>
            <thead><tr><th scope="col">Source</th><th scope="col">Ce qu’elle affiche</th><th scope="col">Producteur</th><th scope="col">Licence</th></tr></thead>
            <tbody>
              {SOURCES.map((source) => (
                <tr key={source.name}>
                  <th scope="row"><a href={source.href} rel="noopener">{source.name}</a></th>
                  <td>{source.use}</td><td>{source.provider}</td><td>{source.licence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h2>Ce que ces données ne garantissent pas</h2>
        <ul>
          <li>Un sentier dessiné n’est pas forcément praticable, ouvert ou entretenu.</li>
          <li>La finesse du relief change d’un pays à l’autre. Il ne dit rien de l’état de la neige ou d’un passage.</li>
          <li>Les glaciers affichés peuvent dater de plusieurs années et surestimer ou sous-estimer leur étendue actuelle.</li>
        </ul>
        <h2>Pas encore branché</h2>
        <p>Météo, bulletins d’avalanche, neige, webcams, refuges détaillés, fermetures et fond SCAN 25 ne sont pas disponibles. Aucune de ces informations n’est simulée.</p>
      </article>
      <SiteFooter />
    </>
  );
}
