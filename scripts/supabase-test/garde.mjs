/**
 * Point d'entrée unique des essais contre le projet Supabase de test. Aucun client n'est donné avant que la
 * configuration soit acceptée et que le projet ait prouvé qu'il est le projet de test. Aucun message ne porte
 * la clé, le mot de passe ni une adresse.
 */
import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

/**
 * @typedef {Record<string, string | undefined>} Env
 * @typedef {(url: string, cle: string, options: object) => any} CreerClient
 * @typedef {(env: Env, creerClient: CreerClient, ecrire: (texte: string) => void) => Promise<number | void>} Commande
 */

export const MARQUE = "projet de test AlpiSafe";

const FICHIER = ".env.supabase-test";
const OBLIGATOIRES = [
  "ALPISAFE_TEST_SUPABASE_URL",
  "ALPISAFE_TEST_SUPABASE_PUBLISHABLE_KEY",
  "ALPISAFE_TEST_PROJET",
  "ALPISAFE_TEST_MOT_DE_PASSE",
];

/** Arrêt prévu : son message est écrit pour la personne qui lance la commande. */
export class Arret extends Error {}

/** @param {unknown} texte @param {Env} env */
export function masquer(texte, env) {
  const url = env.ALPISAFE_TEST_SUPABASE_URL ?? "";
  const valeurs = [
    url,
    env.ALPISAFE_TEST_SUPABASE_PUBLISHABLE_KEY,
    env.ALPISAFE_TEST_MOT_DE_PASSE,
    env.ALPISAFE_TEST_ADRESSES,
    env.ALPISAFE_TEST_PROJET,
    /^https?:\/\/([^./]+)/.exec(url)?.[1],
  ];
  let propre = String(texte);
  for (const valeur of valeurs.filter((v) => v && v.length > 3).sort((a, b) => b.length - a.length)) {
    propre = propre.replaceAll(valeur, "«masqué»");
  }
  return propre
    .replace(/[^\s"'<>()=:]+@[^\s"'<>()=:]+\.[a-z]{2,}/gi, "«adresse»")
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]*/g, "«jeton»")
    .replace(/sb_(secret|publishable)_[\w-]+/g, "«clé»")
    .replace(/[a-z0-9]+\.supabase\.co/gi, "«projet».supabase.co");
}

/**
 * Liste blanche, sans rien nettoyer : un blanc devant une clé secrète passerait un contrôle de préfixe, puis
 * serait retiré de l'en-tête HTTP, et la clé partirait.
 */
function clePublique(cle) {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(cle)) return true;
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(cle)) return false;
  try {
    return JSON.parse(Buffer.from(cle.split(".")[1], "base64url").toString()).role === "anon";
  } catch {
    return false;
  }
}

/** @param {Env} env */
export function lireConfig(env) {
  if (env.CI !== undefined) throw new Arret("La variable CI est présente : ces essais ne tournent jamais en intégration continue.");
  const manquante = OBLIGATOIRES.find((nom) => !env[nom]);
  if (manquante) throw new Arret(`Variable manquante : ${manquante}. Remplis ${FICHIER} à partir de ${FICHIER}.example.`);
  const url = env.ALPISAFE_TEST_SUPABASE_URL;
  const cle = env.ALPISAFE_TEST_SUPABASE_PUBLISHABLE_KEY;
  const motDePasse = env.ALPISAFE_TEST_MOT_DE_PASSE;
  const base = env.ALPISAFE_TEST_ADRESSES || null;

  const reference = /^https:\/\/([a-z0-9]+)\.supabase\.co$/.exec(url)?.[1];
  if (!reference) throw new Arret("ALPISAFE_TEST_SUPABASE_URL doit être exactement https://<référence>.supabase.co, sans rien après.");
  if (env.ALPISAFE_TEST_PROJET !== reference) {
    throw new Arret("ALPISAFE_TEST_PROJET ne correspond pas à la référence de l'adresse. Retape la référence du projet de test.");
  }
  if (!clePublique(cle)) {
    throw new Arret(
      "ALPISAFE_TEST_SUPABASE_PUBLISHABLE_KEY n'est pas une clé publique. Mets la clé « Publishable key » (sb_publishable_…) " +
        "du projet de test, sans espace avant ni après. Si c'est une clé secrète et qu'elle a circulé, révoque-la.",
    );
  }
  if (motDePasse.length < 10) throw new Arret("ALPISAFE_TEST_MOT_DE_PASSE doit faire au moins 10 caractères.");
  if (base && !/^[^@\s+]+@[^@\s]+\.[^@\s]+$/.test(base)) {
    throw new Arret("ALPISAFE_TEST_ADRESSES doit être une adresse de la forme nom@domaine, sans « + ».");
  }
  return { url, cle, reference, motDePasse, adresses: base };
}

