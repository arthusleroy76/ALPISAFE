/**
 * Les essais du réseau gardiens, écrits contre un « monde » : `appeler(role, fonction, args)`, `lire(role, table)`,
 * `ecrire(role, table, { geste, cle, valeur, pose })`, `adresse(role)` et `simultane`. Le même code tourne contre le projet de test et dans PGlite. `role` nul : sans compte.
 * Les écritures simultanées ne le sont que si le monde a plusieurs connexions.
 */
export const ROLES = ["ordinaire", "contributeur", "gardien", "second-gardien", "gestionnaire", "administrateur"];

// Refuges fictifs, absents du catalogue.
export const REFUGES = ["r00000000e5a1", "r00000000e5a2"];
const [ICI, AILLEURS] = REFUGES;

const TABLES = ["refuge_administrateurs", "refuge_habilitations", "refuge_declarations", "refuge_journal", "refuge_demandes"];

// Écritures directes à refuser. Le filtre ne vise aucune ligne : un droit ouvert par erreur ne détruit rien.
const AUCUN = "00000000-0000-0000-0000-000000000000";
const CIBLES = {
  refuge_administrateurs: { cle: "user_id", valeur: AUCUN, pose: { user_id: AUCUN } },
  refuge_habilitations: { cle: "id", valeur: AUCUN, pose: { id: AUCUN } },
  refuge_declarations: { cle: "id", valeur: AUCUN, pose: { id: AUCUN } },
  // L'identifiant du journal ne se modifie pas : la base le refuserait avant de regarder les droits.
  refuge_journal: { cle: "id", valeur: -1, pose: { action: "essai" } },
  refuge_demandes: { cle: "id", valeur: AUCUN, pose: { id: AUCUN } },
};
const FONCTIONS_DE_COMPTE = {
  refuge_mon_espace: [],
  refuge_mes_declarations: ["p_structure"],
  refuge_declarer: ["p_structure", "p_champ", "p_valeur", "p_debut", "p_fin", "p_validite"],
  refuge_confirmer: ["p_declaration"],
  refuge_retirer_declaration: ["p_declaration"],
  refuge_admin_accorder: ["p_email", "p_role", "p_structures", "p_publication_directe", "p_expire_le"],
  refuge_admin_retirer: ["p_habilitation", "p_retirer_declarations"],
  refuge_admin_habilitations: [],
  refuge_admin_decider: ["p_declaration", "p_accepter", "p_motif"],
  refuge_admin_declarations: ["p_filtre"],
  refuge_admin_journal: ["p_structure", "p_avant"],
  refuge_demander: ["p_structure", "p_role", "p_message"],
  refuge_mes_demandes: [],
  refuge_annuler_demande: ["p_demande"],
  refuge_admin_demandes: [],
  refuge_admin_traiter_demande: ["p_demande", "p_accepter", "p_publication_directe", "p_expire_le", "p_motif"],
};

export class Frequence extends Error {
  constructor() {
    super("La base répond refuge_frequence (60 écritures par heure et par compte). Attends une heure, ou remets à zéro avec supabase/essais/remise-a-zero.sql.");
  }
}

function verifier(condition, message) {
  if (!condition) throw new Error(message);
}

const jour = (decalage = 0) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date(Date.now() + decalage * 86_400_000));

async function essayer(monde, role, fonction, args = {}) {
  const reponse = await monde.appeler(role, fonction, args);
  if (reponse.erreur?.message === "refuge_frequence") throw new Frequence();
  return reponse;
}

async function faire(monde, role, fonction, args) {
  const { data, erreur } = await essayer(monde, role, fonction, args);
  const limite = erreur?.message === "trop_de_demandes"
    ? ". 10 demandes par compte sur 24 heures : attends, ou remets à zéro avec supabase/essais/remise-a-zero.sql." : "";
  verifier(!erreur, `${fonction} (${role ?? "sans compte"}) : ${erreur?.message}${limite}`);
  return data;
}

