/** Mots français des déclarations d'un refuge, communs à l'espace gardien et à l'administration. */
import type { DeclarationOutcome, DeclaredField, Role } from "@/features/refuges/logique/declarations";

const YES_NO = { oui: "Oui", non: "Non" };

/** Ce que chaque champ demande. « Ouvert » parle du bâtiment, jamais du chemin. */
export const declaredFields: Record<DeclaredField, { label: string; values: Record<string, string>; help?: string }> = {
  ouverture: {
    label: "Ouverture du refuge", values: { ouvert: "Bâtiment ouvert au public", ferme: "Refuge fermé" },
    help: "Le local accessible hors gardiennage se déclare à part.",
  },
  gardiennage: { label: "Gardiennage", values: { garde: "Période gardée", "non-garde": "Hors gardiennage, aucun gardien en poste" } },
  presence: { label: "Gardien sur place", values: { present: "Sur place", absent: "Absent" }, help: "À redire chaque jour." },
  espaceHiver: { label: "Local hors gardiennage (local d’hiver)", values: { disponible: "Accessible", indisponible: "Inaccessible" }, help: "Accessible ne promet pas une place." },
  acces: { label: "Accès", values: { normal: "Aucune restriction déclarée", restreint: "Restreint", perturbe: "Perturbé" } },
  reservation: { label: "Réservation", values: { obligatoire: "Obligatoire", conseillee: "Conseillée", "non-necessaire": "Non nécessaire" } },
  eau: { label: "Eau au refuge", values: { oui: "Eau disponible", non: "Pas d’eau" }, help: "Ne dit pas si elle est potable." },
  repas: { label: "Repas", values: YES_NO },
  douche: { label: "Douche", values: YES_NO },
  toilettes: { label: "Toilettes", values: YES_NO },
  chauffage: { label: "Poêle ou cheminée", values: YES_NO },
  electricite: { label: "Électricité", values: YES_NO },
  matelas: { label: "Matelas", values: YES_NO },
  fauteuil: { label: "Accès en fauteuil", values: YES_NO },
  capacite: { label: "Places", values: {} },
  capaciteHiver: { label: "Places hors gardiennage", values: {} },
  restrictions: { label: "Restriction", values: {}, help: "Décris le fait (passerelle retirée, eau coupée), sans juger les conditions." },
  information: { label: "Information exceptionnelle", values: {}, help: "Décris le fait, sans juger les conditions." },
};

export const declaredRoles: Record<Role, string> = { gestionnaire: "Gestionnaire", gardien: "Gardien", contributeur: "Contributeur" };

/** Une réponse de la base, dite à la personne. « ok » n'a pas de message ici : chaque écran dit ce qu'il a fait. */
export const declarationErrors: Record<Exclude<DeclarationOutcome, "ok">, string> = {
  panne: "La base n’a pas répondu. Vérifie ce qui est affiché avant de recommencer.",
  concurrence: "Une autre écriture est passée en même temps. Vérifie ce qui est affiché, puis recommence.",
  "non-connecte": "Ta session a expiré. Reconnecte-toi, puis recommence.",
  "non-habilite": "Tu n’as pas, ou plus, le droit de modifier ce refuge.",
  reserve: "Cette page est réservée à l’administration.",
  frequence: "Trop de modifications en une heure. Réessaie plus tard.",
  trop: "Trop de déclarations en cours pour ce champ. Retires-en une avant d’en ajouter.",
  champ: "Ce champ ne se déclare pas.",
  valeur: "Valeur refusée. Un texte fait 3 à 500 caractères, sans adresse e-mail, lien ni numéro de téléphone.",
  periode: "Dates refusées : le début au plus tôt hier, la fin après le début et dans 550 jours au plus.",
  validite: "Durée refusée : elle ne peut pas dépasser celle du champ.",
  refuse: "Demande refusée. Vérifie ce que tu as saisi.",
  close: "Cette déclaration a déjà été remplacée ou retirée.",
  introuvable: "Introuvable : l’habilitation ou la proposition n’est plus active.",
  "compte-introuvable": "Aucun compte confirmé à cette adresse. La personne doit d’abord créer le sien.",
  perimee: "La période est passée.",
  "plus-recente": "Une déclaration plus récente existe déjà pour ce champ.",
  "demande-en-cours": "Une demande est déjà en attente pour ce refuge.",
  "deja-habilite": "Ce compte a déjà ce rôle sur ce refuge.",
  "trop-demandes": "Trop de demandes : 5 en attente au plus, 10 sur 24 heures.",
  "demande-introuvable": "Cette demande n’est plus en attente.",
};

/** « 1er février 2027 » : l'année toujours, une période peut finir dans dix-huit mois. */
export const declaredDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(/^1 /, "1er ");

export const declaredPeriod = (start: string, end: string | null) =>
  end === null ? `À partir du ${declaredDay(start)}` : start === end ? `Le ${declaredDay(start)}` : `Du ${declaredDay(start)} au ${declaredDay(end)}`;

export const declaredValue = (field: DeclaredField, value: string) =>
  field === "capacite" || field === "capaciteHiver" ? `${value} place${Number(value) > 1 ? "s" : ""}` : declaredFields[field].values[value] ?? value;
