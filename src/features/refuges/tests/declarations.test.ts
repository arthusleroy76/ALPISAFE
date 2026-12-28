import { describe, expect, it } from "vitest";
import {
  checkDraft,
  conflicts,
  declarationOutcome,
  declaredToday,
  isRestrictive,
  readDeclarations,
  readOwnDeclarations,
  upcoming,
  type Declaration,
} from "@/features/refuges/logique/declarations";

// Déclarations fictives sur un refuge fictif.
const TODAY = "2027-01-15";
const declaration = (over: Partial<Declaration> = {}): Declaration => ({
  structure: "r000000000001", field: "ouverture", value: "ouvert", role: "gardien",
  start: "2027-01-10", end: null, declaredOn: "2027-01-10", confirmedOn: "2027-01-10", validDays: 14, ...over,
});

describe("déclaration qui vaut aujourd'hui", () => {
  it("dit « actuel » tant que la durée n'est pas passée, à partir de la confirmation", () => {
    expect(declaredToday([declaration()], TODAY)).toEqual([{ field: "ouverture", status: "actuel", declarations: [declaration()] }]);
    const old = declaration({ start: "2027-01-14", declaredOn: "2026-11-01", confirmedOn: "2026-12-31" });
    expect(declaredToday([old], TODAY)[0].status).toBe("a-actualiser");
    expect(declaredToday([declaration({ confirmedOn: "2027-01-01" })], TODAY)[0].status).toBe("actuel");
  });

  it("ne dit jamais « actuel » d'une déclaration périmée, ni au-delà de la durée du champ", () => {
    // Présence confirmée hier soir : elle vaut encore ce matin.
    const yesterday = declaration({ field: "presence", value: "present", confirmedOn: "2027-01-14", validDays: 1 });
    expect(declaredToday([yesterday], TODAY)[0].status).toBe("actuel");
    const presence = { ...yesterday, confirmedOn: "2027-01-13" };
    expect(declaredToday([presence], TODAY)[0].status).toBe("a-actualiser");
    expect(declaredToday([{ ...presence, validDays: 365 }], TODAY)[0].status).toBe("a-actualiser");
  });

  it("garde une fermeture datée périmée comme annoncée, jamais « à actualiser »", () => {
    const closed = declaration({ value: "ferme", start: "2027-01-01", end: "2027-01-31", declaredOn: "2026-11-12", confirmedOn: "2026-11-12" });
    expect(declaredToday([closed], TODAY)).toEqual([{ field: "ouverture", status: "annonce", declarations: [closed] }]);
  });

  it("fait primer la fermeture datée sur une valeur contraire déclarée après", () => {
    const closed = declaration({ value: "ferme", start: "2027-01-01", end: "2027-01-31", declaredOn: "2026-10-01", confirmedOn: "2026-10-01" });
    const open = declaration({ declaredOn: "2027-01-14", confirmedOn: "2027-01-14" });
    expect(declaredToday([open, closed], TODAY)[0].declarations).toEqual([closed]);
    expect(declaredToday([open, closed], "2027-02-01")[0].declarations).toEqual([open]);
  });

  it("fait primer une valeur restrictive sans fin sur une valeur contraire commencée avant elle", () => {
    const unguarded = declaration({ field: "gardiennage", value: "non-garde", start: "2027-01-05", declaredOn: "2026-12-01", confirmedOn: "2026-12-01" });
    const guarded = declaration({ field: "gardiennage", value: "garde", start: "2027-01-04", declaredOn: "2027-01-15", confirmedOn: "2027-01-15" });
    expect(declaredToday([guarded, unguarded], TODAY)[0].declarations).toEqual([unguarded]);
    expect(declaredToday([guarded, unguarded], "2027-01-04")[0].declarations).toEqual([guarded]);
    const later = { ...guarded, start: "2027-01-05" };
    expect(declaredToday([later, unguarded], TODAY)[0].declarations).toEqual([later]);
  });

  it("sinon suit la dernière déclarée, pas la dernière confirmée ; à jour égal, la première reçue", () => {
    const first = declaration({ value: "ferme", declaredOn: "2027-01-10", confirmedOn: "2027-01-15", start: "2027-01-09" });
    const second = declaration({ declaredOn: "2027-01-12", confirmedOn: "2027-01-12" });
    expect(declaredToday([first, second], TODAY)[0].declarations).toEqual([second]);
    const sameDay = declaration({ value: "ferme", declaredOn: "2027-01-12", start: "2027-01-11" });
    expect(declaredToday([sameDay, second], TODAY)[0].declarations).toEqual([sameDay]);
  });

  it("ne cache aucune valeur restrictive en cours derrière la dernière déclarée", () => {
    const long = declaration({ value: "ferme", start: "2027-01-01", end: "2027-01-31", declaredOn: "2026-12-01", confirmedOn: "2026-12-01" });
    const short = declaration({ value: "ferme", start: "2027-01-14", end: "2027-01-16", declaredOn: "2027-01-12", confirmedOn: "2027-01-12" });
    expect(declaredToday([short, long], TODAY)).toEqual([
      { field: "ouverture", status: "actuel", declarations: [short] },
      { field: "ouverture", status: "annonce", declarations: [long] },
    ]);
    const lasting = declaration({ field: "acces", value: "restreint", start: "2027-01-02", declaredOn: "2027-01-02", confirmedOn: "2027-01-14" });
    const dated = declaration({ field: "acces", value: "perturbe", start: "2027-01-14", end: "2027-01-16", declaredOn: "2027-01-13", confirmedOn: "2027-01-13" });
    expect(declaredToday([dated, lasting], TODAY).flatMap((group) => group.declarations)).toEqual([dated, lasting]);
    // Une valeur non restrictive masquée par une fermeture reste masquée.
    expect(declaredToday([declaration({ declaredOn: "2027-01-14" }), short, long], TODAY).flatMap((group) => group.declarations)).toEqual([short, long]);
    // Une fermeture sans fin, levée par une réouverture commencée et déclarée après elle, ne revient pas.
    const closedSince = declaration({ value: "ferme", start: "2027-01-02", declaredOn: "2027-01-02", confirmedOn: "2027-01-02" });
    const reopened = declaration({ start: "2027-01-10", end: "2027-01-20", declaredOn: "2027-01-09", confirmedOn: "2027-01-09" });
    expect(declaredToday([short, reopened, closedSince], TODAY).flatMap((group) => group.declarations)).toEqual([short]);
    // Annoncée avant la fermeture sans fin, la même réouverture ne la lève pas.
    const planned = { ...reopened, declaredOn: "2027-01-01", confirmedOn: "2027-01-01" };
    expect(declaredToday([short, closedSince, planned], TODAY).flatMap((group) => group.declarations)).toEqual([short, closedSince]);
  });

  it("ne ressort pas une restriction sans fin déjà levée, même en tête", () => {
    const access = (over: Partial<Declaration>) => declaration({ field: "acces", ...over });
    const restricted = access({ value: "restreint", start: "2027-01-14", declaredOn: "2027-01-01", confirmedOn: "2027-01-14" });
    const disrupted = access({ value: "perturbe", start: "2027-01-02", declaredOn: "2027-01-02", confirmedOn: "2027-01-14" });
    const normal = access({ value: "normal", start: "2027-01-05", declaredOn: "2027-01-03", confirmedOn: "2027-01-14" });
    const shown = (today: string) => declaredToday([normal, disrupted, restricted], today).flatMap((group) => group.declarations);
    expect(shown("2027-01-04")).toEqual([disrupted]);
    expect(shown("2027-01-06")).toEqual([normal]);
    expect(shown(TODAY)).toEqual([restricted]);
  });

  it("montre toutes les restrictions et informations du jour, les périmées à part", () => {
    const fresh = declaration({ field: "information", value: "Eau coupée.", validDays: 7, confirmedOn: "2027-01-12" });
    const stale = declaration({ field: "information", value: "Passerelle retirée.", validDays: 7, confirmedOn: "2027-01-01" });
    const other = declaration({ field: "information", value: "Bois rentré.", validDays: 7, confirmedOn: "2027-01-14" });
    expect(declaredToday([fresh, stale, other], TODAY)).toEqual([
      { field: "information", status: "actuel", declarations: [fresh, other] },
      { field: "information", status: "a-actualiser", declarations: [stale] },
    ]);
  });

  it("ne déduit aucun champ d'un autre et ignore le passé, l'à venir et le non publié", () => {
    const closed = declaration({ value: "ferme", end: "2027-01-31" });
    expect(declaredToday([closed], TODAY).map((d) => d.field)).toEqual(["ouverture"]);
    expect(declaredToday([declaration({ end: "2027-01-14" }), declaration({ start: "2027-01-16" })], TODAY)).toEqual([]);
    expect(declaredToday([{ ...declaration(), state: "en_attente" } as Declaration], TODAY)).toEqual([]);
  });

  it("liste l'à venir par date de début", () => {
    const march = declaration({ start: "2027-03-01" });
    const february = declaration({ start: "2027-02-01" });
    expect(upcoming([march, declaration(), february], TODAY)).toEqual([february, march]);
  });
});

