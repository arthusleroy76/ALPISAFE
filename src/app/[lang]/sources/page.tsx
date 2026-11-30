import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { SCALES } from "@/domain/outing/scales";
import { breadcrumbJsonLd, pageMetadata } from "@/seo/site";

export const metadata: Metadata = pageMetadata({
  path: "/fr/sources",
  title: "Sources et données de la carte",
  description: "D’où viennent le fond IGN, la carte des pentes, Topo Alpes et le relief 3D d’AlpiSafe, sous quelles licences, et ce qui n’est pas encore branché.",
});

const SOURCES = [
  { name: "Plan IGN", use: "Fond « IGN topo », France", provider: "IGN, Géoplateforme (WMTS public)", licence: "Données ouvertes, conditions de la Géoplateforme", href: "https://cartes.gouv.fr/cgu" },
  { name: "Carte des pentes", use: "Pentes de 30° et plus en quatre classes, par-dessus la carte, France seulement ; date de mise à jour non publiée", provider: "IGN, Géoplateforme (WMTS public), d’après le modèle LiDAR HD selon sa description", licence: "Licence Ouverte (Etalab), appliquée par défaut par les conditions de la Géoplateforme : aucune fiche propre à la couche", href: "https://cartes.gouv.fr/cgu" },
  { name: "OpenStreetMap via OpenFreeMap", use: "Fond « Topo Alpes » : chemins, sommets, crêtes, glaciers, refuges, abris, points d’eau, transports", provider: "Contributeurs OpenStreetMap, schéma OpenMapTiles", licence: "ODbL pour les données OpenStreetMap", href: "https://www.openstreetmap.org/copyright" },
  { name: "Géocodage de la Géoplateforme", use: "Recherche de lieux, départements alpins français", provider: "IGN (points d’intérêt de la BD TOPO®)", licence: "Licence Ouverte 2.0, 50 requêtes par seconde et par adresse", href: "https://cartes.gouv.fr/aide/fr/guides-utilisateur/utiliser-les-services-de-la-geoplateforme/geocodage/" },
  { name: "Photon", use: "Recherche de lieux dans tout l’arc alpin", provider: "komoot, données des contributeurs OpenStreetMap", licence: "Données ODbL ; service gratuit à usage raisonnable, sans garantie", href: "https://photon.komoot.io" },
  { name: "Mapterhorn", use: "Relief 3D, ombrage, courbes de niveau, relief illustré de l’accueil", provider: "Modèles de terrain publics (Copernicus et services nationaux)", licence: "Licences des sources d’origine", href: "https://mapterhorn.com/attribution" },
];

/** Un document peut porter plusieurs échelles : il n'est cité qu'une fois. */
const GRADING = [...new Map(SCALES.map((scale) => [scale.url, scale])).values()];

export default function SourcesPage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Sources", path: "/fr/sources" }])} />
      <article className="prose">
        <h1>Sources et données</h1>
        <p>Chaque information affichée doit avoir une origine. Voici celles qui alimentent la carte, vérifiées les 29 et 30 novembre 2026.</p>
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
        <h2>Échelles de cotation</h2>
        <p>Lues le 30 novembre 2026 dans le document de leur éditeur. AlpiSafe résume les degrés avec ses mots et renvoie au texte publié ; il ne cote aucun itinéraire lui-même.</p>
        <ul>
          {GRADING.map((scale) => (
            <li key={scale.url}><a href={scale.url} rel="noopener">{scale.name}</a>, {scale.publisher}, {scale.dated}.</li>
          ))}
        </ul>
        <h2>Ce qui part quand tu cherches un lieu</h2>
        <p>Rien ne part pendant que tu tapes. Au lancement de la recherche, le texte tapé est envoyé au seul service choisi, l’IGN ou Photon, avec l’adresse de connexion comme toute requête web. Ni ta trace ni ta position ne sont jointes, et AlpiSafe ne garde pas tes recherches.</p>
        <h2>Ce que ces données ne garantissent pas</h2>
        <ul>
          <li>Un sentier dessiné n’est pas forcément praticable, ouvert ou entretenu.</li>
          <li>Un lieu trouvé par la recherche n’est ni un itinéraire ni un accès vérifié, et un lieu absent des résultats peut exister.</li>
          <li>La finesse du relief change d’un pays à l’autre. Il ne dit rien de l’état de la neige ou d’un passage.</li>
          <li>Une pente n’est ni l’état de la neige ni un danger d’avalanche. La carte des pentes ignore les corniches et les petites ruptures, et une zone sans couleur n’est pas sans risque.</li>
          <li>Les glaciers affichés peuvent dater de plusieurs années et surestimer ou sous-estimer leur étendue actuelle.</li>
        </ul>
        <h2>Pas encore branché</h2>
        <p>Orientations des versants, pentes hors de France, météo, bulletins d’avalanche, neige, webcams, refuges détaillés, fermetures et fond SCAN 25 ne sont pas disponibles. Aucune de ces informations n’est simulée.</p>
      </article>
      <SiteFooter />
    </>
  );
}
