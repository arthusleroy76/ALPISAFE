/** Textes de la page « Cartes météo », hors de `fr-meteo.ts` : les autres pages Météo ne les chargent pas. */
import type { WeatherLayerDef, WeatherLayerId } from "@/features/meteo-avalanches/meteo/logique/layers";

export const meteoCartesTexts = {
  region: "Carte météo animée",
  choice: "Carte à montrer",
  none: "Aucune",
  /** Les couches, rangées par ce qu'on y lit : le passé observé, puis le calcul pour les heures à venir. */
  groups: [
    { label: "Observé (passé)", layers: ["radar", "clouds", "snowcover"] },
    { label: "Prévu (24 h à venir)", layers: ["rain", "snow", "wind", "temp"] },
  ] satisfies Array<{ label: string; layers: WeatherLayerId[] }>,
  layers: {
    radar: "Radar de pluie",
    clouds: "Nuages vus du satellite",
    snowcover: "Neige vue du satellite",
    rain: "Pluie prévue",
    snow: "Neige prévue, en cumul",
    wind: "Vent prévu à 10 m",
    temp: "Température prévue",
  } satisfies Record<WeatherLayerId, string>,
  providers: { rainviewer: "RainViewer", eumetsat: "EUMETSAT", gibs: "NASA", dwd: "Deutscher Wetterdienst" } satisfies Record<WeatherLayerDef["source"], string>,
  sent: "Image météo demandée à ton choix seulement, à son fournisseur, qui voit ton adresse de connexion. Fond de carte OpenFreeMap chargé dès ton arrivée.",
  sentMore: (names: string) => `Aucune image météo n’est demandée avant ton choix. Elle vient ensuite directement de son fournisseur (${names}), qui voit ton adresse de connexion, la zone et l’heure demandées. Le fond de carte, d’OpenFreeMap, s’affiche dès ton arrivée.`,
  cloudsLegend: "Image Geo Colour de Meteosat : de jour, les couleurs naturelles ; de nuit, les lumières des villes en fond fixe et les nuages simulés en gris. Pour les heures à venir, ouvre la catégorie « Météo » : son tableau donne la couverture nuageuse du lieu choisi.",
  noWebgl: "Ce navigateur ne peut pas dessiner la carte : aucune image météo n’est demandée. La prévision en tableau reste dans la catégorie « Météo ».",
};
