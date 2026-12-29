const posees = new Set<string>();

/** Styles d'un comportement chargé à la demande : hors de la feuille commune, donc sans poids tant que rien ne bouge. */
export function adopter(css: string) {
  if (posees.has(css)) return;
  posees.add(css);
  const feuille = new CSSStyleSheet();
  feuille.replaceSync(css);
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, feuille];
}
