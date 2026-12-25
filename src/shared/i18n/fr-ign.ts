/** Textes des couches IGN (photo aérienne, traces hivernales, relief LiDAR), hors de `fr.ts` : chargés avec l'explorateur seulement. */
import type { FallbackReason } from "@/features/carte/logique/basemap";

export const ignTexts = {
  group: "Couches IGN (France)",
  photoFallback: {
    "outside-coverage": "La photo aérienne de l’IGN ne couvre que la France : Topo Alpes prend le relais ici.",
    unavailable: "La photo aérienne de l’IGN ne répond pas : Topo Alpes prend le relais.",
    disabled: "La photo aérienne n’est pas configurée sur cette installation : Topo Alpes est affiché.",
  } satisfies Record<FallbackReason, string>,
  retryPhoto: "Réessayer la photo",
  traces: {
    zoom: "Les traces hivernales s’affichent à partir du zoom 10 : zoome pour les lire.",
    "outside-coverage": "Traces hivernales : France seulement. Ici, l’absence de trace ne veut rien dire.",
    incomplete: "Des images des traces n’ont pas chargé : un vide ne veut rien dire. Vérifie ta connexion.",
    retry: "Recharger les traces",
  },
  relief: {
    zoom: "Le relief fin s’affiche à partir du zoom 12 : zoome pour le lire.",
    "outside-coverage": "Relief fin : France seulement. Rien ne s’ajoute à la carte ici.",
    incomplete: "Des images du relief fin n’ont pas chargé. Vérifie ta connexion.",
    retry: "Recharger le relief fin",
  },
};