/**
 * Sans `message` : refus de droit de la base. Le code 42501 ne suffit pas, les fonctions le lèvent aussi une fois
 * appelées. Avec : le refus précis d'une fonction.
 */
function refuse({ erreur }, quoi, message) {
  const attendu = message ?? "42501 permission denied";
  const conforme = message
    ? erreur?.message === message
    : erreur?.code === "42501" && erreur.message.startsWith("permission denied");
  verifier(conforme, `${quoi} : ${attendu} attendu, reçu ${erreur ? `${erreur.code} ${erreur.message}` : "une réponse"}`);
}

const declaration = (structure, champ, valeur, debut = jour(), fin = null) =>
  ({ p_structure: structure, p_champ: champ, p_valeur: valeur, p_debut: debut, p_fin: fin, p_validite: null });

const publiques = (monde, structures = REFUGES) => faire(monde, null, "refuge_declarations_publiques", { p_structures: structures });
const duRefuge = (monde, structure) => faire(monde, "administrateur", "refuge_mes_declarations", { p_structure: structure });
const publiees = async (monde, champ) => (await duRefuge(monde, ICI)).filter((d) => d.champ === champ && d.etat === "publiee");

async function habilitations(monde) {
  const toutes = await faire(monde, "administrateur", "refuge_admin_habilitations");
  return toutes.filter((h) => REFUGES.includes(h.structure));
}

const MESSAGE = "Message fictif pour les essais";
const traitement = (demande, accepter, motif = null) =>
  ({ p_demande: demande, p_accepter: accepter, p_publication_directe: false, p_expire_le: null, p_motif: motif });

async function demandesEnAttente(monde) {
  const toutes = await faire(monde, "administrateur", "refuge_admin_demandes");
  return toutes.filter((d) => REFUGES.includes(d.structure));
}

/** Retire ce que les essais ont posé sur les deux refuges fictifs. Les lignes restent, à l'état retiré ou refusé. */
export async function menage(monde) {
  let retirees = 0;
  const actives = await habilitations(monde);
  for (const { id } of actives) {
    const reponse = await faire(monde, "administrateur", "refuge_admin_retirer", { p_habilitation: id, p_retirer_declarations: true });
    retirees += reponse.retirees;
  }
  for (const refuge of REFUGES) {
    for (const { id } of await duRefuge(monde, refuge)) {
      await faire(monde, "administrateur", "refuge_retirer_declaration", { p_declaration: id });
      retirees += 1;
    }
  }
  const demandes = await demandesEnAttente(monde);
  for (const { id } of demandes) await faire(monde, "administrateur", "refuge_admin_traiter_demande", traitement(id, false));
  return { habilitations: actives.length, declarations: retirees, demandes: demandes.length };
}

async function journalDepuis(monde, repere) {
  const lignes = [];
  let avant = null;
  for (;;) {
    const page = await faire(monde, "administrateur", "refuge_admin_journal", { p_structure: null, p_avant: avant });
    lignes.push(...page.filter((ligne) => ligne.id > repere));
    if (!page.length || page.at(-1).id <= repere) return lignes;
    avant = page.at(-1).id;
  }
}

/** En même temps si le monde le permet. Sinon l'un après l'autre, en alternant qui commence. */
async function ensemble(monde, tour, a, b) {
  if (monde.simultane) return Promise.all([a(), b()]);
  if (tour % 2 === 0) return [await a(), await b()];
  const second = await b();
  return [await a(), second];
}

const maniere = (monde) =>
  monde.simultane
    ? "Envois lancés en même temps. Rien ne prouve qu'ils se sont croisés dans la base."
    : "Ici les deux envois passent l'un après l'autre (une seule connexion).";

