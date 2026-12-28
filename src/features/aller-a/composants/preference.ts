/** WCAG 2.1.4 : un raccourci d'une seule touche doit pouvoir se couper. Allumé tant que la personne n'a rien dit. */
export const SLASH_KEY = "alpisafe:aller-a-barre";
export const parseSlash = (raw: string | null) => raw !== "false";
