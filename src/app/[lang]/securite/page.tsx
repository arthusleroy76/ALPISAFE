import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { TextPage } from "@/components/TextPage";
import { bulletinAvailable, providers } from "@/providers";
import { breadcrumbJsonLd, pageMetadata } from "@/seo/site";

export const metadata: Metadata = pageMetadata({
  path: "/fr/securite",
  title: "Sécurité, limites et confidentialité",
  description: "Ce qu’AlpiSafe aide à préparer, ce qu’il ne remplace pas, et ce qui arrive à ta trace GPX quand tu l’importes.",
});

export default function SafetyPage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Sécurité", path: "/fr/securite" }])} />
      <TextPage
        eyebrow="Sécurité"
        title="Sécurité et limites"
        lede="Ce qu’AlpiSafe aide à préparer, ce qu’il ne remplace pas, et ce qui arrive à ta trace."
        notice={<p className="notice notice-warn">Texte provisoire du prototype, à faire relire avant toute ouverture au public.</p>}
        summary={[{ id: "aide", label: "Ce qu’il aide à préparer" }, { id: "limites", label: "Ce que la carte ne dit pas" }, { id: "trace", label: "Ta trace GPX" }]}
      >
        <section aria-labelledby="aide">
          <h2 id="aide">AlpiSafe aide à préparer</h2>
          <p>La carte, la trace et le profil servent à repérer ce que tu veux vérifier. Ils ne remplacent ni l’expérience, ni la formation, ni un guide, ni les bulletins officiels, ni tes décisions sur le terrain.</p>
        </section>
        <section aria-labelledby="limites">
        <h2 id="limites">Ce que la carte ne dit pas</h2>
        <ul>
          <li>Aucun itinéraire n’est vérifié, noté ou certifié.</li>
          <li>L’horaire de l’onglet Préparer est une estimation tirée d’une règle de marche : il ignore les conditions et la technique. L’absence d’alerte ne veut rien dire.</li>
          <li>La 3D et le profil viennent de modèles et de fichiers : ils peuvent être faux, surtout dans le raide.</li>
          {bulletinAvailable ? (
            <li>La météo se limite à la prévision d’un point, à la demande : un calcul de modèle, ni une mesure sur une crête ni un feu vert. Le bulletin d’avalanche suisse (SLF) s’affiche pour la Suisse et le Liechtenstein, tel que publié, sans la carte ni la tendance : son degré vaut pour une région, pas pour une pente, et le site du SLF fait foi. Ailleurs, rien n’est fourni : lis le bulletin du service officiel du pays concerné.</li>
          ) : providers.weather.enabled ? (
            <li>La météo se limite à la prévision d’un point, à la demande : un calcul de modèle, ni une mesure sur une crête ni un feu vert. Aucune information de neige ou d’avalanche n’est fournie : lis le bulletin d’avalanche et les services officiels du pays concerné.</li>
          ) : (
            <li>La météo n’est pas disponible sur cette installation, et aucune information de neige ou d’avalanche n’est fournie : lis le bulletin d’avalanche et les services officiels du pays concerné.</li>
          )}
          <li>AlpiSafe n’est ni un SOS, ni un système de localisation, ni un détecteur de victimes. En cas d’urgence en Europe, appelle le 112.</li>
        </ul>
        </section>
        <section aria-labelledby="trace">
        <h2 id="trace">Ta trace GPX</h2>
        <p>Elle est lue dans ton navigateur et n’est envoyée à aucun serveur d’AlpiSafe. Sauf si tu choisis d’enregistrer la sortie, elle disparaît quand tu fermes ou recharges la page. Les fournisseurs de cartes reçoivent les demandes d’images de la zone affichée, avec les informations techniques habituelles d’une connexion (adresse IP, navigateur).</p>
        <p>Seuls tes choix d’affichage (fond, 2D ou 3D, couches, thème) sont mémorisés sur ton appareil, ainsi que les sorties que tu choisis d’enregistrer (trace comprise) les modèles de checklist et les objets de ton matériel que tu choisis de garder, que tu peux supprimer. Il n’y a ni compte, ni mesure d’audience.</p>
        </section>
      </TextPage>
      <SiteFooter />
    </>
  );
}
