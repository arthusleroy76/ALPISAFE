/**
 * Ce que chaque participant déclare de son matériel d'avalanche. AlpiSafe ne contrôle rien : c'est une déclaration,
 * jamais un feu vert. Un état absent veut dire « non renseigné ».
 */
export const PIECES = [
  { id: "dva", label: "Contrôle du DVA effectué", short: "DVA", feminine: false },
  { id: "pelle", label: "Pelle emportée", short: "pelle", feminine: true },
  { id: "sonde", label: "Sonde emportée", short: "sonde", feminine: true },
] as const;
export type Piece = (typeof PIECES)[number]["id"];
export type State = "declare" | "non-fait";
export type Checks = Record<string, Partial<Record<Piece, State>>>;

const STATES: State[] = ["declare", "non-fait"];
const record = (value: unknown) => (value && typeof value === "object" ? value : {}) as Record<string, unknown>;

/** `null` efface. Rend le même objet quand rien ne change. */
export function setState(checks: Checks, name: string, piece: Piece, state: State | null): Checks {
  if ((checks[name]?.[piece] ?? null) === state) return checks;
  const others = Object.fromEntries(Object.entries(checks).filter(([other]) => other !== name));
  const kept = Object.entries(checks[name] ?? {}).filter(([other]) => other !== piece);
  const next = Object.fromEntries(state ? [...kept, [piece, state]] : kept);
  return Object.keys(next).length ? { ...others, [name]: next } : others;
}

/** Retire les personnes qui ne sont plus dans la liste. */
export function keepChecks(checks: Checks, participants: string[]): Checks {
  const names = Object.keys(checks);
  const kept = names.filter((name) => participants.includes(name));
  return kept.length === names.length ? checks : Object.fromEntries(kept.map((name) => [name, checks[name]]));
}

/** La personne sort du groupe avec ce qu'elle avait déclaré : réajouter son prénom repart de « non renseigné ». */
export function removePerson<T extends { participants: string[]; checks: Checks }>(details: T, name: string): T {
  const participants = details.participants.filter((other) => other !== name);
  return { ...details, participants, checks: keepChecks(details.checks, participants) };
}

/** Deux écrans ont écrit : pièce par pièce, ce que cet écran n'a pas changé vient du stockage. Une pièce effacée le reste. */
export function mergeChecks(base: Checks, mine: Checks, stored: Checks, participants: string[]): Checks {
  return participants.reduce<Checks>((merged, name) => PIECES.reduce((next, { id }) => {
    const here = mine[name]?.[id];
    return setState(next, name, id, (here === base[name]?.[id] ? stored[name]?.[id] : here) ?? null);
  }, merged), {});
}

export function readChecks(value: unknown, participants: string[]): Checks {
  const checks: Checks = {};
  for (const name of participants) {
    const entry = record(record(value)[name]);
    const states = PIECES.flatMap((piece) => {
      const state = STATES.find((s) => s === entry[piece.id]);
      return state ? [[piece.id, state] as const] : [];
    });
    if (states.length) checks[name] = Object.fromEntries(states);
  }
  return checks;
}

export function describeState(piece: (typeof PIECES)[number], state: State | undefined): string {
  const e = piece.feminine ? "e" : "";
  return state === "declare" ? `déclaré${e}` : state === "non-fait" ? `non fait${e}` : `non renseigné${e}`;
}

export const describeChecks = (checks: Checks[string] | undefined) =>
  PIECES.map((piece) => `${piece.short} : ${describeState(piece, checks?.[piece.id])}`).join(", ");

/** Combien de pièces la personne a renseignées : un compte de saisie, jamais un verdict. */
export function describeProgress(entry: Checks[string] | undefined): string {
  const set = PIECES.filter((piece) => entry?.[piece.id]).length;
  return `${set} sur ${PIECES.length} renseigné${set > 1 ? "s" : ""}`;
}
