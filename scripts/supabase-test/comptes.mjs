/** Six comptes fictifs, créés ou reconnectés avec la clé publique, sans e-mail. */
import { fileURLToPath } from "node:url";
import { Arret, lancer, ouvrir } from "./garde.mjs";
import { ROLES } from "./scenarios.mjs";

export function adresse(config, role) {
  if (!config.adresses) return `${role}.alpisafe@exemple.test`;
  const [nom, domaine] = config.adresses.split("@");
  return `${nom}+${role}@${domaine}`;
}

const CONFIRMATION =
  "« Confirm email » est resté activé sur le projet de test. Désactive-le (Authentication, Sign In / Providers, Email) " +
  "le temps des essais, supprime les comptes restés sans confirmation (Authentication, Users), puis relance.";

const ADRESSE_REFUSEE = `Supabase refuse les adresses fictives. Deux issues :
  1. remplir ALPISAFE_TEST_ADRESSES avec une adresse à toi : le script en dérive nom+role@domaine ;
  2. créer les six comptes dans le tableau de bord (Authentication, Users, « Add user », case « Auto confirm user » cochée),
     avec les adresses décrites dans .env.supabase-test.example et le mot de passe de ALPISAFE_TEST_MOT_DE_PASSE.
Puis relance la commande.`;

function arretAuth(role, erreur) {
  const { code } = erreur;
  if (code === "email_address_invalid") return new Arret(ADRESSE_REFUSEE);
  if (code === "email_not_confirmed" || code === "email_address_not_authorized" || code === "over_email_send_rate_limit") {
    return new Arret(CONFIRMATION);
  }
  if (code === "user_already_exists") {
    return new Arret(`Le compte « ${role} » existe avec un autre mot de passe. Remets l'ancien dans ALPISAFE_TEST_MOT_DE_PASSE, ou supprime le compte (Authentication, Users).`);
  }
  if (code === "over_request_rate_limit") return new Arret("Trop de demandes de connexion depuis ta machine. Attends cinq minutes, puis relance.");
  return new Arret(`Compte « ${role} » : ${erreur.message}`);
}

/** Rend `null` si le compte n'existe pas et qu'on ne doit pas le créer. */
export async function connecter(porte, role, { creer }) {
  const client = porte.nouveauClient();
  const identifiants = { email: adresse(porte.config, role), password: porte.config.motDePasse };
  let { data, error } = await client.auth.signInWithPassword(identifiants);
  if (error?.code === "invalid_credentials") {
    if (!creer) return null;
    ({ data, error } = await client.auth.signUp(identifiants));
    if (!error && !data.session) throw new Arret(CONFIRMATION);
  }
  if (error) throw arretAuth(role, error);
  return { client, id: data.user.id };
}

export async function connecterTous(porte) {
  const comptes = {};
  for (const role of ROLES) comptes[role] = await connecter(porte, role, { creer: true });
  return comptes;
}

export const ligneAdministrateur = (id) =>
  `insert into public.refuge_administrateurs (user_id) values ('${id}') on conflict do nothing;`;

/** Le « monde » des essais, branché sur le projet de test. Une session par rôle. */
export function mondeReel(porte, comptes) {
  const anonyme = porte.nouveauClient();
  const client = (role) => (role ? comptes[role].client : anonyme);
  const rendre = ({ data, error }) => ({ data, erreur: error ? { code: error.code, message: error.message } : null });
  return {
    simultane: true,
    adresse: (role) => adresse(porte.config, role),
    appeler: async (role, nom, args) => rendre(await client(role).rpc(nom, args)),
    lire: async (role, table) => rendre(await client(role).from(table).select("*").limit(1)),
    ecrire: async (role, table, { geste, cle, valeur, pose }) => {
      const cible = client(role).from(table);
      if (geste === "insert") return rendre(await cible.insert({}));
      return rendre(await (geste === "update" ? cible.update(pose) : cible.delete()).eq(cle, valeur));
    },
  };
}

/** @type {import("./garde.mjs").Commande} */
export async function main(env, creerClient, ecrire) {
  const porte = await ouvrir(env, creerClient);
  const comptes = await connecterTous(porte);
  ecrire(`Comptes fictifs prêts : ${ROLES.join(", ")}.`);
  ecrire("Premier administrateur : colle cette ligne dans l'éditeur SQL du projet de test.");
  ecrire(ligneAdministrateur(comptes.administrateur.id));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await lancer(main);
