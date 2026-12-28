/**
 * Retire les données d'essai. Avec `--supprimer-les-comptes`, chacun des six comptes fictifs se supprime
 * lui-même juste après s'être reconnecté. Si le ménage ne peut pas être fait, les comptes restent, sauf avec
 * `--sans-menage`.
 */
import { fileURLToPath } from "node:url";
import { connecter, mondeReel } from "./comptes.mjs";
import { Arret, lancer, ouvrir } from "./garde.mjs";
import { menage, ROLES } from "./scenarios.mjs";

// L'administrateur part en dernier.
const ORDRE_DE_SUPPRESSION = [...ROLES].sort((a, b) => Number(a === "administrateur") - Number(b === "administrateur"));

/** @param {import("./garde.mjs").Env} env @param {import("./garde.mjs").CreerClient} creerClient @param {(texte: string) => void} ecrire */
export async function main(env, creerClient, ecrire, options = process.argv.slice(2)) {
  const porte = await ouvrir(env, creerClient);
  const supprimer = options.includes("--supprimer-les-comptes");

  const administrateur = await connecter(porte, "administrateur", { creer: false });
  const monde = administrateur && mondeReel(porte, { administrateur });
  const espace = monde && (await monde.appeler("administrateur", "refuge_mon_espace"));
  if (espace?.erreur) {
    throw new Arret(`refuge_mon_espace : ${espace.erreur.message}. Rien n'a été retiré ni supprimé. Relance la commande.`);
  }
  if (espace?.data.administrateur) {
    const demandes = await monde.appeler("administrateur", "refuge_admin_demandes");
    if (demandes.erreur) {
      throw new Arret(
        `refuge_admin_demandes : ${demandes.erreur.message}. Rien n'a été retiré ni supprimé. ` +
          "Vérifie que les six migrations sont appliquées, avec supabase/essais/controle-apres-migration.sql.",
      );
    }
    const retire = await menage(monde);
    ecrire(`Ménage : ${retire.habilitations} habilitations et ${retire.declarations} déclarations retirées, ${retire.demandes} demandes refusées.`);
  } else {
    const constat = "Pas de compte administrateur : les habilitations et les déclarations d'essai n'ont pas été retirées, ni les demandes refusées.";
    if (supprimer && !options.includes("--sans-menage")) {
      throw new Arret(
        `${constat} Les comptes sont gardés. Pour les supprimer quand même : ` +
          "npm run essai-supabase:menage -- --supprimer-les-comptes --sans-menage",
      );
    }
    ecrire(constat);
  }

  if (supprimer) {
    for (const role of ORDRE_DE_SUPPRESSION) {
      const compte = await connecter(porte, role, { creer: false });
      if (!compte) {
        ecrire(`Compte « ${role} » : connexion impossible, rien à supprimer avec ce mot de passe.`);
        continue;
      }
      const { error } = await compte.client.rpc("supprimer_mon_compte");
      if (error) throw new Arret(`Compte « ${role} » non supprimé : ${error.message}`);
      await compte.client.auth.signOut({ scope: "local" });
      ecrire(`Compte « ${role} » supprimé.`);
    }
  } else {
    ecrire("Comptes gardés. Pour les supprimer : npm run essai-supabase:menage -- --supprimer-les-comptes");
  }

  ecrire(
    "Sans clé secrète, le ménage ne peut pas effacer le journal, les lignes des déclarations retirées ni les demandes traitées. " +
      (supprimer
        ? "La ligne de l'administrateur part avec son compte."
        : "La ligne de l'administrateur reste tant que son compte existe.") +
      " Pour tout remettre à zéro : supabase/essais/remise-a-zero.sql, dans l'éditeur SQL du projet de test.",
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await lancer(main);
