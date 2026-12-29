const posees = new Set<string>();

/** Styles d'un comportement chargé à la demande : hors de la feuille commune, donc sans poids tant que rien ne bouge. Rend `false` si le navigateur ne sait pas le faire. */
export function adopter(css: string) {
  if (posees.has(css)) return true;
  if (!("adoptedStyleSheets" in document)) return false;
  posees.add(css);
  const feuille = new CSSStyleSheet();
  feuille.replaceSync(css);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, feuille];
  return true;
}
