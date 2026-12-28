"use client";

/**
 * Appels des fonctions SQL du réseau gardiens, un par fonction, depuis le navigateur. Réseau éteint : rien n'est
 * demandé et la bibliothèque Supabase n'est pas chargée.
 */
import {
  declarationOutcome,
  readAdminDeclarations,
  readDeclarations,
  readOwnDeclarations,
  ROLES,
  type AdminDeclaration,
  type Declaration,
  type DeclarationOutcome,
  type DeclaredField,
  type Draft,
  type OwnDeclaration,
  type Role,
} from "@/features/refuges/logique/declarations";
import { providers } from "@/shared/providers";
import { loadSupabaseBrowserClient } from "@/shared/supabase/supabase-browser-lazy";
import { isDay, object } from "@/shared/validation/read";

async function call(name: string, args?: Record<string, unknown>): Promise<{ outcome: DeclarationOutcome; data: unknown }> {
  const supabase = providers.guardians.enabled ? await loadSupabaseBrowserClient() : null;
  if (!supabase) return { outcome: "panne", data: null };
  const { data, error } = await supabase.rpc(name, args);
  return { outcome: declarationOutcome(error), data: error ? null : data };
}

const rows = (data: unknown): Record<string, unknown>[] => (Array.isArray(data) ? data.map(object) : []);
const text = (value: unknown) => (typeof value === "string" ? value : null);

/** La lecture publique prend 5 identifiants au plus. */
export const READABLE_AT_ONCE = 5;

/** Sans compte : déclarations publiées en cours et à venir de 5 refuges au plus. */
export async function publicDeclarations(structures: string[]): Promise<{ outcome: DeclarationOutcome; declarations: Declaration[] }> {
  if (!providers.guardians.enabled || structures.length === 0) return { outcome: "ok", declarations: [] };
  const { outcome, data } = await call("refuge_declarations_publiques", { p_structures: structures });
  return { outcome, declarations: readDeclarations(data) };
}

/**
 * Tout ce que publient les identifiants d'une même fiche. Jusqu'à 5, un seul appel les rend ensemble, de la dernière
 * déclarée à la première ; au-delà, l'ordre ne se compare plus d'un appel à l'autre.
 */
export async function sheetDeclarations(ids: string[]): Promise<{ outcome: DeclarationOutcome; declarations: Declaration[] }> {
  const chunks = Array.from({ length: Math.ceil(ids.length / READABLE_AT_ONCE) }, (_, i) => ids.slice(i * READABLE_AT_ONCE, (i + 1) * READABLE_AT_ONCE));
  const answers = await Promise.all(chunks.map(publicDeclarations));
  return { outcome: answers.find((answer) => answer.outcome !== "ok")?.outcome ?? "ok", declarations: answers.flatMap((answer) => answer.declarations) };
}

export type Habilitation = { id: string; structure: string; role: Role; directPublication: boolean; expiresOn: string | null };

const readHabilitation = (row: Record<string, unknown>): Habilitation[] => {
  const role = ROLES.find((known) => known === row.role);
  return typeof row.id === "string" && typeof row.structure === "string" && role
    ? [{ id: row.id, structure: row.structure, role, directPublication: row.publication_directe === true, expiresOn: text(row.expire_le) }]
    : [];
};

export async function guardianSpace(): Promise<{ outcome: DeclarationOutcome; admin: boolean; habilitations: Habilitation[] }> {
  const { outcome, data } = await call("refuge_mon_espace");
  const space = object(data);
  return { outcome, admin: space.administrateur === true, habilitations: rows(space.habilitations).flatMap(readHabilitation) };
}

export async function ownDeclarations(structure: string): Promise<{ outcome: DeclarationOutcome; declarations: OwnDeclaration[] }> {
  const { outcome, data } = await call("refuge_mes_declarations", { p_structure: structure });
  return { outcome, declarations: readOwnDeclarations(data) };
}

export async function declare(structure: string, draft: Draft): Promise<{ outcome: DeclarationOutcome; pending: boolean }> {
  const { outcome, data } = await call("refuge_declarer", {
    p_structure: structure, p_champ: draft.field, p_valeur: draft.value, p_debut: draft.start, p_fin: draft.end, p_validite: draft.validDays ?? null,
  });
  return { outcome, pending: object(data).etat === "en_attente" };
}

export async function confirmDeclaration(id: string): Promise<DeclarationOutcome> {
  return (await call("refuge_confirmer", { p_declaration: id })).outcome;
}

export async function withdrawDeclaration(id: string): Promise<DeclarationOutcome> {
  return (await call("refuge_retirer_declaration", { p_declaration: id })).outcome;
}

export type HabilitationRequest = { email: string; role: Role; structures: string[]; directPublication?: boolean; expiresOn?: string | null };

export async function grantHabilitations(request: HabilitationRequest): Promise<DeclarationOutcome> {
  return (await call("refuge_admin_accorder", {
    p_email: request.email, p_role: request.role, p_structures: request.structures,
    p_publication_directe: request.directPublication ?? null, p_expire_le: request.expiresOn ?? null,
  })).outcome;
}

export async function revokeHabilitation(id: string, withdrawPublished: boolean): Promise<DeclarationOutcome> {
  return (await call("refuge_admin_retirer", { p_habilitation: id, p_retirer_declarations: withdrawPublished })).outcome;
}

export type AdminHabilitation = Habilitation & { email: string | null; grantedOn: string | null };