describe("restrictif, chevauchements, brouillon", () => {
  it("juge les valeurs restrictives", () => {
    expect(isRestrictive("eau", "non")).toBe(true);
    expect(isRestrictive("douche", "non")).toBe(false);
    expect(isRestrictive("restrictions", "Accès interdit.")).toBe(true);
    expect(isRestrictive("ouverture", "ouvert")).toBe(false);
  });

  it("signale les fermetures datées qui chevauchent la nouvelle valeur", () => {
    const closed = declaration({ value: "ferme", start: "2027-02-01", end: "2027-02-28" });
    const open = declaration({ start: "2027-02-01", end: "2027-02-28" });
    const draft = { field: "ouverture" as const, value: "ouvert", start: "2027-02-28", end: null };
    expect(conflicts([closed, open], draft)).toEqual([closed]);
    expect(conflicts([closed], { ...draft, start: "2027-03-01" })).toEqual([]);
    expect(conflicts([closed], { ...draft, start: "2027-01-01", end: "2027-01-31" })).toEqual([]);
    expect(conflicts([closed], { ...draft, field: "acces", value: "normal" })).toEqual([]);
  });

  it("contrôle un brouillon comme la base", () => {
    const draft = { field: "ouverture" as const, value: "ouvert", start: TODAY, end: null };
    expect(checkDraft(draft, TODAY)).toBeNull();
    expect(checkDraft({ ...draft, value: "inconnu" }, TODAY)).toBe("valeur");
    expect(checkDraft({ ...draft, start: "2027-01-13" }, TODAY)).toBe("periode");
    expect(checkDraft({ ...draft, start: "2027-01-14", end: "2027-01-14" }, TODAY)).toBe("periode");
    expect(checkDraft({ ...draft, end: "2028-07-19" }, TODAY)).toBe("periode");
    expect(checkDraft({ ...draft, end: "2028-07-18" }, TODAY)).toBeNull();
    expect(checkDraft({ ...draft, start: "2027-02-30" }, TODAY)).toBe("periode");
    expect(checkDraft({ ...draft, validDays: 15 }, TODAY)).toBe("validite");
    expect(checkDraft({ ...draft, field: "potable" as never }, TODAY)).toBe("champ");
  });
});