function outils(monde) {
  /** Écritures réussies, à retrouver au journal. */
  const ecritures = [];
  const noter = (action, cle) => ecritures.push({ action, cle });

  const declarer = async (role, ...args) => {
    const reponse = await faire(monde, role, "refuge_declarer", declaration(...args));
    noter("declaration_ajoutee", reponse.id);
    return reponse;
  };

  const accorder = async (role, sorte, structures) => {
    await faire(monde, "administrateur", "refuge_admin_accorder", {
      p_email: monde.adresse(role), p_role: sorte, p_structures: structures, p_publication_directe: null, p_expire_le: null,
    });
    const adresse = monde.adresse(role).toLowerCase();
    const posees = (await habilitations(monde)).filter((h) => h.adresse.toLowerCase() === adresse && structures.includes(h.structure));
    verifier(posees.length === structures.length, `habilitation de « ${role} » introuvable`);
    for (const { id } of posees) noter("habilitation_accordee", id);
    return posees;
  };

  const retirer = async (habilitation) => {
    const reponse = await faire(monde, "administrateur", "refuge_admin_retirer", { p_habilitation: habilitation, p_retirer_declarations: true });
    noter("habilitation_retiree", habilitation);
    return reponse;
  };

  const decider = async (id, accepter) => {
    await faire(monde, "administrateur", "refuge_admin_decider", { p_declaration: id, p_accepter: accepter, p_motif: null });
    noter(accepter ? "declaration_acceptee" : "declaration_refusee", id);
  };

  const demander = async (role, structure, message = null) => {
    const { id } = await faire(monde, role, "refuge_demander", { p_structure: structure, p_role: "gardien", p_message: message });
    noter("demande_ajoutee", id);
    return id;
  };

  const traiter = async (id, accepter, motif) => {
    await faire(monde, "administrateur", "refuge_admin_traiter_demande", traitement(id, accepter, motif));
    noter(accepter ? "demande_acceptee" : "demande_refusee", id);
  };

  return { ecritures, noter, declarer, accorder, retirer, decider, demander, traiter };
}