export async function allHabilitations(): Promise<{ outcome: DeclarationOutcome; habilitations: AdminHabilitation[] }> {
  const { outcome, data } = await call("refuge_admin_habilitations");
  const habilitations = rows(data).flatMap((row) =>
    readHabilitation(row).map((habilitation) => ({ ...habilitation, email: text(row.adresse), grantedOn: text(row.accordee_le) })));
  return { outcome, habilitations };
}

export async function decideDeclaration(id: string, accept: boolean, reason?: string): Promise<DeclarationOutcome> {
  return (await call("refuge_admin_decider", { p_declaration: id, p_accepter: accept, p_motif: reason ?? null })).outcome;
}

export type AdminFilter = "en_attente" | "perimees" | "toutes";

export async function adminDeclarations(filter: AdminFilter): Promise<{ outcome: DeclarationOutcome; declarations: AdminDeclaration[] }> {
  const { outcome, data } = await call("refuge_admin_declarations", { p_filtre: filter });
  return { outcome, declarations: readAdminDeclarations(data) };
}

/** Les rôles qu'un compte peut demander ; « contributeur » ne se demande pas. */
export const REQUESTABLE_ROLES = ["gardien", "gestionnaire"] as const;
export type RequestableRole = (typeof REQUESTABLE_ROLES)[number];

const REQUEST_STATES = ["en_attente", "acceptee", "refusee", "annulee"] as const;
export type RequestState = (typeof REQUEST_STATES)[number];

export type AttachmentRequest = {
  id: string;
  structure: string;
  role: RequestableRole;
  state: RequestState;
  requestedOn: string;
  processedOn: string | null;
  reason: string | null;
};

const day = (value: unknown) => (isDay(value) ? value : null);

function readRequest(row: Record<string, unknown>) {
  const role = REQUESTABLE_ROLES.find((known) => known === row.role);
  const requestedOn = day(row.demandee_le);
  return typeof row.id === "string" && typeof row.structure === "string" && role && requestedOn
    ? { id: row.id, structure: row.structure, role, requestedOn }
    : null;
}

export async function requestAttachment(structure: string, role: RequestableRole, message: string | null): Promise<DeclarationOutcome> {
  return (await call("refuge_demander", { p_structure: structure, p_role: role, p_message: message })).outcome;
}

export async function ownRequests(): Promise<{ outcome: DeclarationOutcome; requests: AttachmentRequest[] }> {
  const { outcome, data } = await call("refuge_mes_demandes");
  const requests = rows(data).flatMap((row): AttachmentRequest[] => {
    const request = readRequest(row);
    const state = REQUEST_STATES.find((known) => known === row.etat);
    return request && state ? [{ ...request, state, processedOn: day(row.traitee_le), reason: text(row.motif) }] : [];
  });
  return { outcome, requests };
}

export async function cancelRequest(id: string): Promise<DeclarationOutcome> {
  return (await call("refuge_annuler_demande", { p_demande: id })).outcome;
}

export type AdminRequest = {
  id: string;
  email: string | null;
  structure: string;
  role: RequestableRole;
  /** Écrit par la personne, jamais vérifié. */
  message: string | null;
  requestedOn: string;
  /** Ce qu'elle a déjà sur ce refuge, et qu'une acceptation remplace en entier. */
  current: { role: Role; directPublication: boolean; expiresOn: string | null } | null;
};

export async function adminRequests(): Promise<{ outcome: DeclarationOutcome; requests: AdminRequest[] }> {
  const { outcome, data } = await call("refuge_admin_demandes");
  const requests = rows(data).flatMap((row): AdminRequest[] => {
    const request = readRequest(row);
    if (!request) return [];
    const role = ROLES.find((known) => known === row.role_actuel);
    const current = role ? { role, directPublication: row.publication_directe_actuelle === true, expiresOn: day(row.expire_le_actuel) } : null;
    return [{ ...request, email: text(row.adresse), message: text(row.message), current }];
  });
  return { outcome, requests };
}

export type RequestDecision = { directPublication?: boolean; expiresOn?: string | null; reason?: string };

export async function decideRequest(id: string, accept: boolean, decision: RequestDecision = {}): Promise<DeclarationOutcome> {
  return (await call("refuge_admin_traiter_demande", {
    p_demande: id, p_accepter: accept, p_publication_directe: decision.directPublication ?? false,
    p_expire_le: decision.expiresOn ?? null, p_motif: decision.reason || null,
  })).outcome;
}

export type JournalLine = {
  id: number;
  /** Horodatage complet. */
  at: string;
  action: string;
  structure: string;
  field: DeclaredField | null;
  value: string | null;
  reason: string | null;
  actorEmail: string | null;
  targetEmail: string | null;
};

/** 50 lignes, de la plus récente à la plus ancienne ; `before` : identifiant de la dernière ligne déjà lue. */
export async function adminJournal(structure: string | null, before: number | null): Promise<{ outcome: DeclarationOutcome; lines: JournalLine[] }> {
  const { outcome, data } = await call("refuge_admin_journal", { p_structure: structure, p_avant: before });
  const lines = rows(data).flatMap((row): JournalLine[] =>
    typeof row.id === "number" && typeof row.le === "string" && typeof row.action === "string" && typeof row.structure === "string"
      ? [{
          id: row.id, at: row.le, action: row.action, structure: row.structure,
          field: text(row.champ) as DeclaredField | null, value: text(row.valeur),
          reason: text(object(row.detail).motif),
          actorEmail: text(row.acteur_adresse), targetEmail: text(row.cible_adresse),
        }]
      : []);
  return { outcome, lines };
}