describe("lecture et erreurs", () => {
  const row = { structure: "r000000000001", champ: "eau", valeur: "oui", role: "gardien", debut: "2027-01-10", fin: null, declare_le: "2027-01-10", confirme_le: "2027-01-10", validite_jours: 14 };

  it("écarte une ligne mal formée sans perdre les autres", () => {
    const bad = [null, "x", {}, { ...row, champ: "potable" }, { ...row, valeur: "peut-etre" }, { ...row, role: "admin" },
      { ...row, debut: "10/01/2027" }, { ...row, fin: 3 }, { ...row, validite_jours: 0 }, { ...row, structure: "x" }];
    expect(readDeclarations([...bad, row])).toEqual([{
      structure: "r000000000001", field: "eau", value: "oui", role: "gardien",
      start: "2027-01-10", end: null, declaredOn: "2027-01-10", confirmedOn: "2027-01-10", validDays: 14,
    }]);
    expect(readDeclarations({ eau: "oui" })).toEqual([]);
  });

  it("demande un identifiant et un état pour ses propres déclarations", () => {
    expect(readOwnDeclarations([row])).toEqual([]);
    expect(readOwnDeclarations([{ ...row, id: "d1", etat: "en_attente", de_moi: true }])).toMatchObject([{ id: "d1", state: "en_attente", mine: true }]);
  });

  it("traduit les erreurs sans confondre une panne avec un refus", () => {
    expect(declarationOutcome(null)).toBe("ok");
    expect(declarationOutcome({ code: "42501", message: "refuge_non_habilite" })).toBe("non-habilite");
    expect(declarationOutcome({ code: "42501", message: "refuge_reserve" })).toBe("reserve");
    expect(declarationOutcome({ code: "42501", message: "permission denied for function refuge_declarer" })).toBe("non-connecte");
    expect(declarationOutcome({ code: "PGRST301" })).toBe("non-connecte");
    expect(declarationOutcome({ code: "P0001", message: "refuge_frequence" })).toBe("frequence");
    expect(declarationOutcome({ code: "P0001", message: "refuge_trop" })).toBe("trop");
    expect(declarationOutcome({ code: "22023", message: "periode_invalide" })).toBe("periode");
    expect(declarationOutcome({ code: "P0001", message: "plus_recente" })).toBe("plus-recente");
    expect(declarationOutcome({ code: "23505", message: "duplicate key value violates unique constraint" })).toBe("concurrence");
    expect(declarationOutcome({ message: "Failed to fetch" })).toBe("panne");
    expect(declarationOutcome({ code: "P0001", message: "demande_en_cours" })).toBe("demande-en-cours");
    expect(declarationOutcome({ code: "P0001", message: "deja_habilite" })).toBe("deja-habilite");
    expect(declarationOutcome({ code: "P0001", message: "trop_de_demandes" })).toBe("trop-demandes");
    expect(declarationOutcome({ code: "P0001", message: "demande_introuvable" })).toBe("demande-introuvable");
  });
});
