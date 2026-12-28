/** Une structure du catalogue : ce qui existe et où. Ce qui est dit d'elle est dans ses `claims`. */
import type { Claim, ClaimField } from "./claims";

/** La nature du lieu. « Gardé » n'en est pas une : c'est un état. */
export type Category = "refuge" | "cabane" | "abri" | "bivouac" | "autre";

export type SourceId = "osm" | "refuges.info";

export type Reference = {
  source: SourceId; ref: string; url: string | null;
  /** Jour de la dernière modification de la fiche chez la source, `null` si inconnu. */
  sourceDate: string | null;
  collectedOn: string;
};

export type OtherName = { lang: string | null; name: string };

/** Une valeur que la source a remplacée d'un import au suivant. */
export type Change = {
  field: ClaimField; source: "osm";
  /** Valeurs triées, telles qu'écrites dans les informations. */
  from: string[]; to: string[];
  /** Dates de modification de la source avant et après : le changement a eu lieu entre les deux. */
  after: string | null; by: string;
};

export type Structure = {
  id: string; name: string | null; otherNames: OtherName[]; category: Category;
  lat: number; lng: number; altitude: number | null;
  countries: string[]; region: string | null; massif: string | null;
  references: Reference[]; claims: Claim[];
  /** Jour du premier import où la source ne l'a plus donnée : elle reste, marquée. */
  missingSince: string | null;
  /** Absent tant que la source n'a rien remplacé. */
  history?: Change[];
};
