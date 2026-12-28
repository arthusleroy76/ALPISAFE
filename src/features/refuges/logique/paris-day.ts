const PARIS = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });

/** Le jour de Paris, comme la base, au format AAAA-MM-JJ, quel que soit le fuseau de l'appareil. */
export const parisDay = (now = new Date()) => PARIS.format(now);