/** @returns {[string, (notes: string[]) => Promise<void>][]} */
function essais(monde, repere) {
  const { ecritures, noter, declarer, accorder, retirer, decider, demander, traiter } = outils(monde);
  const mienne = async (role, id) => (await faire(monde, role, "refuge_mes_demandes")).find((d) => d.id === id);

  return [
    ["Sans compte : la lecture publique répond", async () => {
      verifier(Array.isArray(await publiques(monde)), "liste attendue");
    }],

    ["Sans compte : les cinq tables sont refusées", async () => {
      for (const table of TABLES) refuse(await monde.lire(null, table), table);
    }],

    ["Sans compte : les autres fonctions du réseau sont refusées", async () => {
      for (const [fonction, noms] of Object.entries(FONCTIONS_DE_COMPTE)) {
        refuse(await essayer(monde, null, fonction, Object.fromEntries(noms.map((nom) => [nom, null]))), fonction);
      }
    }],

    ["Compte ordinaire : ne voit ni administration ni espace, et ne peut pas déclarer", async () => {
      const espace = await faire(monde, "ordinaire", "refuge_mon_espace");
      verifier(!espace.administrateur && espace.habilitations.length === 0, "l'espace devrait être vide");
      for (const table of TABLES) refuse(await monde.lire("ordinaire", table), table);
      refuse(await essayer(monde, "ordinaire", "refuge_admin_habilitations"), "habilitations", "refuge_reserve");
      refuse(await essayer(monde, "ordinaire", "refuge_admin_journal", { p_structure: null, p_avant: null }), "journal", "refuge_reserve");
      refuse(await essayer(monde, "ordinaire", "refuge_mes_declarations", { p_structure: ICI }), "déclarations du refuge", "refuge_non_habilite");
      refuse(await essayer(monde, "ordinaire", "refuge_declarer", declaration(ICI, "eau", "oui")), "déclaration", "refuge_non_habilite");
    }],

    ["Administrateur : accorde contributeur, gardien et gestionnaire sur les deux refuges", async () => {
      await accorder("contributeur", "contributeur", [ICI]);
      await accorder("gardien", "gardien", [ICI]);
      await accorder("gestionnaire", "gestionnaire", REFUGES);
      for (const [role, nombre] of [["contributeur", 1], ["gardien", 1], ["gestionnaire", 2]]) {
        const espace = await faire(monde, role, "refuge_mon_espace");
        verifier(espace.habilitations.length === nombre, `« ${role} » devrait avoir ${nombre} habilitation(s)`);
      }
    }],

    ["Fonctions d'administration : refusées aux comptes ordinaire, contributeur, gardien et gestionnaire", async () => {
      const administration = Object.entries(FONCTIONS_DE_COMPTE).filter(([fonction]) => fonction.startsWith("refuge_admin_"));
      for (const role of ["ordinaire", "contributeur", "gardien", "gestionnaire"]) {
        for (const [fonction, noms] of administration) {
          // Des arguments vides : un contrôle absent ne change rien en base.
          const args = Object.fromEntries(noms.map((nom) => [nom, null]));
          refuse(await essayer(monde, role, fonction, args), `${fonction} (${role})`, "refuge_reserve");
        }
      }
    }],

    ["Écriture directe : refusée sur les cinq tables, avec et sans compte", async () => {
      for (const role of [null, "ordinaire"]) {
        for (const table of TABLES) {
          for (const geste of ["insert", "update", "delete"]) {
            refuse(await monde.ecrire(role, table, { geste, ...CIBLES[table] }), `${geste} ${table} (${role ?? "sans compte"})`);
          }
        }
      }
    }],

    ["Gardien : publie, confirme, retire, et ne peut pas déclarer sur l'autre refuge", async () => {
      const eau = await declarer("gardien", ICI, "eau", "oui");
      verifier(eau.etat === "publiee", "la déclaration devrait être publiée");
      verifier((await publiques(monde)).some((d) => d.champ === "eau" && d.structure === ICI && d.role === "gardien"), "absente de la lecture publique");
      await faire(monde, "gardien", "refuge_confirmer", { p_declaration: eau.id });
      noter("declaration_confirmee", eau.id);
      const texte = await declarer("gardien", ICI, "information", "Texte fictif pour les essais");
      await faire(monde, "gardien", "refuge_retirer_declaration", { p_declaration: texte.id });
      noter("declaration_retiree", texte.id);
      verifier(!(await publiques(monde)).some((d) => d.champ === "information"), "la déclaration retirée reste publique");
      refuse(await essayer(monde, "gardien", "refuge_declarer", declaration(AILLEURS, "eau", "oui")), "autre refuge", "refuge_non_habilite");
    }],

    ["Gestionnaire : déclare sur les deux refuges", async () => {
      for (const refuge of REFUGES) await declarer("gestionnaire", refuge, "gardiennage", "garde");
      const lues = (await publiques(monde)).filter((d) => d.champ === "gardiennage");
      verifier(new Set(lues.map((d) => d.structure)).size === 2, "une déclaration publique par refuge attendue");
    }],

    ["Contributeur : propose, l'administrateur accepte une proposition et en refuse une autre", async () => {
      const matelas = await declarer("contributeur", ICI, "matelas", "oui");
      const douche = await declarer("contributeur", ICI, "douche", "oui");
      verifier(matelas.etat === "en_attente" && douche.etat === "en_attente", "les propositions devraient attendre");
      verifier(!(await publiques(monde)).some((d) => ["matelas", "douche"].includes(d.champ)), "proposition publique avant décision");
      await decider(matelas.id, true);
      await decider(douche.id, false);
      const champs = (await publiques(monde)).map((d) => d.champ);
      verifier(champs.includes("matelas") && !champs.includes("douche"), "seule la proposition acceptée devrait être publique");
    }],

    ["Contributeur : ne décide ni ne confirme sa proposition, et ne retire pas la déclaration d'un autre", async () => {
      const proposition = await declarer("contributeur", ICI, "fauteuil", "oui");
      refuse(await essayer(monde, "contributeur", "refuge_admin_decider", { p_declaration: proposition.id, p_accepter: true, p_motif: null }),
        "décider sa proposition", "refuge_reserve");
      refuse(await essayer(monde, "contributeur", "refuge_confirmer", { p_declaration: proposition.id }),
        "confirmer sa proposition", "refuge_non_habilite");
      const publiee = await declarer("gardien", ICI, "repas", "oui");
      refuse(await essayer(monde, "contributeur", "refuge_retirer_declaration", { p_declaration: publiee.id }),
        "retirer la déclaration d'un autre", "refuge_non_habilite");
    }],

    ["Gardien : ne confirme ni ne retire une déclaration d'un autre refuge", async () => {
      const ailleurs = await declarer("gestionnaire", AILLEURS, "eau", "oui");
      for (const fonction of ["refuge_confirmer", "refuge_retirer_declaration"]) {
        refuse(await essayer(monde, "gardien", fonction, { p_declaration: ailleurs.id }), fonction, "refuge_non_habilite");
      }
    }],

    ["Habilitation retirée : l'accès est coupé au geste suivant", async () => {
      const [habilitation] = await accorder("second-gardien", "gardien", [ICI]);
      await declarer("second-gardien", ICI, "electricite", "oui");
      await retirer(habilitation.id);
      refuse(await essayer(monde, "second-gardien", "refuge_declarer", declaration(ICI, "electricite", "non")), "déclaration", "refuge_non_habilite");
      refuse(await essayer(monde, "second-gardien", "refuge_mes_declarations", { p_structure: ICI }), "lecture du refuge", "refuge_non_habilite");
      verifier((await faire(monde, "second-gardien", "refuge_mon_espace")).habilitations.length === 0, "l'espace devrait être vide");
    }],

    ["Période passée : refusée à la déclaration, et les déclarations publiques sont datées", async (notes) => {
      notes.push("Non éprouvé ici : une période terminée sort de la lecture publique (voir les tests PGlite du réseau).");
      refuse(await essayer(monde, "gardien", "refuge_declarer", declaration(ICI, "toilettes", "oui", jour(-1), jour(-1))),
        "période terminée", "periode_invalide");
      for (const d of await publiques(monde)) {
        verifier(d.declare_le && d.confirme_le && d.validite_jours > 0, "date de déclaration ou durée de validité absente");
      }
    }],

    ["Écritures simultanées : deux comptes, même champ, même refuge", async (notes) => {
      notes.push(maniere(monde));
      for (let tour = 0; tour < 5; tour += 1) {
        const [a, b] = await ensemble(monde, tour,
          () => declarer("gardien", ICI, "ouverture", "ouvert"),
          () => declarer("gestionnaire", ICI, "ouverture", "ferme"));
        const enCours = await publiees(monde, "ouverture");
        verifier(enCours.length === 1 && [a.id, b.id].includes(enCours[0].id), `tour ${tour + 1} : ${enCours.length} valeurs en cours`);
        const [premier, second] = enCours[0].id === a.id ? [b, a] : [a, b];
        const lignes = await faire(monde, "administrateur", "refuge_admin_journal", { p_structure: ICI, p_avant: null });
        verifier(lignes.some((l) => l.action === "declaration_remplacee" && l.detail.declaration === premier.id && l.detail.par === second.id),
          `tour ${tour + 1} : le remplacement manque au journal`);
        notes.push(`tour ${tour + 1} : ${premier === a ? "gardien" : "gestionnaire"} passé en premier, puis remplacé`);
      }
    }],

    ["Écritures simultanées : déclaration et retrait de l'habilitation de son auteur", async (notes) => {
      notes.push(maniere(monde));
      const auteur = monde.adresse("second-gardien").toLowerCase();
      for (let tour = 0; tour < 3; tour += 1) {
        const [habilitation] = await accorder("second-gardien", "gardien", [ICI]);
        const [envoi] = await ensemble(monde, tour,
          () => essayer(monde, "second-gardien", "refuge_declarer", declaration(ICI, "toilettes", "oui")),
          () => retirer(habilitation.id));
        if (envoi.erreur) {
          refuse(envoi, `tour ${tour + 1}`, "refuge_non_habilite");
          notes.push(`tour ${tour + 1} : retrait passé en premier, déclaration refusée (refuge_non_habilite)`);
        } else {
          noter("declaration_ajoutee", envoi.data.id);
          noter("declaration_retiree", envoi.data.id);
          notes.push(`tour ${tour + 1} : déclaration passée en premier, puis retirée avec l'habilitation`);
        }
        const toutes = await faire(monde, "administrateur", "refuge_admin_declarations", { p_filtre: "toutes" });
        verifier(!toutes.some((d) => d.structure === ICI && d.adresse?.toLowerCase() === auteur && ["publiee", "en_attente"].includes(d.etat)),
          `tour ${tour + 1} : une déclaration de l'auteur retiré reste publiée ou en attente`);
      }
    }],

    ["Écritures simultanées : déclaration et décision de l'administrateur sur le même champ", async (notes) => {
      notes.push(maniere(monde));
      for (let tour = 0; tour < 3; tour += 1) {
        const proposition = await declarer("contributeur", ICI, "chauffage", "oui");
        const [envoi, decision] = await ensemble(monde, tour,
          () => declarer("gardien", ICI, "chauffage", "non"),
          () => essayer(monde, "administrateur", "refuge_admin_decider", { p_declaration: proposition.id, p_accepter: true, p_motif: null }));
        const enCours = await publiees(monde, "chauffage");
        verifier(enCours.length === 1 && enCours[0].id === envoi.id, `tour ${tour + 1} : seule la déclaration du gardien devrait être en cours`);
        if (decision.erreur) {
          refuse(decision, `tour ${tour + 1}`, "plus_recente");
          notes.push(`tour ${tour + 1} : déclaration passée en premier, décision refusée (plus_recente)`);
          await decider(proposition.id, false);
        } else {
          noter("declaration_acceptee", proposition.id);
          notes.push(`tour ${tour + 1} : décision passée en premier, puis proposition remplacée`);
        }
      }
    }],

    ["Demande de rattachement : envoyée, vue, annulée, refusée avec un motif ; fermée aux autres comptes", async () => {
      const annulee = await demander("gardien", AILLEURS, MESSAGE);
      verifier((await mienne("gardien", annulee))?.etat === "en_attente", "la demande devrait être en attente");
      refuse(await essayer(monde, "gardien", "refuge_demander", { p_structure: AILLEURS, p_role: "gestionnaire", p_message: null }),
        "deuxième demande", "demande_en_cours");
      verifier(!(await mienne("ordinaire", annulee)), "la demande d'un autre compte est visible");
      refuse(await essayer(monde, "ordinaire", "refuge_annuler_demande", { p_demande: annulee }), "annuler la demande d'un autre", "demande_introuvable");
      refuse(await essayer(monde, "ordinaire", "refuge_admin_traiter_demande", traitement(annulee, true)),
        "traiter la demande d'un autre", "refuge_reserve");
      await faire(monde, "gardien", "refuge_annuler_demande", { p_demande: annulee });
      noter("demande_annulee", annulee);
      verifier((await mienne("gardien", annulee))?.etat === "annulee", "la demande devrait être annulée");

      const refusee = await demander("second-gardien", AILLEURS, MESSAGE);
      const recue = (await demandesEnAttente(monde)).find((d) => d.id === refusee);
      verifier(recue?.message === MESSAGE && recue.adresse.toLowerCase() === monde.adresse("second-gardien").toLowerCase(),
        "l'administrateur devrait lire l'adresse et le message");
      await traiter(refusee, false, "Refus fictif pour les essais");
      const reponse = await mienne("second-gardien", refusee);
      verifier(reponse?.etat === "refusee" && reponse.motif === "Refus fictif pour les essais", "le refus et son motif devraient être lus");
      refuse(await essayer(monde, "administrateur", "refuge_admin_traiter_demande", traitement(refusee, true)),
        "traiter deux fois", "demande_introuvable");
    }],

    ["Demande de rattachement : acceptée, le compte déclare, sans publication directe", async () => {
      const demande = await demander("ordinaire", AILLEURS);
      await traiter(demande, true);
      const { habilitations: siennes } = await faire(monde, "ordinaire", "refuge_mon_espace");
      verifier(siennes.length === 1 && siennes[0].structure === AILLEURS && siennes[0].role === "gardien", "habilitation absente");
      noter("habilitation_accordee", siennes[0].id);
      const declaree = await declarer("ordinaire", AILLEURS, "repas", "oui");
      verifier(declaree.etat === "en_attente", "la déclaration devrait attendre une validation");
      refuse(await essayer(monde, "ordinaire", "refuge_demander", { p_structure: AILLEURS, p_role: "gardien", p_message: null }),
        "demander un rôle déjà tenu", "deja_habilite");
      await retirer(siennes[0].id);
    }],

    ["Journal : chaque écriture y a sa ligne, sans adresse e-mail ni message", async (notes) => {
      const lignes = await journalDepuis(monde, repere);
      for (const { action, cle } of ecritures) {
        verifier(lignes.some((l) => l.action === action && (l.detail?.declaration ?? l.detail?.habilitation ?? l.detail?.demande) === cle), `ligne « ${action} » absente`);
      }
      for (const { action, structure, champ, valeur, detail } of lignes) {
        const ligne = JSON.stringify({ action, structure, champ, valeur, detail });
        verifier(!ligne.includes("@"), `une ligne « ${action} » porte un « @ »`);
        verifier(!ligne.includes(MESSAGE), `une ligne « ${action} » porte le message d'une demande`);
      }
      notes.push(`${ecritures.length} écritures retrouvées au journal`);
    }],
  ];
}

