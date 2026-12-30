/** Bulletins CAAML v6 d'AINEVA et de Lauegi (CC BY 4.0, pages « Open Data » lues le 27/12/2026). */
export const OFFICIAL_AINEVA = "https://bollettini.aineva.it";
export const OFFICIAL_ARAN = "https://lauegi.report";
export const ARAN_SERVICE = "Lauegi, Conselh Generau d’Aran";

/** Les six régions publiées par AINEVA ; `producer` : l'administration propriétaire de ses données, à citer. */
export const AINEVA_REGIONS = {
  "IT-21": { area: "Piémont", producer: "ARPA Piemonte" },
  "IT-23": { area: "Vallée d’Aoste", producer: "Regione Autonoma Valle d’Aosta" },
  "IT-25": { area: "Lombardie", producer: "ARPA Lombardia" },
  "IT-34": { area: "Vénétie", producer: "ARPA Veneto" },
  "IT-36": { area: "Frioul-Vénétie Julienne", producer: "Protezione Civile FVG" },
  "IT-57": { area: "Marches", producer: "Protezione Civile Marche" },
} as const;

export type AinevaRegion = keyof typeof AINEVA_REGIONS;
export const AINEVA_REGION_IDS = Object.keys(AINEVA_REGIONS) as AinevaRegion[];
export const isAinevaRegion = (value: unknown): value is AinevaRegion => typeof value === "string" && Object.hasOwn(AINEVA_REGIONS, value);

/** Le nom d'une source avec son attribution, là où elle n'a pas de pied de bulletin (suivi, croisement). */
export const ainevaSourceName = (region: AinevaRegion) => `AINEVA (${AINEVA_REGIONS[region].producer}, CC BY 4.0)`;
export const ARAN_SOURCE_NAME = `Val d’Aran (${ARAN_SERVICE}, CC BY 4.0)`;
