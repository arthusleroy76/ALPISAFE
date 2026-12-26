/**
 * Numéro à composer en montagne, par pays : avis de `mountain-expert`, sources dans la conception
 * docs/superpowers/specs/2026-12-26-programme-a-partager-design.md (« Numéros et retard »).
 * Aucun pays n'est deviné : les dix sont montrés.
 */
export const NUMBERS_READ_ON = "2026-12-26";

export type Rescue = { country: string; number: string; exception?: { place: string; number: string }; sources: readonly string[] };

export const RESCUE: readonly Rescue[] = [
  { country: "France", number: "112", sources: ["https://www.service-public.gouv.fr/particuliers/vosdroits/F33954"] },
  { country: "Suisse", number: "1414", exception: { place: "Valais", number: "144" }, sources: ["https://www.rega.ch/en/about-us/contact/emergency-numbers"] },
  { country: "Italie", number: "112", exception: { place: "Vénétie", number: "118" }, sources: ["https://www.cnsas.it/richiesta-di-soccorso/", "https://www.cnsas.veneto.it/"] },
  { country: "Autriche", number: "140", exception: { place: "Vorarlberg", number: "144" }, sources: ["https://bergrettung.at/tipps/notruf-absetzen/"] },
  { country: "Allemagne", number: "112", sources: ["https://www.bayernportal.de/dokumente/leistung/67220935277"] },
  { country: "Slovénie", number: "112", sources: ["https://www.gov.si/teme/klic-na-112"] },
  { country: "Liechtenstein", number: "144", sources: ["https://www.bergrettung.li/"] },
  { country: "Monaco", number: "112", sources: ["https://pompiers.gouv.mc/contact"] },
  { country: "Espagne", number: "112", sources: ["http://administracion.gob.es/tu-espacio-europeo/derechos-obligaciones/ciudadanos/asistencia-sanitaria/numeros-urgencia"] },
  { country: "Andorre", number: "112", sources: ["https://visitandorra.com/en/public-services/in-case-of-emergency/"] },
];