/**
 * Remet les refuges fictifs à vide, joue chaque essai et rend son résultat.
 * @returns {Promise<{ nom: string, reussi: boolean, raison?: string, notes: string[], frequence?: boolean }[]>}
 */
export async function jouer(monde) {
  await menage(monde);
  const [derniere] = await faire(monde, "administrateur", "refuge_admin_journal", { p_structure: null, p_avant: null });
  const resultats = [];
  for (const [nom, essai] of essais(monde, derniere?.id ?? 0)) {
    const notes = [];
    try {
      await essai(notes);
      resultats.push({ nom, reussi: true, notes });
    } catch (erreur) {
      resultats.push({ nom, reussi: false, raison: erreur.message, notes, frequence: erreur instanceof Frequence });
      if (erreur instanceof Frequence) break;
    }
  }
  return resultats;
}

/** Qui reste habilité, et sur quoi, après `installer`. */
export const GARDES = [
  ["contributeur", "contributeur", [ICI]],
  ["gardien", "gardien", [ICI]],
  ["second-gardien", "gardien", [ICI]],
  ["gestionnaire", "gestionnaire", REFUGES],
];

/**
 * Pour l'essai sur téléphone : repart de refuges fictifs vides, habilite, pose deux déclarations et une demande
 * d'exemple. Rend `false` si la limite de demandes sur 24 heures empêche la demande.
 */
export async function installer(monde) {
  await menage(monde);
  const { accorder, declarer, demander } = outils(monde);
  for (const [role, sorte, structures] of GARDES) await accorder(role, sorte, structures);
  await declarer("gardien", ICI, "eau", "oui");
  await declarer("contributeur", ICI, "matelas", "oui");
  try {
    await demander("ordinaire", ICI, MESSAGE);
  } catch (erreur) {
    if (!erreur.message.includes("trop_de_demandes")) throw erreur;
    return false;
  }
  return true;
}
