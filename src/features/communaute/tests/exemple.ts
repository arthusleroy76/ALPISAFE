import { emptyInput, type Observation, type ObservationInput } from "@/features/communaute/logique/observation";

/** Observation inventée, en heure locale, pour les tests. */
export const local = (day: number, hour = 10, minute = 15) => new Date(2026, 11, day, hour, minute).toISOString();

export const input = (over: Partial<ObservationInput> = {}): ObservationInput => ({
  ...emptyInput(),
  observedAt: local(27),
  mode: "far",
  point: { lat: 45.923, lng: 6.87 },
  altitudeM: 2350,
  aspect: "NE",
  signs: { avalanche: "yes" },
  ...over,
});

export const observation = (over: Partial<Observation> = {}): Observation => ({
  ...(input() as Observation),
  id: "essai",
  photos: [],
  ...over,
});
