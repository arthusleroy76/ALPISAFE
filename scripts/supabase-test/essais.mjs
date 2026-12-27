/**
 * Les essais du réseau gardiens contre le projet de test, puis le ménage des données d'essai. Avec `--garder`,
 * des habilitations et deux déclarations d'exemple restent sur les refuges fictifs, pour l'essai sur téléphone.
 */
import { fileURLToPath } from "node:url";
import { connecterTous, ligneAdministrateur, mondeReel } from "./comptes.mjs";
import { Arret, lancer, ouvrir } from "./garde.mjs";
import { GARDES, installer, jouer, menage } from "./scenarios.mjs";

/** @param {import("./garde.mjs").Env} env @param {import("./garde.mjs").CreerClient} creerClient @param {(texte: string) => void} ecrire */
export async function main(env, creerClient, ecrire, options = process.argv.slice(2)) {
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
  if (options.includes("--garder")) {
    await installer(monde);
    ecrire("Gardé en base, sur les refuges fictifs :");
    for (const [role, sorte, structures] of GARDES) ecrire(`  compte « ${role} » : habilitation « ${sorte} » sur ${structures.join(" et ")}`);
    ecrire(`  sur ${GARDES[0][2][0]} : « eau : oui » publiée par le gardien, « matelas : oui » proposée par le contributeur, en attente`);
    ecrire("Pour l'enlever : npm run essai-supabase:menage");
  } else {
    const retire = await menage(monde);
    ecrire(`Ménage : ${retire.habilitations} habilitations et ${retire.declarations} déclarations retirées.`);
  }
  const rates = resultats.filter((r) => !r.reussi).length;
  ecrire(`Bilan : ${resultats.length - rates} réussis, ${rates} ratés.`);
  return rates ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await lancer(main);