const COLLER_LA_MARQUE =
  "La marque du projet de test est absente. Colle supabase/essais/marquer-projet-de-test.sql dans l'éditeur SQL du projet de TEST, jamais dans un autre.";
const API_FERMEE =
  "L'API de données est coupée, ou le schéma « public » n'est pas exposé. Vérifie ce réglage du projet de test (Data API), puis relance.";
const INJOIGNABLE =
  "L'adresse du projet est injoignable. Vérifie ta connexion, ALPISAFE_TEST_SUPABASE_URL, et que le projet n'est pas en pause.";
const CLE_REFUSEE =
  "La clé est refusée. Recopie la clé publique du projet de test dans ALPISAFE_TEST_SUPABASE_PUBLISHABLE_KEY.";

/** La cause d'une preuve ratée, sans rien reprendre du message reçu : il peut porter une valeur. */
function causeDuRefus({ error, status }) {
  if (!error) return COLLER_LA_MARQUE;
  const { code } = error;
  if (code === "PGRST202" || code === "42501") return COLLER_LA_MARQUE;
  if (!status) return INJOIGNABLE;
  if (status === 401 || status === 403) return CLE_REFUSEE;
  if (code === "PGRST106" || code === "PGRST002" || [404, 406, 503].includes(status)) return API_FERMEE;
  return `La preuve a échoué (réponse ${status}). Vérifie l'état du projet de test dans le tableau de bord.`;
}

/**
 * Lit la configuration, prouve que le projet est le projet de test, puis seulement donne des clients.
 * @param {Env} env @param {CreerClient} [creerClient]
 */
export async function ouvrir(env, creerClient = createClient) {
  const config = lireConfig(env);
  const nouveauClient = () => creerClient(config.url, config.cle, { auth: { persistSession: false, autoRefreshToken: false } });
  let reponse;
  try {
    reponse = await nouveauClient().rpc("alpisafe_projet_de_test");
  } catch (erreur) {
    reponse = { data: null, error: erreur };
  }
  if (reponse.error || reponse.data !== MARQUE) {
    throw new Arret(`Ce projet n'a pas prouvé qu'il est le projet de test. Rien n'a été écrit. ${causeDuRefus(reponse)}`);
  }
  return { config, nouveauClient };
}

function chargerFichier() {
  if (!existsSync(FICHIER)) return;
  try {
    process.loadEnvFile(FICHIER);
  } catch {
    throw new Arret(`${FICHIER} est illisible.`);
  }
}

/**
 * Lance une commande : seul le message masqué d'une erreur sort, jamais sa trace.
 * @param {Commande} commande
 * @param {{ env?: Env, charger?: () => void, creerClient?: CreerClient, ecrire?: (texte: string) => void }} [options]
 */
export async function lancer(commande, { env = process.env, charger = chargerFichier, creerClient = createClient, ecrire = console.log } = {}) {
  const dire = (/** @type {string} */ texte) => ecrire(masquer(texte, env));
  try {
    charger();
    return (await commande(env, creerClient, dire)) ?? 0;
  } catch (erreur) {
    dire(erreur instanceof Arret ? erreur.message : `Erreur inattendue : ${erreur?.message ?? erreur}`);
    return 1;
  }
}
