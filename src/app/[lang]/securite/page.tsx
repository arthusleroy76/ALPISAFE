import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/shared/seo/JsonLd";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { TextPage } from "@/ui/layout/TextPage";
import { More } from "@/ui/composants/More";
import { fr } from "@/shared/i18n/fr";
import { frCommentCEstFait } from "@/shared/i18n/fr-comment-c-est-fait";
import { bulletinAvailable, providers } from "@/shared/providers";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";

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
        title="Sécurité et limites"
        notice={<p className="notice notice-warn">Texte provisoire du prototype, à faire relire avant toute ouverture au public.</p>}
        summary={[{ id: "aide", label: "Ce qu’il aide à préparer" }, { id: "limites", label: "Ce que la carte ne dit pas" }, { id: "trace", label: "Ta trace GPX" }, ...(providers.guardians.enabled ? [{ id: "refuge", label: "Rattacher un refuge" }] : [])]}
      >
        <section aria-labelledby="aide">
          <h2 id="aide">AlpiSafe aide à préparer</h2>
          <p>La carte, la trace et le profil servent à repérer ce que tu veux vérifier. Ils ne remplacent ni l’expérience, ni un guide, ni les bulletins officiels, ni tes décisions sur le terrain.</p>
        </section>
        <section aria-labelledby="limites">
        <h2 id="limites">Ce que la carte ne dit pas</h2>
        <ul>
          <li>Aucun itinéraire n’est vérifié, noté ou certifié.</li>
          <li>L’horaire calculé d’après une trace est une estimation tirée d’une règle de marche : il ignore les conditions et la technique. L’absence d’alerte ne veut rien dire.</li>
          <li>La 3D et le profil viennent de modèles et de fichiers : ils peuvent être faux, surtout dans le raide.</li>
          {bulletinAvailable ? (
            <li>La météo est la prévision d’un point, à la demande : un calcul de modèle, ni une mesure sur une crête ni un feu vert. Les bulletins d’avalanche sont ceux des services officiels, tels que publiés : leur degré vaut pour une région, pas pour une pente, et le site du service fait foi. Ils ne couvrent pas tous les massifs : là où rien n’est fourni, lis le bulletin du service officiel du pays.</li>
          ) : providers.weather.enabled ? (
            <li>La météo est la prévision d’un point, à la demande : un calcul de modèle, ni une mesure sur une crête ni un feu vert. Ni neige ni avalanche : lis le bulletin d’avalanche et les services officiels du pays.</li>
          ) : (
            <li>Ni météo, ni neige, ni avalanche sur cette installation : lis le bulletin d’avalanche et les services officiels du pays.</li>
          )}
          <li>{fr.emergency112}</li>
        </ul>
        <p><Link className="button button-quiet button-petit" href="/fr/comment-c-est-fait" prefetch={false}>{frCommentCEstFait.elsewhere}</Link></p>
        </section>
        <section aria-labelledby="trace">
        <h2 id="trace">Ta trace GPX</h2>
        <p>
          {providers.accounts.enabled
            ? "Elle est lue dans ton navigateur et reste sur ton appareil, sauf si tu demandes sa copie dans ton compte : avec « Garder aussi dans mon compte », la sortie part chez Supabase, qui héberge les comptes, avec sa trace et les prénoms du groupe."
            : "Elle est lue dans ton navigateur : aucun serveur d’AlpiSafe ne la reçoit."}
          {" "}Dans « Préparer une sortie », elle est enregistrée avec la sortie sur ton appareil, jusqu’à ce que tu la retires ou que tu supprimes la sortie. Dans les outils de la carte, elle disparaît quand tu fermes ou recharges la page, sauf si tu enregistres la sortie. Les fournisseurs de cartes reçoivent les demandes d’images de la zone affichée, avec ton adresse IP et ton navigateur.
          {" "}<More label="Ce que ton appareil garde">Sur ton appareil sont mémorisés tes choix d’affichage (fond, 2D ou 3D, couches, thème), les préparations de « Préparer une sortie », gardées toutes seules dès qu’un lieu est choisi (trace comprise), l’observation en cours de saisie (photos comprises), et ce que tu choisis de garder : sorties enregistrées depuis la carte (trace comprise), modèles de checklist, objets de ton matériel, ton carnet d’observations (photos comprises), jamais envoyé. Tu peux tout supprimer. {providers.accounts.enabled ? "Le compte est facultatif : il garde chez Supabase ton adresse e-mail et les sorties que tu y copies. Ta position n’y part que si tu crées un lien de « Partage en direct ». Il n’y a pas de mesure d’audience." : "Il n’y a ni compte, ni mesure d’audience."}</More>
        </p>
        </section>
        {providers.guardians.enabled && (
          <section aria-labelledby="refuge">
            <h2 id="refuge">Rattacher un refuge</h2>
            <p>Si tu demandes à rattacher un refuge à ton compte, Supabase garde aussi le refuge, le rôle et la réponse. Ton message est effacé après la réponse, ou si tu annules la demande. La demande et la réponse restent dans un journal qui ne s’efface pas ; si tu supprimes ton compte, le lien avec lui y est retiré.</p>
          </section>
        )}
      </TextPage>
      <SiteFooter />
    </>
  );
}
