/** Les essais du réseau gardiens contre le projet de test, puis le ménage des données d'essai. */
import { fileURLToPath } from "node:url";
import { connecterTous, ligneAdministrateur, mondeReel } from "./comptes.mjs";
import { Arret, lancer, ouvrir } from "./garde.mjs";
import { jouer, menage } from "./scenarios.mjs";

/** @type {import("./garde.mjs").Commande} */
export async function main(env, creerClient, ecrire) {
  const porte = await ouvrir(env, creerClient);
  const comptes = await connecterTous(porte);
  const monde = mondeReel(porte, comptes);
  const espace = await monde.appeler("administrateur", "refuge_mon_espace");
  if (espace.erreur) {
    throw new Arret(`refuge_mon_espace : ${espace.erreur.message}. Vérifie que les cinq migrations sont appliquées, avec supabase/essais/controle-apres-migration.sql.`);
  }
  if (!espace.data.administrateur) {
    throw new Arret(
      "Le compte « administrateur » n'est pas encore administrateur. Colle cette ligne dans l'éditeur SQL du projet de test, puis relance :\n" +
        ligneAdministrateur(comptes.administrateur.id),
    );
  }

  const resultats = await jouer(monde);
  for (const { nom, reussi, raison, notes } of resultats) {
    ecrire(reussi ? `Réussi  ${nom}` : `Raté    ${nom} : ${raison}`);
    for (const note of notes) ecrire(`        ${note}`);
  }
  const retire = await menage(monde);
  ecrire(`Ménage : ${retire.habilitations} habilitations et ${retire.declarations} déclarations retirées.`);
  const rates = resultats.filter((r) => !r.reussi).length;
  ecrire(`Bilan : ${resultats.length - rates} réussis, ${rates} ratés.`);
  return rates ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await lancer(main);
