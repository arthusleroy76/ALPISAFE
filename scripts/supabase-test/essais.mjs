/**
 * Les essais du réseau gardiens contre le projet de test, puis le ménage des données d'essai. Avec `--garder`,
 * des habilitations, deux déclarations et une demande d'exemple restent sur les refuges fictifs, pour l'essai sur téléphone.
 */
import { fileURLToPath } from "node:url";
import { connecterTous, ligneAdministrateur, mondeReel } from "./comptes.mjs";
import { Arret, lancer, ouvrir } from "./garde.mjs";
import { Frequence, GARDES, installer, jouer, menage } from "./scenarios.mjs";

/** @param {import("./garde.mjs").Env} env @param {import("./garde.mjs").CreerClient} creerClient @param {(texte: string) => void} ecrire */
export async function main(env, creerClient, ecrire, options = process.argv.slice(2)) {
  const porte = await ouvrir(env, creerClient);
  const comptes = await connecterTous(porte);
  const monde = mondeReel(porte, comptes);
  const espace = await monde.appeler("administrateur", "refuge_mon_espace");
  const sixMigrations = "Vérifie que les six migrations sont appliquées, avec supabase/essais/controle-apres-migration.sql.";
  if (espace.erreur) throw new Arret(`refuge_mon_espace : ${espace.erreur.message}. ${sixMigrations}`);
  if (!espace.data.administrateur) {
    throw new Arret(
      "Le compte « administrateur » n'est pas encore administrateur. Colle cette ligne dans l'éditeur SQL du projet de test, puis relance :\n" +
        ligneAdministrateur(comptes.administrateur.id),
    );
  }

  const demandes = await monde.appeler("administrateur", "refuge_admin_demandes");
  if (demandes.erreur) throw new Arret(`refuge_admin_demandes : ${demandes.erreur.message}. ${sixMigrations}`);

  const garder = options.includes("--garder");
  let resultats = [];
  let limite = false;
  try {
    resultats = await jouer(monde);
    for (const { nom, reussi, raison, notes } of resultats) {
      ecrire(reussi ? `Réussi  ${nom}` : `Raté    ${nom} : ${raison}`);
      for (const note of notes) ecrire(`        ${note}`);
    }
    limite = resultats.some((r) => r.frequence);
    if (garder) {
      // À la limite, installer lèverait à son tour et laisserait les refuges fictifs à moitié préparés.
      if (!limite) {
        const demandee = await installer(monde);
        ecrire("Gardé en base, sur les refuges fictifs :");
        for (const [role, sorte, structures] of GARDES) ecrire(`  compte « ${role} » : habilitation « ${sorte} » sur ${structures.join(" et ")}`);
        ecrire(`  sur ${GARDES[0][2][0]} : « eau : oui » publiée par le gardien, « matelas : oui » proposée par le contributeur, en attente`);
        ecrire(demandee
          ? `  sur ${GARDES[0][2][0]} : demande de rattachement « gardien » du compte « ordinaire », en attente`
          : "  pas de demande d'exemple : limite de 10 demandes par compte sur 24 heures");
        ecrire("Pour l'enlever : npm run essai-supabase:menage");
      }
    } else {
      const retire = await menage(monde);
      ecrire(`Ménage : ${retire.habilitations} habilitations et ${retire.declarations} déclarations retirées, ${retire.demandes} demandes refusées.`);
    }
  } catch (erreur) {
    if (!(erreur instanceof Frequence)) throw erreur;
    limite = true;
  } finally {
    const rates = resultats.filter((r) => !r.reussi).length;
    ecrire(`Bilan : ${resultats.length - rates} réussis, ${rates} ratés.`);
  }
  if (limite) {
    ecrire(
      (garder ? "L'installation pour le téléphone n'est pas faite" : "Les essais ou le ménage ne sont pas finis") +
        " : la base limite à 60 écritures par heure et par compte. Attends une heure, ou colle " +
        "supabase/essais/remise-a-zero.sql dans l'éditeur SQL du projet de test, puis relance la commande.",
    );
  }
  return limite || resultats.some((r) => !r.reussi) ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await lancer(main);
