/** Points de vue approximatifs pour se déplacer sur la carte. Ils ne délimitent aucun massif. */
export type Massif = { slug: string; name: string; countries: string; center: [number, number]; zoom: number };

/** Toutes les Alpes d'un coup : le bouton « Toutes les Alpes » et le suivi. */
export const ALPS_VIEW = { center: [9.6, 46.0] as [number, number], zoom: 5.6 };

/** Vue d'arrivée de la carte : Alpes françaises du Nord, du Mont-Blanc aux Écrins, là où les bulletins d'avalanche sont branchés. */
export const CARTE_VIEW = { center: [6.55, 45.55] as [number, number], zoom: 8 };

export const MASSIFS: Massif[] = [
  { slug: "mercantour", name: "Mercantour", countries: "France, Italie", center: [7.35, 44.14], zoom: 10.5 },
  { slug: "ecrins", name: "Écrins", countries: "France", center: [6.33, 44.92], zoom: 10.8 },
  { slug: "vanoise", name: "Vanoise", countries: "France", center: [6.83, 45.38], zoom: 10.6 },
  { slug: "mont-blanc", name: "Mont-Blanc", countries: "France, Italie, Suisse", center: [6.9, 45.87], zoom: 10.8 },
  { slug: "valais", name: "Alpes valaisannes", countries: "Suisse, Italie", center: [7.72, 45.99], zoom: 10.4 },
  { slug: "oberland", name: "Oberland bernois", countries: "Suisse", center: [7.99, 46.55], zoom: 10.6 },
  { slug: "bernina", name: "Bernina", countries: "Suisse, Italie", center: [9.9, 46.38], zoom: 11 },
  { slug: "ortles", name: "Ortles-Cevedale", countries: "Italie", center: [10.57, 46.49], zoom: 11 },
  { slug: "dolomites", name: "Dolomites", countries: "Italie", center: [11.85, 46.44], zoom: 10.4 },
  { slug: "hohe-tauern", name: "Hohe Tauern", countries: "Autriche", center: [12.69, 47.08], zoom: 10.6 },
  { slug: "alpes-juliennes", name: "Alpes juliennes", countries: "Slovénie, Italie", center: [13.79, 46.37], zoom: 11 },
];
